#!/usr/bin/env node
/** Verify generated SQS apps without contacting AWS. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-queue'
const sqs = `${core}-sqs`
const memory = `${core}-memory`
const files = [
  'main.go',
  '.env',
  '.env.example',
  'sqs_provider_test.go',
  'molecule.go.json',
  'molecule_generated.go',
  'go.mod',
  'go.sum',
]
const steps = ['typecheck', 'lint', 'build', 'unit']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^(AWS_|SQS_|QUEUE_SQS_)/i.test(key)),
  )
  return execa(command, args, {
    cwd,
    env: { ...inherited, ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    extendEnv: false,
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  verify(
    !result.failed,
    result.timedOut
      ? `${label} timed out.`
      : `${label} failed (${result.signal ?? `exit ${result.exitCode ?? 'unknown'}`}).`,
  )
  return result.stdout
}

async function create(root, name, env, packages = []) {
  const selection = packages.length ? ['--packages', ...packages] : []
  passed(
    await runCLI(
      [
        'create',
        name,
        '--type',
        'api',
        '--language',
        'go',
        '--skip-install',
        '--no-verify',
        ...selection,
      ],
      root,
      env,
    ),
    'Create the generated Go SQS app',
  )
  return join(root, name)
}

async function selected(project, env, provider, { module, version, packages }) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const names of [state.requested, state.injected]) {
    verify(names.includes(core), 'The Go queue interface was dropped.')
    const providers = names.filter((name) => packages[name]?.queue)
    verify(providers.length === 1 && providers[0] === provider, 'Expected one selected queue.')
  }
  const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
  verify(
    source.includes(`"${module}/${packages[provider].queue.path}"`),
    'Queue wiring is missing.',
  )
  const result = await run('go', ['mod', 'edit', '-json'], project, env)
  const goMod = JSON.parse(passed(result, 'Read the generated module'))
  verify(
    !goMod.Replace?.length &&
      goMod.Require?.some(({ Path: path, Version: pin }) => path === module && pin === version),
    'The generated app must use its signed public Go pin without a replacement.',
  )
}

async function snapshot(project) {
  return Promise.all(files.map((name) => readFile(join(project, name))))
}

async function unchanged(project, baseline, selectedFiles) {
  const current = await snapshot(project)
  for (const [index, name] of selectedFiles.entries()) {
    verify(current[index].equals(baseline[index]), `The operation changed ${name}.`)
  }
}

async function check(project, env, provider) {
  const mode = provider === sqs ? 'sqs' : 'memory'
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_SQS_TEST_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated ${mode} check`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `Generated ${mode} ${step} failed.`,
    )
  }
}

function swap(project, env, next, previous) {
  return runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env)
}

async function verifySQS() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-mlcl-sqs-'))
  const env = {
    DATABASE_PATH: join(root, 'go-mlcl-sqs.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    // The scaffold's standard health test starts the configured app too.
    AWS_REGION: 'us-east-1',
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_CONFIG_FILE: devNull,
    AWS_SHARED_CREDENTIALS_FILE: devNull,
    AWS_ACCESS_KEY_ID: 'go-mlcl-sqs-health-fixture',
    AWS_SECRET_ACCESS_KEY: 'go-mlcl-sqs-health-signing-fixture',
    QUEUE_SQS_ACCOUNT_ID: '111122223333',
    QUEUE_SQS_PREFIX: 'codex-test-go-mlcl-health-',
    SQS_ENDPOINT: 'http://127.0.0.1:0',
  }
  try {
    const app = await create(root, 'go-sqs-app', env)
    passed(await runCLI(['add', sqs, '--inject', '--no-install'], app, env), 'Inject Go SQS')
    await selected(app, env, sqs, goApi)

    const explicit = await create(root, 'go-sqs-explicit', env, [sqs])
    await selected(explicit, env, sqs, goApi)
    const example = await readFile(join(explicit, '.env.example'), 'utf8')
    for (const setting of ['AWS_REGION', 'QUEUE_SQS_ACCOUNT_ID', 'QUEUE_SQS_PREFIX']) {
      verify(example.split(/\r?\n/).includes(`${setting}=`), `Missing empty ${setting} example.`)
    }
    verify(
      !/^AWS_(ACCESS_KEY_ID|SECRET_ACCESS_KEY|SESSION_TOKEN)=/m.test(example),
      'An AWS credential appears in the example.',
    )

    await appendFile(join(app, 'main.go'), '\n// Application-owned Go code.\n')
    const fixture = await readFile(new URL('./verify-go-sqs.go.tpl', import.meta.url))
    await writeFile(join(app, 'sqs_provider_test.go'), fixture, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], app, env), 'Resolve the generated SQS module')
    passed(await run('go', ['test', '-run', '^$', './...'], app, env), 'Compile the SQS fixture')
    await check(app, env, sqs)
    const original = await snapshot(app)

    const stale = await swap(app, env, memory, `${core}-rabbitmq`)
    verify(stale.failed && !stale.timedOut, 'A request to replace an inactive provider succeeded.')
    const duplicate = await runCLI(['add', memory, '--inject', '--no-install'], app, env)
    verify(
      duplicate.failed && !duplicate.timedOut,
      'The generated app accepted two queue providers.',
    )
    await unchanged(app, original, files)

    const main = join(app, 'main.go')
    await appendFile(main, '\nvar _ = goSQSFixtureUndefinedSymbol\n')
    const invalid = await snapshot(app)
    const rollback = await swap(app, env, memory, sqs)
    verify(
      rollback.failed &&
        !rollback.timedOut &&
        /undefined: goSQSFixtureUndefinedSymbol/.test(`${rollback.stdout}\n${rollback.stderr}`),
      'The queue swap accepted invalid application-owned Go code.',
    )
    await unchanged(app, invalid, files)
    await writeFile(main, original[0])

    for (const [next, previous] of [
      [memory, sqs],
      [sqs, memory],
    ]) {
      passed(await swap(app, env, next, previous), 'Swap the generated Go queue')
      await selected(app, env, next, goApi)
      await unchanged(app, original, files.slice(0, 4))
      await check(app, env, next)
    }
    await unchanged(app, original, files)
    console.log(
      'Go SQLite passed SQS injection, scoped wire operations, both swaps and compiler rollback.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifySQS()
} catch (error) {
  // Keep provider configuration and subprocess output out of verification logs.
  console.error(error instanceof VerificationError ? error.message : 'The Go SQS verifier failed.')
  process.exitCode = 1
}
