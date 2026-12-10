#!/usr/bin/env node
/** Exercise generated Go email selection and vendor wire contracts on literal loopback. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-emails'
const providers = ['resend', 'sendgrid', 'mailgun', 'ses']
const bond = (provider) => `${core}-${provider}`
const steps = ['typecheck', 'lint', 'build', 'unit']
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']
const owned = ['main.go', '.env']
const wireTests = ['TestGeneratedHostedEmailConfig', 'TestGeneratedHostedEmailLoopback']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function fixtureEnv(root) {
  const system = ['PATH', 'HOME', 'TMPDIR', 'GOCACHE', 'GOMODCACHE', 'GOPATH', 'GOTOOLCHAIN']
  return {
    ...Object.fromEntries(
      system
        .filter((name) => process.env[name] !== undefined)
        .map((name) => [name, process.env[name]]),
    ),
    GOWORK: 'off',
    MOLECULE_TELEMETRY: '0',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    DATABASE_PATH: join(root, 'go-hosted-email-fixture.sqlite'),
    EMAIL_FROM: 'go-sender@example.invalid',
    APP_ORIGIN: 'http://127.0.0.1:1',
    RESEND_API_KEY: 'go-resend-startup-fixture',
    SENDGRID_API_KEY: 'go-sendgrid-startup-fixture',
    MAILGUN_API_KEY: 'go-mailgun-startup-fixture',
    MAILGUN_DOMAIN: 'go-mail.example.invalid',
    MAILGUN_TEST_MODE: 'true',
    AWS_SES_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: 'go-ses-startup-fixture',
    AWS_SECRET_ACCESS_KEY: 'go-ses-startup-secret-fixture',
    AWS_EC2_METADATA_DISABLED: 'true',
  }
}

async function verifyHostedEmail() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed Go runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-hosted-email-'))
  const project = join(root, 'go-hosted-email-api')
  const env = fixtureEnv(root)
  const run = (command, args, cwd, extra = {}) =>
    execa(command, args, {
      cwd,
      env: { ...env, ...extra },
      extendEnv: false,
      reject: false,
      timeout: 300_000,
    })
  const runCLI = (args, cwd = project, extra) => run(process.execPath, [cli, ...args], cwd, extra)
  const snapshot = (files) => Promise.all(files.map((file) => readFile(join(project, file))))

  async function unchanged(files, before, detail) {
    const after = await snapshot(files)
    verify(
      after.every((file, index) => file.equals(before[index])),
      detail,
    )
  }

  async function rejects(args, detail) {
    const result = await runCLI(args)
    verify(
      result.failed && !result.timedOut && result.stderr.includes(detail),
      'The generated app did not reject an invalid email transport selection.',
    )
  }

  async function check(kind) {
    const entry = goApi.packages[bond(kind)]
    const record = entry.emailTransport
    const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
    for (const selection of [state.requested, state.injected]) {
      verify(
        selection.includes(core) &&
          providers.every(
            (candidate) => selection.includes(bond(candidate)) === (candidate === kind),
          ),
        'The generated app selected an unexpected email transport.',
      )
    }
    const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
    if (kind === 'ses') {
      verify(
        source.includes(`if setting("${record.endpointEnv}") != ""`) &&
          source.includes(`Config{Region: setting("${record.regionEnv}")}`),
        'The generated SES app accepted a configured endpoint override.',
      )
    } else {
      const scopedOrigin =
        kind === 'mailgun'
          ? [record.apiOrigin, record.euApiOrigin].every((origin) =>
              source.includes(`mailOrigin = "${origin}"`),
            ) && source.includes('BaseURL: mailOrigin')
          : source.includes(`BaseURL: "${record.apiOrigin}"`)
      verify(
        scopedOrigin &&
          source.includes(`scaffoldHostedEmailKey(setting, "${record.apiKeyEnv}")`) &&
          !source.includes('RESEND_BASE_URL') &&
          !source.includes('SENDGRID_BASE_URL'),
        'The generated app did not scope its email credentials to the canonical vendor origin.',
      )
    }

    const manifest = JSON.parse(
      passed(await run('go', ['mod', 'edit', '-json'], project), 'Inspect the generated Go module'),
    )
    const runtime = semver.gt(entry.minimumRuntime, goApi.version)
      ? entry.minimumRuntime
      : goApi.version
    verify(
      !manifest.Replace?.length &&
        manifest.Require?.some((entry) => entry.Path === goApi.module && entry.Version === runtime),
      'The fixture must use the signed runtime without a module replacement.',
    )
    const testEnv = {
      GO_MLCL_HOSTED_EMAIL_PROVIDER: kind,
      GOPROXY: 'off',
      HTTPS_PROXY: 'http://127.0.0.1:1',
    }
    const report = JSON.parse(
      passed(
        await runCLI(['check', '--steps', steps.join(','), '--json'], project, testEnv),
        `Generated ${kind} check`,
      ),
    )
    for (const step of steps) {
      const results = report.results?.filter(({ kind }) => kind === step)
      verify(
        results?.length && results.every(({ status }) => status === 'passed'),
        `Generated ${kind} ${step} failed.`,
      )
    }
    const tested = passed(
      await run(
        'go',
        ['test', '-count=1', '-run', `^(${wireTests.join('|')})$`, '-v', './...'],
        project,
        testEnv,
      ),
      `Run the ${kind} startup and wire tests`,
    )
    verify(
      wireTests.every((name) => new RegExp(`^--- PASS: ${name}\\b`, 'm').test(tested)),
      'The hosted email startup and wire tests must run.',
    )
    console.log(
      `Go SQLite ${kind} wiring, explicit loopback credentials, and redirect checks passed.`,
    )
  }

  try {
    passed(
      await runCLI(
        [
          'create',
          'go-hosted-email-api',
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
      'Create the Go email transport fixture',
    )
    const originalOwners = await snapshot(owned)
    passed(await runCLI(['add', bond('resend'), '--inject']), 'Inject Resend')
    const probe = await readFile(
      new URL('./verify-go-hosted-email-transports.go.tpl', import.meta.url),
    )
    await writeFile(join(project, 'hosted_email_transports_test.go'), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], project), 'Resolve the fixture module')
    await check('resend')

    const initialWiring = await snapshot(managed)
    await rejects(
      ['add', bond('sendgrid'), '--inject', '--no-install'],
      'Select one Go email transport',
    )
    await rejects(
      ['swap', bond('sendgrid'), '--replace', bond('capture'), '--no-install', '--no-interactive'],
      `The active Go email transport is ${bond('resend')}`,
    )
    await unchanged(
      managed,
      initialWiring,
      'Rejected email selections changed the generated wiring or module.',
    )
    passed(
      await runCLI(['swap', bond('sendgrid'), '--replace', bond('resend'), '--no-interactive']),
      'Swap Resend for SendGrid',
    )
    await check('sendgrid')
    passed(
      await runCLI(['swap', bond('mailgun'), '--replace', bond('sendgrid'), '--no-interactive']),
      'Swap SendGrid for Mailgun',
    )
    await check('mailgun')
    passed(
      await runCLI(['swap', bond('ses'), '--replace', bond('mailgun'), '--no-interactive']),
      'Swap Mailgun for Amazon SES',
    )
    await check('ses')
    await unchanged(
      owned,
      originalOwners,
      'Email transport selection changed application-owned code.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyHostedEmail()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go hosted email verifier failed.',
  )
  process.exitCode = 1
}
