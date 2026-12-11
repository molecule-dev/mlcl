#!/usr/bin/env node
/** Verify scoped Go SMS and error-tracking scaffolds using synthetic loopback fixtures. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const families = [
  {
    name: 'sms',
    providers: ['twilio', 'vonage'],
    modeEnv: 'GO_MLCL_SMS_PROVIDER',
    config: 'SMS',
    bindingTest: 'TestGeneratedSMSConfig',
    loopbackTest: 'TestGeneratedSMSLoopback',
    loopbackProviders: ['twilio', 'vonage'],
    duplicate: 'Select one Go SMS provider',
  },
  {
    name: 'error-tracking',
    providers: ['console', 'sentry'],
    modeEnv: 'GO_MLCL_ERROR_TRACKING_PROVIDER',
    config: 'ErrorTracking',
    bindingTest: 'TestGeneratedGoErrorTrackingBinding',
    loopbackTest: 'TestGeneratedGoErrorTrackingSentryLoopback',
    loopbackProviders: ['sentry'],
    duplicate: 'Select one Go error-tracking provider',
  },
]
const steps = ['typecheck', 'lint', 'build', 'unit']
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']
const owned = ['main.go', '.env']
const proxyVariables = [
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'ALL_PROXY',
  'http_proxy',
  'https_proxy',
  'all_proxy',
]
const proxyExemptions = ['NO_PROXY', 'no_proxy']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function fixtureEnvironment(root) {
  // Scaffolding can download a newer signed runtime than the default one.
  const inherited = [
    'PATH',
    'HOME',
    'TMPDIR',
    'GOCACHE',
    'GOMODCACHE',
    'GOPATH',
    'GOTOOLCHAIN',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR',
    ...proxyVariables,
    ...proxyExemptions,
  ]
  return {
    ...Object.fromEntries(
      inherited
        .filter((name) => process.env[name] !== undefined)
        .map((name) => [name, process.env[name]]),
    ),
    GOWORK: 'off',
    MOLECULE_TELEMETRY: '0',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    DATABASE_PATH: join(root, 'go-sms-tracking.sqlite'),
    TWILIO_ACCOUNT_SID: `AC${randomBytes(16).toString('hex')}`,
    TWILIO_AUTH_TOKEN: 'go-twilio-startup-fixture',
    TWILIO_FROM_NUMBER: '+12025550100',
    VONAGE_API_KEY: 'go-vonage-startup-fixture',
    VONAGE_API_SECRET: 'go-vonage-secret-fixture',
    VONAGE_FROM_NUMBER: 'Go Fixture',
    SENTRY_DSN: 'https://go-synthetic-key@o0.ingest.sentry.io/1',
  }
}

async function verifyFamily(root, family, goApi, env) {
  const {
    name,
    providers,
    config,
    bindingTest,
    loopbackTest,
    loopbackProviders,
    modeEnv,
    duplicate,
  } = family
  const core = `@molecule/api-${name}`
  const providerPackage = (mode) => `${core}-${mode}`
  const projectName = `go-${name}-api`
  const project = join(root, projectName)
  const run = (command, args, cwd = project, extra = {}) =>
    execa(command, args, {
      cwd,
      env: { ...env, ...extra },
      extendEnv: false,
      reject: false,
      timeout: 300_000,
    })
  const runCLI = (args, cwd, extra) => run(process.execPath, [cli, ...args], cwd, extra)
  const snapshot = (files) => Promise.all(files.map((file) => readFile(join(project, file))))

  async function requireUnchanged(files, before, label) {
    const after = await snapshot(files)
    verify(
      after.every((content, index) => content.equals(before[index])),
      label,
    )
  }

  async function check(mode) {
    const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
    const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
    for (const selection of [state.requested, state.injected]) {
      verify(
        selection.includes(core) &&
          providers.every(
            (provider) => selection.includes(providerPackage(provider)) === (provider === mode),
          ),
        `The generated ${name} app selected an unexpected provider.`,
      )
    }
    verify(
      source.includes(`config.${config} =`) === (mode !== 'core'),
      `The generated ${name} app configured the wrong provider binding.`,
    )

    const manifest = JSON.parse(
      passed(await run('go', ['mod', 'edit', '-json']), 'Inspect the generated Go module'),
    )
    const pin = [
      goApi.version,
      ...state.injected.flatMap((name) => {
        const version = goApi.packages[name]?.minimumRuntime
        return version ? [version] : []
      }),
    ].sort(semver.rcompare)[0]
    verify(
      !manifest.Replace?.length &&
        manifest.Require?.some(
          ({ Path: path, Version: version }) => path === goApi.module && version === pin,
        ),
      'The fixture must use the signed runtime required by its selected providers without a module replacement.',
    )
    const testEnv = {
      [modeEnv]: mode,
      GOPROXY: 'off',
      ...Object.fromEntries(proxyVariables.map((key) => [key, 'http://127.0.0.1:1'])),
      ...Object.fromEntries(proxyExemptions.map((key) => [key, 'localhost,127.0.0.1,::1'])),
    }
    const report = JSON.parse(
      passed(
        await runCLI(['check', '--steps', steps.join(','), '--json'], project, testEnv),
        `Check ${name} ${mode}`,
      ),
    )
    for (const step of steps) {
      const results = report.results?.filter(({ kind }) => kind === step)
      verify(
        results?.length && results.every(({ status }) => status === 'passed'),
        `${name} ${mode} ${step} did not pass.`,
      )
    }
    const tests = loopbackProviders.includes(mode) ? [bindingTest, loopbackTest] : [bindingTest]
    const selected = passed(
      await run(
        'go',
        ['test', '-count=1', '-v', '-run', `^(${tests.join('|')})$`, './...'],
        project,
        testEnv,
      ),
      `Run ${name} ${mode} fixture tests`,
    )
    verify(
      tests.every((test) => new RegExp(`^--- PASS: ${test}\\b`, 'm').test(selected)),
      `The ${name} ${mode} fixture did not run.`,
    )
    console.log(`Go SQLite ${name} ${mode} selection and synthetic fixture checks passed.`)
  }

  passed(
    await runCLI(
      [
        'create',
        projectName,
        '--type',
        'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        '--packages',
        core,
      ],
      root,
    ),
    `Create the ${name} fixture`,
  )
  const fixture = await readFile(new URL(`./verify-go-${name}.go.tpl`, import.meta.url))
  await writeFile(join(project, `${name.replaceAll('-', '_')}_test.go`), fixture, { flag: 'wx' })
  passed(await run('go', ['mod', 'tidy']), 'Resolve the fixture module')
  const original = await snapshot(owned)
  await check('core')

  const [first, next] = providers
  passed(await runCLI(['add', providerPackage(first), '--inject']), `Inject ${first}`)
  await check(first)
  const originalWiring = await snapshot(managed)
  const rejected = await runCLI(['add', providerPackage(next), '--inject', '--no-install'])
  verify(
    rejected.failed && !rejected.timedOut && rejected.stderr.includes(duplicate),
    `The generated app did not reject two ${name} providers.`,
  )
  await requireUnchanged(managed, originalWiring, `Rejected ${name} injection changed the project.`)
  passed(
    await runCLI([
      'swap',
      providerPackage(next),
      '--replace',
      providerPackage(first),
      '--no-interactive',
    ]),
    `Swap ${first} for ${next}`,
  )
  await check(next)
  await requireUnchanged(owned, original, `${name} selection changed application-owned files.`)
}

async function verifySMSTracking() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed Go runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  for (const family of families) {
    for (const kind of family.providers) {
      const entry = goApi.packages[`@molecule/api-${family.name}-${kind}`]
      verify(
        entry?.minimumRuntime && semver.valid(entry.minimumRuntime),
        'Each SMS and error-tracking provider must declare its minimum signed Go runtime.',
      )
    }
  }
  const root = await mkdtemp(join(tmpdir(), 'go-sms-tracking-'))
  try {
    const env = fixtureEnvironment(root)
    for (const family of families) await verifyFamily(root, family, goApi, env)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifySMSTracking()
} catch (error) {
  console.error(
    error instanceof VerificationError
      ? error.message
      : 'The Go SMS and error-tracking verifier failed.',
  )
  process.exitCode = 1
}
