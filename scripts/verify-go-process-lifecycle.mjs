#!/usr/bin/env node
/** Verify generated Go HTTP lifecycle wiring using local SQLite and HTTP. */
import { appendFile, chmod, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-process-lifecycle'
const provider = `${core}-express`
const steps = ['typecheck', 'lint', 'build', 'unit']
const tracked = [
  'main.go',
  'main_test.go',
  'molecule_generated.go',
  'molecule.go.json',
  'go.mod',
  'go.sum',
  '.env',
  '.env.example',
]
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) =>
    /^(PATH|HOME|USER|LANG|LC_.*|TMPDIR|TEMP|TMP|GO(CACHE|PATH|TMPDIR|MODCACHE|FLAGS|MAXPROCS|TOOLCHAIN|PROXY|SUMDB|VCS|NOPROXY|NOSUMDB|PRIVATE|ROOT)|(?:HTTP|HTTPS|ALL|NO)_PROXY|SSL_CERT_(FILE|DIR)|NODE_EXTRA_CA_CERTS|SystemRoot|PATHEXT)$/i.test(
      key,
    ),
  ),
)

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', GOENV: 'off', MOLECULE_TELEMETRY: '0' },
    extendEnv: false,
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd) {
  return run(process.execPath, [cli, ...args], cwd)
}

function passed(result, label) {
  verify(!result.failed, `${label} ${result.timedOut ? 'timed out' : 'failed'}.`)
  return result.stdout
}

async function create(root, name, selection) {
  const args = [
    'create',
    name,
    '--type',
    'api',
    '--language',
    'go',
    '--skip-install',
    '--no-verify',
  ]
  if (selection) args.push('--packages', selection)
  passed(await runCLI(args, root), 'Create the Go lifecycle fixture')
  return join(root, name)
}

async function selected(project, registry) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    verify(
      packages.includes(core) && packages.includes(provider),
      'The Go lifecycle selection is incomplete.',
    )
  }
  const result = await run('go', ['mod', 'edit', '-json'], project)
  const module = JSON.parse(passed(result, 'Read the generated Go module'))
  verify(
    !module.Replace?.length &&
      module.Require?.some(
        ({ Path: path, Version: version }) =>
          path === registry.module && version === registry.version,
      ),
    'The generated app must use its signed Go runtime pin without a replacement.',
  )
}

async function snapshot(project) {
  return Promise.all(
    tracked.map(async (name) => {
      try {
        return await readFile(join(project, name))
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error
        return undefined
      }
    }),
  )
}

async function unchanged(project, baseline) {
  const after = await snapshot(project)
  for (const [index, name] of tracked.entries()) {
    const previous = baseline[index]
    verify(
      previous ? after[index]?.equals(previous) : !after[index],
      `The operation changed ${name}.`,
    )
  }
}

async function rejectedEntryPoints(project, original) {
  const main = join(project, 'main.go')
  await writeFile(main, original.replace('server.ListenAndServe()', 'server.Serve(nil)'))
  const custom = await snapshot(project)
  const refused = await runCLI(['add', core, '--inject'], project)
  verify(
    refused.failed &&
      !refused.timedOut &&
      /has a custom server/.test(`${refused.stdout}\n${refused.stderr}`),
    'Injection did not refuse to rewrite custom server startup.',
  )
  await unchanged(project, custom)

  await writeFile(main, original + '\nvar _ = goLifecycleFixtureUndefinedSymbol\n')
  const invalid = await snapshot(project)
  const failed = await runCLI(['add', core, '--inject'], project)
  const diagnostic = stripVTControlCharacters(`${failed.stdout}\n${failed.stderr}`)
  verify(
    failed.failed &&
      !failed.timedOut &&
      diagnostic.includes('undefined:') &&
      diagnostic.includes('goLifecycleFixtureUndefinedSymbol'),
    'Injection did not report the fixture compiler error.',
  )
  await unchanged(project, invalid)
  await writeFile(main, original)
}

async function check(project) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project)
  const report = JSON.parse(passed(result, 'Check the generated lifecycle app'))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated lifecycle ${step} failed.`,
    )
  }
}

async function verifyProcessLifecycle() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the signed Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const fixture = await readFile(new URL('./verify-go-process-lifecycle.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-mlcl-process-lifecycle-'))
  try {
    const explicit = await create(root, 'go-lifecycle-explicit', provider)
    await selected(explicit, goApi)
    const selectedCore = await create(root, 'go-lifecycle-core', core)
    await selected(selectedCore, goApi)
    const expectedMain = await readFile(join(explicit, 'main.go'), 'utf8')
    verify(
      expectedMain.includes('return serveScaffoldHTTP('),
      'The selected provider is missing from server startup.',
    )
    verify(
      (await readFile(join(selectedCore, 'main.go'), 'utf8')) === expectedMain,
      'Both selections must wire the same server.',
    )

    const project = await create(root, 'go-lifecycle-injected')
    const main = join(project, 'main.go')
    const marker = '\n// go-lifecycle fixture application-owned source.\n'
    await appendFile(main, marker)
    await chmod(main, 0o640)
    const mode = (await stat(main)).mode & 0o777
    const original = await readFile(main, 'utf8')
    verify(
      original.includes('server.ListenAndServe()') && !original.includes('serveScaffoldHTTP('),
      'The default Go server changed.',
    )
    await rejectedEntryPoints(project, original)

    passed(await runCLI(['add', core, '--inject'], project), 'Inject Go process lifecycle')
    await selected(project, goApi)
    verify(
      (await readFile(main, 'utf8')) === expectedMain + marker,
      'Injection changed code outside the stock Go serving block.',
    )
    verify(((await stat(main)).mode & 0o777) === mode, 'Injection changed main.go permissions.')
    await writeFile(join(project, 'process_lifecycle_test.go'), fixture, { flag: 'wx' })
    passed(
      await run('go', ['test', '-run', '^$', './...'], project),
      'Compile the lifecycle fixture',
    )
    await check(project)

    const fresh = await snapshot(project)
    passed(
      await runCLI(['add', core, '--inject'], project),
      'Repeat Go process lifecycle injection',
    )
    await unchanged(project, fresh)
    console.log(
      'Go SQLite passed lifecycle scaffold creation, atomic injection, readiness, in-flight draining, and ordered shutdown.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyProcessLifecycle()
} catch (error) {
  console.error(
    error instanceof VerificationError
      ? error.message
      : 'The Go process lifecycle verifier failed.',
  )
  process.exitCode = 1
}
