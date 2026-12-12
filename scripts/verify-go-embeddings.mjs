#!/usr/bin/env node
/** Check signed generated Go embedding providers with synthetic loopback requests. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-embeddings'
const providers = ['openai', 'gemini', 'molecule']
const providerPackage = (name) => `${core}-${name}`
const fixture = 'embeddings_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const ownerFiles = ['main.go', '.env', '.env.example', fixture]
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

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

function failed(result, message) {
  verify(result.failed && !result.timedOut, message)
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, expected) {
  const current = await snapshot(project, files)
  verify(
    current.every((content, index) => content.equals(expected[index])),
    'An embedding operation modified preserved project files.',
  )
}

async function create(root, name, env, selected, fullStack = false) {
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
        ...(fullStack ? ['--framework', 'react'] : []),
        '--packages',
        selected,
      ],
      root,
      env,
    ),
    'Create the Go embeddings fixture',
  )
  return join(root, name, ...(fullStack ? ['api'] : []))
}

async function check(project, env, registry, mode) {
  const [state] = await snapshot(project, [managedFiles[0]])
  const { requested, injected } = JSON.parse(state.toString('utf8'))
  for (const packages of [requested, injected]) {
    verify(
      packages.includes(core) &&
        providers.every((name) => packages.includes(providerPackage(name)) === (mode === name)),
      'The generated project did not select the expected embeddings provider.',
    )
  }
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project, env), 'Inspect the Go module'),
  )
  verify(
    !module.Replace?.length &&
      module.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    'The generated Go project must use the signed runtime with no replacements.',
  )
  const output = passed(
    await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
      ...env,
      GO_MLCL_EMBEDDINGS_MODE: mode,
    }),
    `Generated embeddings ${mode} checks`,
  )
  const report = JSON.parse(output)
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The generated embeddings ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
  console.log(`Go embeddings ${mode} scaffold checks passed`)
}

async function verifyEmbeddings() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the signed Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-embeddings.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-embeddings-'))
  const loopback = 'http://127.0.0.1:1'
  const env = {
    DATABASE_PATH: join(root, 'go-embeddings.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    CORS_ORIGINS: '',
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    OPENAI_API_KEY: 'go-fixture-openai',
    OPENAI_EMBEDDINGS_BASE_URL: loopback,
    GOOGLE_AI_API_KEY: 'go-fixture-gemini',
    GEMINI_API_KEY: '',
    GEMINI_EMBEDDINGS_BASE_URL: loopback,
    MOLECULE_API_KEY: 'go-fixture-molecule',
    MOLECULE_EMBEDDINGS_BASE_URL: loopback,
  }
  async function prepare(project) {
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve signed fixture modules')
    passed(
      await run('go', ['test', '-vet=off', '-run', '^$', './...'], project, env),
      'Compile the signed embeddings fixture',
    )
  }
  async function swap(project, next, previous) {
    return runCLI(
      ['swap', providerPackage(next), '--replace', providerPackage(previous), '--no-interactive'],
      project,
      env,
    )
  }
  try {
    const project = await create(root, 'go-embeddings-api', env, core)
    await prepare(project)
    await check(project, env, goApi, 'core')
    const owned = await snapshot(project, ownerFiles)
    const before = await snapshot(project, managedFiles)
    failed(
      await swap(project, 'openai', 'gemini'),
      'Swap accepted the core with no active provider.',
    )
    await unchanged(project, managedFiles, before)

    passed(
      await runCLI(['add', providerPackage('openai'), '--inject'], project, env),
      'Inject OpenAI embeddings',
    )
    await check(project, env, goApi, 'openai')
    const installed = await snapshot(project, managedFiles)
    failed(
      await runCLI(['add', providerPackage('gemini'), '--inject', '--no-install'], project, env),
      'The project accepted two embedding providers.',
    )
    failed(await swap(project, 'gemini', 'molecule'), 'Swap accepted a stale embedding provider.')
    await unchanged(project, managedFiles, installed)

    const main = join(project, 'main.go')
    await appendFile(main, '\nvar _ = goEmbeddingsFixtureUndefinedSymbol\n')
    const broken = await snapshot(project, ['main.go'])
    const rejected = await swap(project, 'gemini', 'openai')
    failed(rejected, 'Swap accepted an app that failed compilation.')
    verify(
      /undefined: goEmbeddingsFixtureUndefinedSymbol/.test(
        `${rejected.stdout}\n${rejected.stderr}`,
      ),
      'Swap did not report the expected compiler failure.',
    )
    await unchanged(project, managedFiles, installed)
    await unchanged(project, ['main.go'], broken)
    await writeFile(main, owned[0])

    for (const [next, previous] of [
      ['gemini', 'openai'],
      ['molecule', 'gemini'],
      ['openai', 'molecule'],
    ]) {
      passed(await swap(project, next, previous), `Swap Go embeddings to ${next}`)
      await check(project, env, goApi, next)
      await unchanged(project, ownerFiles, owned)
    }
    await unchanged(project, managedFiles, installed)

    const fullStack = await create(
      root,
      'go-embeddings-react',
      env,
      providerPackage('gemini'),
      true,
    )
    const example = await readFile(join(fullStack, '.env.example'), 'utf8')
    const settings = ['GOOGLE_AI_API_KEY=', 'GEMINI_EMBEDDINGS_BASE_URL=']
    verify(
      settings.every(
        (setting) =>
          example
            .split('\n')
            .filter((line) => line.startsWith(setting))
            .join('') === setting,
      ),
      'The generated React API did not leave embedding settings blank.',
    )
    await prepare(fullStack)
    await check(fullStack, env, goApi, 'gemini')
    console.log(
      'Go embeddings CLI injection, swaps, rollback, and React API protocol checks passed',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyEmbeddings()
} catch (error) {
  // Test command output can include environment details. Report only verifier failures.
  console.error(
    error instanceof VerificationError
      ? error.message
      : 'Go embeddings verification could not complete.',
  )
  process.exitCode = 1
}
