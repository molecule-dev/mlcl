#!/usr/bin/env node
/** Check generated Go analytics without sending events outside loopback fixtures. */
import { randomBytes } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-analytics'
const axiom = '@molecule/api-analytics-axiom'
const http = '@molecule/api-analytics-http'
const mixpanel = '@molecule/api-analytics-mixpanel'
const posthog = '@molecule/api-analytics-posthog'
const fixture = 'analytics_test.go'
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

function rejected(result, label) {
  verify(result.failed && !result.timedOut, label)
}

async function create(root, name, env, packages, fullStack = false) {
  const react = fullStack ? ['--framework', 'react'] : []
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
        ...react,
        '--packages',
        ...packages,
      ],
      root,
      env,
    ),
    'Create the Go analytics fixture',
  )
  return join(root, name, ...(fullStack ? ['api'] : []))
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, baseline) {
  const current = await snapshot(project, files)
  for (const [index, file] of files.entries()) {
    verify(baseline[index].equals(current[index]), `An analytics operation changed ${file}.`)
  }
}

async function check(project, env, registry, mode) {
  const state = JSON.parse(await readFile(join(project, managed[0]), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(axiom) === (mode === 'axiom') &&
        packages.includes(http) === (mode === 'http') &&
        packages.includes(mixpanel) === (mode === 'mixpanel') &&
        packages.includes(posthog) === (mode === 'posthog'),
      'The Go scaffold did not select exactly the requested analytics provider.',
    )
  }
  const manifest = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project, env), 'Inspect the Go module'),
  )
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    'The generated Go app must use the public pin without replacements.',
  )
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_ANALYTICS_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated analytics ${mode} checks`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The Go analytics ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyAnalytics() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-analytics.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-analytics-'))
  const syntheticAxiom = {
    AXIOM_TOKEN: 'go-axiom-fixture-token',
    AXIOM_DATASET: 'go-analytics-dataset',
    AXIOM_ORG_ID: 'go-analytics-org',
  }
  const posthogKey = randomBytes(24).toString('hex')
  const mixpanelToken = randomBytes(24).toString('hex')
  const env = {
    DATABASE_PATH: join(root, 'go-analytics.sqlite'),
    DATABASE_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    ...syntheticAxiom,
    AXIOM_EDGE_URL: '',
    MIXPANEL_TOKEN: mixpanelToken,
    MIXPANEL_HOST: '',
    MIXPANEL_GROUP_TYPE: 'go-analytics-team-type',
    MOLECULE_ANALYTICS_URL: 'http://127.0.0.1:1/go-analytics-sink',
    POSTHOG_API_KEY: posthogKey,
    POSTHOG_HOST: 'http://127.0.0.1:1',
    POSTHOG_GROUP_TYPE: 'go-analytics-team-type',
    PHOTON_BASE_URL: 'http://127.0.0.1:1',
  }
  async function prepare(project) {
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    await appendFile(
      join(project, '.env'),
      '\n' +
        Object.entries(syntheticAxiom)
          .map(([key, value]) => `${key}=${value}\n`)
          .join('') +
        `POSTHOG_API_KEY=${posthogKey}\nMIXPANEL_TOKEN=${mixpanelToken}\n`,
    )
    passed(await run('go', ['mod', 'tidy'], project, env), 'Resolve analytics fixture modules')
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, env),
      'Compile the analytics fixture',
    )
  }
  try {
    const mixpanelApp = await create(root, 'go-analytics-mixpanel', env, [mixpanel])
    const mixpanelExample = await readFile(join(mixpanelApp, '.env.example'), 'utf8')
    for (const key of ['MIXPANEL_TOKEN', 'MIXPANEL_HOST', 'MIXPANEL_GROUP_TYPE']) {
      verify(
        mixpanelExample.split('\n').includes(`${key}=`),
        'Mixpanel examples must leave settings blank.',
      )
    }
    await prepare(mixpanelApp)
    await check(mixpanelApp, env, goApi, 'mixpanel')
    const posthogApp = await create(root, 'go-analytics-posthog', env, [posthog])
    const posthogExample = await readFile(join(posthogApp, '.env.example'), 'utf8')
    for (const key of ['POSTHOG_API_KEY', 'POSTHOG_HOST', 'POSTHOG_GROUP_TYPE']) {
      verify(
        posthogExample.split('\n').includes(`${key}=`),
        'PostHog examples must leave settings blank.',
      )
    }
    const project = await create(root, 'go-analytics-api', env, [core])
    await prepare(project)
    await check(project, env, goApi, 'core')
    const ownerFiles = await snapshot(project, owned)
    const original = await snapshot(project, managed)
    rejected(
      await runCLI(['swap', axiom, '--no-interactive'], project, env),
      'The analytics swap accepted an app with no active provider.',
    )
    await unchanged(project, managed, original)

    passed(await runCLI(['add', axiom, '--inject'], project, env), 'Inject Go Axiom analytics')
    await check(project, env, goApi, 'axiom')
    const installed = await snapshot(project, managed)
    rejected(
      await runCLI(['add', http, '--inject', '--no-install'], project, env),
      'The scaffold accepted two analytics providers.',
    )
    rejected(
      await runCLI(['swap', http, '--replace', http, '--no-interactive'], project, env),
      'The analytics swap accepted a stale provider.',
    )
    await unchanged(project, managed, installed)

    const main = join(project, 'main.go')
    await appendFile(main, '\nvar _ = goAnalyticsFixtureUndefinedSymbol\n')
    const failed = await runCLI(
      ['swap', http, '--replace', axiom, '--no-interactive'],
      project,
      env,
    )
    rejected(failed, 'The analytics swap accepted application code that failed compilation.')
    verify(
      /undefined: goAnalyticsFixtureUndefinedSymbol/.test(`${failed.stdout}\n${failed.stderr}`),
      'The analytics swap did not report the expected compiler failure.',
    )
    await unchanged(project, managed, installed)
    await writeFile(main, ownerFiles[0])

    for (const [next, previous, mode] of [
      [http, axiom, 'http'],
      [posthog, http, 'posthog'],
      [mixpanel, posthog, 'mixpanel'],
      [axiom, mixpanel, 'axiom'],
    ]) {
      passed(
        await runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env),
        `Swap Go analytics to ${mode}`,
      )
      if (mode === 'posthog' || mode === 'mixpanel') {
        passed(
          await runCLI(['add', next, '--inject', '--no-install'], project, env),
          `Reinject Go ${mode} analytics`,
        )
      }
      await check(project, env, goApi, mode)
      await unchanged(project, owned, ownerFiles)
    }
    await unchanged(project, managed, installed)

    const fullStack = await create(
      root,
      'go-analytics-react',
      env,
      [http, '@molecule/api-geolocation-photon'],
      true,
    )
    const example = await readFile(join(fullStack, '.env.example'), 'utf8')
    verify(
      example
        .split('\n')
        .filter((line) => line.startsWith('MOLECULE_ANALYTICS_URL='))
        .join('') === 'MOLECULE_ANALYTICS_URL=' && !example.includes('AXIOM_TOKEN='),
      'The generated React API did not leave the selected analytics endpoint blank.',
    )
    await prepare(fullStack)
    await check(fullStack, env, goApi, 'http')
    passed(
      await runCLI(['swap', mixpanel, '--replace', http, '--no-interactive'], fullStack, env),
      'Swap React Go API analytics to Mixpanel',
    )
    await check(fullStack, env, goApi, 'mixpanel')
    console.log(
      'Go analytics passed standalone and React API checks, Axiom, HTTP, Mixpanel and PostHog swaps, and scoped loopback delivery.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyAnalytics()
} catch (error) {
  // Subprocess output could contain application credentials.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go analytics verifier failed.',
  )
  process.exitCode = 1
}
