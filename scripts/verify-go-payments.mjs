#!/usr/bin/env node
/** Verify generated Go billing against isolated local fixtures. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-payments'
const stripe = `${core}-stripe`
const capture = `${core}-capture`
const revenuecat = `${core}-revenuecat`
const sqlite = '@molecule/api-database-sqlite'
const paymentResources = ['@molecule/api-resource-payment', '@molecule/api-resource-payment-method']
const contractFiles = ['main.go', 'molecule_generated.go', 'molecule.go.json', 'go.mod', 'go.sum']
const steps = ['typecheck', 'lint', 'build', 'unit']

function run(cmd, args, cwd, env) {
  return execa(cmd, args, { cwd, env, extendEnv: false, reject: false, timeout: 8 * 60_000 })
}

function command(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function safePass(result, label) {
  assert.ok(!result.failed, `${label} failed (exit ${result.exitCode ?? 'unknown'}).`)
  return result.stdout
}

function fixtureEnvironment(root) {
  const names = [
    'PATH',
    'HOME',
    'TMPDIR',
    'GOTMPDIR',
    'GOCACHE',
    'GOMODCACHE',
    'GOPATH',
    'GOFLAGS',
    'GOMAXPROCS',
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'ALL_PROXY',
    'NO_PROXY',
    'http_proxy',
    'https_proxy',
    'all_proxy',
    'no_proxy',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR',
  ]
  const env = Object.fromEntries(
    names.flatMap((name) => {
      const value = process.env[name]
      return value === undefined ? [] : [[name, value]]
    }),
  )
  return {
    ...env,
    GOENV: 'off',
    GOTOOLCHAIN: 'local',
    GOWORK: 'off',
    GOPROXY: 'https://proxy.golang.org',
    GOSUMDB: 'sum.golang.org',
    GONOPROXY: 'none',
    GONOSUMDB: 'none',
    MOLECULE_TELEMETRY: '0',
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    APP_ORIGIN: 'http://127.0.0.1:4000',
    DATABASE_PATH: join(root, 'go-payments.sqlite'),
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    STRIPE_SECRET_KEY: 'sk_test_go_scaffold_bootstrap',
    STRIPE_WEBHOOK_SECRET: 'whsec_go_scaffold_bootstrap',
    PAYMENTS_CAPTURE_ENABLED: 'true',
    PAYMENTS_CAPTURE_WEBHOOK_SECRET: randomBytes(32).toString('hex'),
    REVENUECAT_SECRET_API_KEY: 'go-revenuecat-scaffold-bootstrap',
    REVENUECAT_WEBHOOK_AUTHORIZATION: 'Bearer go-revenuecat-scaffold-bootstrap',
  }
}

function snapshot(project) {
  return Promise.all(contractFiles.map((path) => readFile(join(project, path))))
}

async function check(project, mode, env) {
  const result = await command(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_PAYMENT_MODE: mode,
  })
  const report = JSON.parse(safePass(result, `Go ${mode} payments check`))
  assert.equal(report.ok, true, `The ${mode} payment fixture passed mlcl check.`)
  for (const kind of steps) {
    const matching = report.results?.filter((step) => step.kind === kind)
    assert.ok(
      matching?.length && matching.every((step) => step.status === 'passed'),
      `The ${mode} ${kind} step passed.`,
    )
  }
}

async function verifySelection(project, provider, registry, env) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  const wiring = await readFile(join(project, 'molecule_generated.go'), 'utf8')
  const contract = registry.packages[provider].paymentProvider
  const usesSavedCards = provider !== revenuecat
  const resources = usesSavedCards ? paymentResources : paymentResources.slice(0, 1)
  for (const selected of [state.requested, state.injected]) {
    assert.ok([provider, core, sqlite, ...resources].every((name) => selected.includes(name)))
    assert.ok(
      [stripe, capture, revenuecat].every((name) => name === provider || !selected.includes(name)),
      'The app has a single active payment provider.',
    )
    assert.equal(selected.includes(paymentResources[1]), usesSavedCards)
  }
  assert.ok(wiring.includes(`/bonds/payments/${contract.kind}"`))
  assert.equal(wiring.includes('config.PaymentMethods = paymentProvider'), usesSavedCards)
  const rail = usesSavedCards ? 'stripe' : 'revenuecat'
  assert.ok(
    wiring.includes(
      `config.BillingProviders = map[string]payments.Verifier{"${rail}": paymentProvider}`,
    ),
  )
  if (provider === stripe) {
    assert.ok(wiring.includes('BaseURL: "https://api.stripe.com", RejectRedirects: true'))
    assert.ok(!wiring.includes('STRIPE_BASE_URL'))
  } else if (provider === capture) {
    assert.ok(wiring.includes('connection = ":memory:"'))
  } else {
    assert.ok(wiring.includes('BaseURL: paymentbackend.DefaultBaseURL'))
    assert.ok(!wiring.includes('REVENUECAT_BASE_URL'))
  }
  assert.ok(
    !wiring.includes(env.STRIPE_SECRET_KEY) &&
      !wiring.includes(env.PAYMENTS_CAPTURE_WEBHOOK_SECRET) &&
      !wiring.includes(env.REVENUECAT_SECRET_API_KEY),
  )
  const inspected = await run('go', ['mod', 'edit', '-json'], project, env)
  const manifest = JSON.parse(safePass(inspected, 'Read the generated payment runtime manifest'))
  assert.ok(!manifest.Replace?.length)
  assert.ok(
    manifest.Require?.some(
      (entry) => entry.Path === registry.module && entry.Version === registry.version,
    ),
  )
}

async function verifyPayments() {
  assert.ok(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  assert.ok(
    [stripe, capture, revenuecat].every((name) =>
      semver.gte(goApi.version, goApi.packages[name].minimumRuntime),
    ),
  )
  const root = await mkdtemp(join(tmpdir(), 'go-mlcl-payments-'))
  try {
    const env = fixtureEnvironment(root)
    const project = join(root, 'go-payments-api')
    const create = (path, subject) =>
      command(
        [
          'create',
          path,
          '--backend',
          'go',
          '--type',
          'api',
          '--packages',
          subject,
          '--skip-install',
          '--no-verify',
          '--no-interactive',
        ],
        root,
        env,
      )
    safePass(await create(project, core), 'Create the unconfigured payment scaffold')
    const plain = await readFile(join(project, 'molecule_generated.go'), 'utf8')
    assert.ok(
      !plain.includes('config.PaymentMethods =') && !plain.includes('config.BillingProviders ='),
    )
    const owner = await readFile(join(project, 'main.go'))
    const runtimeTest = await readFile(new URL('./verify-go-payments.go.tpl', import.meta.url))
    await writeFile(join(project, 'go_generated_payment_test.go'), runtimeTest, { flag: 'wx' })
    safePass(
      await run('go', ['mod', 'tidy'], project, env),
      'Resolve signed payment fixture dependencies',
    )
    safePass(
      await command(['add', stripe, '--inject'], project, env),
      'Inject Stripe payments into the existing app',
    )
    await verifySelection(project, stripe, goApi, env)
    await check(project, 'stripe', env)

    const active = await snapshot(project)
    const conflict = await command(['add', capture, '--inject'], project, env)
    assert.ok(
      conflict.failed &&
        !conflict.timedOut &&
        conflict.stderr.includes('Select one Go payment provider'),
    )
    assert.deepEqual(await snapshot(project), active)
    const stale = await command(['swap', capture, '--replace', core], project, env)
    assert.ok(
      stale.failed &&
        !stale.timedOut &&
        stale.stderr.includes(`The active Go payments is ${stripe}`),
    )
    assert.deepEqual(await snapshot(project), active)

    const compileFault = join(project, 'go_fixture_owner_error.go')
    await writeFile(compileFault, 'package main\nfunc fixtureBuildFault() {\n', { flag: 'wx' })
    try {
      const failed = await command(['swap', capture, '--replace', stripe], project, env)
      assert.ok(failed.failed && !failed.timedOut, 'An unbuildable owner file prevents the swap.')
    } finally {
      await rm(compileFault)
    }
    assert.deepEqual(await snapshot(project), active)

    safePass(
      await command(['swap', capture, '--replace', stripe], project, env),
      'Swap Stripe for local payment capture',
    )
    await verifySelection(project, capture, goApi, env)
    await check(project, 'capture', env)
    safePass(
      await command(['swap', stripe, '--replace', capture], project, env),
      'Restore Stripe from local payment capture',
    )
    await verifySelection(project, stripe, goApi, env)
    await check(project, 'stripe', env)
    assert.deepEqual(await readFile(join(project, 'main.go')), owner)

    const stripeCreate = join(root, 'go-payments-stripe-api')
    safePass(await create(stripeCreate, stripe), 'Create the Stripe payments scaffold directly')
    const example = await readFile(join(stripeCreate, '.env.example'), 'utf8')
    assert.ok(
      example.includes('\nSTRIPE_SECRET_KEY=\n') && example.includes('\nSTRIPE_WEBHOOK_SECRET=\n'),
    )
    await verifySelection(stripeCreate, stripe, goApi, env)

    const optedIn = join(root, 'go-payments-capture-api')
    safePass(await create(optedIn, capture), 'Create the opt-in capture payments scaffold')
    const local = await readFile(join(optedIn, '.env.example'), 'utf8')
    assert.ok(
      local.includes('\nPAYMENTS_CAPTURE_ENABLED=false\n') &&
        local.includes('\nPAYMENTS_CAPTURE_WEBHOOK_SECRET=\n'),
    )
    await verifySelection(optedIn, capture, goApi, env)

    const storeDirect = join(root, 'go-payments-revenuecat-direct')
    safePass(await create(storeDirect, revenuecat), 'Create the RevenueCat payment scaffold')
    const storeExample = await readFile(join(storeDirect, '.env.example'), 'utf8')
    for (const setting of [
      'REVENUECAT_SECRET_API_KEY=',
      'REVENUECAT_WEBHOOK_AUTHORIZATION=',
      'REVENUECAT_WEBHOOK_SIGNING_SECRET=',
      'REVENUECAT_ALLOW_SANDBOX=false',
    ]) {
      assert.ok(storeExample.includes(`\n${setting}\n`))
    }
    await verifySelection(storeDirect, revenuecat, goApi, env)

    const storeProject = join(root, 'go-payments-revenuecat-api')
    safePass(await create(storeProject, core), 'Create an app for RevenueCat injection')
    safePass(
      await command(['add', revenuecat, '--inject'], storeProject, env),
      'Inject RevenueCat into the existing app',
    )
    await verifySelection(storeProject, revenuecat, goApi, env)
    await writeFile(join(storeProject, 'go_generated_payment_test.go'), runtimeTest, { flag: 'wx' })
    safePass(
      await run('go', ['mod', 'tidy'], storeProject, env),
      'Resolve signed RevenueCat fixture',
    )
    await check(storeProject, 'revenuecat', env)

    const prior = await snapshot(storeProject)
    const incompatible = await command(['add', paymentResources[1], '--inject'], storeProject, env)
    assert.ok(
      incompatible.failed &&
        !incompatible.timedOut &&
        incompatible.stderr.includes(
          'The Go payment-method resource requires Stripe or payment capture.',
        ),
    )
    assert.deepEqual(await snapshot(storeProject), prior)
    safePass(
      await command(['swap', stripe, '--replace', revenuecat], storeProject, env),
      'Swap RevenueCat for Stripe and its saved-card resource',
    )
    await verifySelection(storeProject, stripe, goApi, env)
    const savedCards = await snapshot(storeProject)
    const incompatibleSwap = await command(
      ['swap', revenuecat, '--replace', stripe],
      storeProject,
      env,
    )
    assert.ok(
      incompatibleSwap.failed &&
        !incompatibleSwap.timedOut &&
        incompatibleSwap.stderr.includes(
          'The Go payment-method resource requires Stripe or payment capture.',
        ),
    )
    assert.deepEqual(await snapshot(storeProject), savedCards)
    console.log(
      'Go Stripe, capture and RevenueCat setup, isolated webhooks, swaps and compiler checks passed.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyPayments()
} catch (error) {
  console.error(
    error instanceof assert.AssertionError && typeof error.message === 'string'
      ? error.message.split('\n', 1)[0]
      : 'The Go payments verifier failed.',
  )
  process.exitCode = 1
}
