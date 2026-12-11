#!/usr/bin/env node
/** Verify standalone and React Go code sandbox scaffolds against the signed runtime. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-code-sandbox'
const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
const probe = await readFile(new URL('./verify-go-code-sandbox.go.tpl', import.meta.url))
const steps = ['typecheck', 'lint', 'build', 'unit']
const environment = [
  'PATH',
  'HOME',
  'TMPDIR',
  'GOCACHE',
  'GOMODCACHE',
  'GOPATH',
  'GOTMPDIR',
  'GOMAXPROCS',
  'GOFLAGS',
  'GOTOOLCHAIN',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
]
const isolated = {
  ...Object.fromEntries(environment.map((name) => [name, process.env[name]])),
  GOENV: 'off',
  GOWORK: 'off',
  GOPROXY: 'https://proxy.golang.org',
  GOSUMDB: 'sum.golang.org',
  GONOPROXY: 'none',
  GONOSUMDB: 'none',
  GOVCS: '*:off',
  MOLECULE_TELEMETRY: '0',
  JWT_SECRET: randomBytes(32).toString('hex'),
}

class VerificationError extends Error {}

function require(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(binary, args, cwd, settings = {}) {
  return execa(binary, args, {
    cwd,
    env: { ...isolated, ...settings },
    extendEnv: false,
    reject: false,
    timeout: 180_000,
  })
}

const command = (args, cwd, settings) => run(process.execPath, [cli, ...args], cwd, settings)

function passed(result, label) {
  require(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function check(project, provider, settings) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    const selected = packages.filter((name) => name.startsWith(`${core}-`))
    require(packages.includes(core) &&
      selected.length === 1 &&
      selected[0] ===
        `${core}-${provider}`, `The scaffold did not select only the ${provider} code sandbox provider.`)
  }
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Read go.mod'),
  )
  require(!module.Replace?.length &&
    module.Require?.some(
      (item) => item.Path === goApi.module && item.Version === goApi.version,
    ), 'The scaffold did not use the signed Go runtime.')
  const result = await command(['check', '--steps', steps.join(','), '--json'], project, {
    ...settings,
    GO_MLCL_SANDBOX_PROVIDER: goApi.packages[`${core}-${provider}`].codeSandbox.kind,
  })
  const report = JSON.parse(passed(result, `Check the ${provider} scaffold`))
  for (const step of steps) {
    const checks = report.results?.filter(({ kind }) => kind === step)
    require(checks?.length &&
      checks.every(
        ({ status }) => status === 'passed',
      ), `The ${provider} ${step} check did not pass.`)
  }
}

async function verify() {
  const scope = `go-mlcl-sandbox-${randomBytes(6).toString('hex')}`
  const liveE2B = process.env.GO_MLCL_VERIFY_LIVE_E2B === '1'
  require(!liveE2B || process.env.E2B_API_KEY, 'Live E2B checks require an API key.')
  const dockerSettings = {
    CODE_SANDBOX_DOCKER_SCOPE: scope,
    GO_MLCL_SANDBOX_LIVE: process.env.GO_MLCL_VERIFY_LIVE_SANDBOX_DOCKER,
  }
  const e2bSettings = {
    E2B_SCOPE: scope,
    E2B_API_KEY: liveE2B ? process.env.E2B_API_KEY : 'go-sandbox-fixture',
    GO_MLCL_SANDBOX_LIVE: liveE2B ? '1' : '0',
  }
  const flags = ['--backend', 'go', '--skip-install', '--no-verify']
  const root = await mkdtemp(join(tmpdir(), 'go-code-sandbox-'))
  try {
    const api = join(root, 'go-sandbox-api')
    passed(
      await command(
        ['create', 'go-sandbox-api', '--type', 'api', ...flags, '--packages', core],
        root,
      ),
      'Create the Go API',
    )
    const ownedFiles = ['main.go', 'main_test.go', '.env', '.env.example']
    const owned = await Promise.all(ownedFiles.map((name) => readFile(join(api, name))))
    await writeFile(join(api, 'go_code_sandbox_test.go'), probe, { flag: 'wx' })
    passed(
      await command(['add', `${core}-docker`, '--inject'], api, dockerSettings),
      'Inject Docker',
    )
    await check(api, 'docker', dockerSettings)
    const conflict = await command(['add', `${core}-e2b`, '--inject', '--no-install'], api)
    require(conflict.failed &&
      /Select one Go code sandbox provider/.test(
        conflict.stderr,
      ), 'The CLI accepted two code sandbox providers.')
    passed(
      await command(
        ['swap', `${core}-e2b`, '--replace', `${core}-docker`, '--no-interactive'],
        api,
        e2bSettings,
      ),
      'Swap from Docker to E2B',
    )
    await check(api, 'e2b', e2bSettings)
    let previous = 'e2b'
    for (const [name, settings] of [
      [
        'flyio',
        {
          FLY_API_TOKEN: 'go-fly-machines-fixture',
          FLY_ORG_SLUG: 'go-fixture-organization',
          FLY_SANDBOX_APP_PREFIX: scope,
        },
      ],
      ['flyio-sprites', { SPRITE_TOKEN: 'go-sprites-fixture', SPRITES_NAME_PREFIX: `${scope}-` }],
    ]) {
      passed(
        await command(
          ['swap', `${core}-${name}`, '--replace', `${core}-${previous}`, '--no-interactive'],
          api,
          settings,
        ),
        `Swap to ${name}`,
      )
      await check(api, name, settings)
      previous = name
    }
    for (const [index, name] of ownedFiles.entries()) {
      require(owned[index].equals(await readFile(join(api, name))), 'A user-owned file changed.')
    }

    passed(
      await command(
        [
          'create',
          'go-sandbox-react',
          '--type',
          'full-stack',
          '--framework',
          'react',
          ...flags,
          '--packages',
          `${core}-e2b`,
        ],
        root,
      ),
      'Create the React scaffold with E2B',
    )
    const full = join(root, 'go-sandbox-react', 'api')
    const example = (await readFile(join(full, '.env.example'), 'utf8')).split('\n')
    for (const name of ['E2B_SCOPE', 'E2B_API_KEY', 'E2B_TEMPLATE_ID', 'E2B_ALLOW_OUT']) {
      const lines = example.filter((line) => line.startsWith(`${name}=`))
      require(lines.length === 1 && lines[0] === `${name}=`, 'E2B example settings must be blank.')
    }
    await writeFile(join(full, 'go_code_sandbox_test.go'), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], full), 'Resolve React scaffold dependencies')
    await check(full, 'e2b', e2bSettings)
    console.log('Go code sandbox injection, swap, configuration and checks passed.')
    if (dockerSettings.GO_MLCL_SANDBOX_LIVE === '1') console.log('Live Docker scope check passed.')
    if (liveE2B) console.log('Live E2B scope checks passed.')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verify()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go code sandbox verifier failed.',
  )
  process.exitCode = 1
}
