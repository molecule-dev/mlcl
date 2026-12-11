#!/usr/bin/env node
/** Check web search in generated Go apps using synthetic keys and loopback only. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-web-search'
const brave = '@molecule/api-web-search-brave'
const hosted = '@molecule/api-web-search-molecule'
const fixture = 'web_search_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const owned = ['main.go', fixture, '.env', '.env.example']
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function create(root, name, env, selected, fullStack = false) {
  const framework = fullStack ? ['--framework', 'react'] : []
  passed(
    await runCLI(
      [
        'create',
        name,
        '--type',
        fullStack ? 'full-stack' : 'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        ...framework,
        '--packages',
        selected,
      ],
      root,
      env,
    ),
    'Create the Go web search fixture',
  )
  return join(root, name, ...(fullStack ? ['api'] : []))
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, names, baseline) {
  const current = await snapshot(project, names)
  for (const [index, file] of names.entries()) {
    verify(baseline[index].equals(current[index]), `An operation changed ${file}.`)
  }
}

async function check(project, environment, registry, mode) {
  const [state, source] = await snapshot(project, managed.slice(0, 2))
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(brave) === (mode === 'brave') &&
        packages.includes(hosted) === (mode === 'molecule'),
      'The scaffold did not select exactly the requested web search provider.',
    )
  }
  const wiring = source.toString('utf8')
  verify(
    wiring.includes('websearch.SetProvider(application.Registry(), webSearchProvider)') ===
      (mode !== 'core'),
    'The scaffold did not wire the selected provider in the application registry.',
  )
  const module = JSON.parse(
    passed(
      await run('go', ['mod', 'edit', '-json'], project, environment),
      'Inspect the Go module',
    ),
  )
  verify(
    !module.Replace?.length &&
      module.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    'The generated app must use its exact public Go pin with no replacement.',
  )
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...environment,
    GO_MLCL_WEB_SEARCH_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated web search ${mode} checks`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The Go web search ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyWebSearch() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-web-search.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-web-search-'))
  const environment = {
    DATABASE_PATH: join(root, 'go-web-search.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    BRAVE_SEARCH_API_KEY: 'go-brave-fixture',
    MOLECULE_API_KEY: 'go-molecule-fixture',
  }
  async function prepare(project) {
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(
      await run('go', ['mod', 'tidy'], project, environment),
      'Resolve web search fixture modules',
    )
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, environment),
      'Compile the web search fixture',
    )
  }
  try {
    const project = await create(root, 'go-web-search-api', environment, core)
    await prepare(project)
    await check(project, environment, goApi, 'core')
    const ownerFiles = await snapshot(project, owned)
    const original = await snapshot(project, managed)
    const unselected = await runCLI(['swap', brave, '--no-interactive'], project, environment)
    verify(
      unselected.failed && !unselected.timedOut,
      'A web search swap worked without an active provider.',
    )
    await unchanged(project, managed, original)

    passed(
      await runCLI(['add', brave, '--inject'], project, environment),
      'Inject Brave web search',
    )
    await check(project, environment, goApi, 'brave')
    const installed = await snapshot(project, managed)
    const duplicate = await runCLI(
      ['add', hosted, '--inject', '--no-install'],
      project,
      environment,
    )
    verify(
      duplicate.failed && !duplicate.timedOut,
      'The scaffold accepted conflicting web search providers.',
    )
    await unchanged(project, managed, installed)

    const main = join(project, 'main.go')
    await appendFile(main, '\nvar _ = goWebSearchFixtureUndefinedSymbol\n')
    const rejected = await runCLI(
      ['swap', hosted, '--replace', brave, '--no-interactive'],
      project,
      environment,
    )
    verify(
      rejected.failed &&
        !rejected.timedOut &&
        rejected.stderr.includes('undefined: goWebSearchFixtureUndefinedSymbol'),
      'The web search swap did not reject owner code that failed compilation.',
    )
    await unchanged(project, managed, installed)
    await writeFile(main, ownerFiles[0])

    for (const [next, previous, mode] of [
      [hosted, brave, 'molecule'],
      [brave, hosted, 'brave'],
    ]) {
      passed(
        await runCLI(
          ['swap', next, '--replace', previous, '--no-interactive'],
          project,
          environment,
        ),
        `Swap Go web search to ${mode}`,
      )
      await check(project, environment, goApi, mode)
      await unchanged(project, owned, ownerFiles)
    }
    await unchanged(project, managed, installed)

    const fullStack = await create(root, 'go-web-search-react', environment, hosted, true)
    const defaults = await readFile(join(fullStack, '.env.example'), 'utf8')
    verify(
      defaults
        .split('\n')
        .filter((line) => line.startsWith('MOLECULE_API_KEY='))
        .join('') === 'MOLECULE_API_KEY=' && !defaults.includes('BRAVE_SEARCH_API_KEY='),
      'The generated full-stack API did not leave the selected key blank.',
    )
    await prepare(fullStack)
    await check(fullStack, environment, goApi, 'molecule')
    console.log(
      'Go web search passed standalone and React API checks, Brave and hosted swaps, and scoped loopback protocols.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyWebSearch()
} catch (error) {
  // Never print subprocess output that might contain configuration or credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go web search verifier failed.',
  )
  process.exitCode = 1
}
