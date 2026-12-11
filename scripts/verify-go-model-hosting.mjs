#!/usr/bin/env node
/** Verify model hosting injection and swaps in generated Go APIs. */
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-model-hosting'
const steps = ['typecheck', 'lint', 'build', 'unit']
const systemKeys = [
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
  'GO_MLCL_VERIFY_LIVE_MODEL_DOCKER',
]
const sandbox = {
  ...Object.fromEntries(systemKeys.map((name) => [name, process.env[name]])),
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

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(executable, args, cwd, settings = {}) {
  return execa(executable, args, {
    cwd,
    env: { ...sandbox, ...settings },
    extendEnv: false,
    reject: false,
    timeout: 180_000,
  })
}

const command = (args, cwd, settings) => run(process.execPath, [cli, ...args], cwd, settings)

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function check(project, name, settings, pinned) {
  const selected = `${core}-${name}`
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(selected) &&
        packages.filter((item) => item.startsWith(`${core}-`)).length === 1,
      `The ${name} scaffold did not select exactly one model hosting provider.`,
    )
  }
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Read the Go module'),
  )
  verify(
    !module.Replace?.length &&
      module.Require?.some(
        (entry) => entry.Path === pinned.module && entry.Version === pinned.version,
      ),
    'The generated API did not use the signed Go module.',
  )
  const response = await command(['check', '--steps', steps.join(','), '--json'], project, {
    ...settings,
    GO_MLCL_MODEL_PROVIDER: name,
  })
  const report = JSON.parse(passed(response, `Check the ${name} scaffold`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The ${name} ${step} check did not pass.`,
    )
  }
}

async function verifyModelHosting() {
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-model-hosting.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-model-hosting-'))
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  })
  const settings = {
    docker: { MODEL_HOST_DOCKER_SCOPE: `go-model-${randomBytes(6).toString('hex')}` },
    koyeb: { KOYEB_API_TOKEN: 'go-koyeb-fixture' },
    runpod: { RUNPOD_API_KEY: 'go-runpod-fixture' },
    modal: {
      MODAL_TOKEN_ID: 'go-modal-id',
      MODAL_TOKEN_SECRET: 'go-modal-secret',
      MODAL_WORKSPACE: 'go-fixture-workspace',
    },
    'cloud-run': {
      GOOGLE_CLOUD_PROJECT: 'go-fixture-project',
      GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        client_email: 'go-model@example.test',
        private_key: privateKey,
      }),
    },
  }
  const flags = ['--backend', 'go', '--skip-install', '--no-verify']
  try {
    passed(
      await command(
        ['create', 'go-model-api', '--type', 'api', ...flags, '--packages', core],
        root,
      ),
      'Create a Go model API',
    )
    const api = join(root, 'go-model-api')
    const ownedNames = ['main.go', 'main_test.go', '.env', '.env.example']
    const owned = await Promise.all(ownedNames.map((name) => readFile(join(api, name))))
    await writeFile(join(api, 'go_model_hosting_test.go'), probe, { flag: 'wx' })
    let previous = 'docker'
    passed(
      await command(['add', `${core}-${previous}`, '--inject'], api, settings[previous]),
      'Inject Docker model hosting',
    )
    await check(api, previous, settings[previous], goApi)
    const conflict = await command(['add', `${core}-koyeb`, '--inject', '--no-install'], api)
    verify(
      conflict.failed &&
        /Select one Go model hosting provider/.test(`${conflict.stdout}\n${conflict.stderr}`),
      'A second model hosting provider must be rejected.',
    )
    for (const name of ['koyeb', 'runpod', 'modal', 'cloud-run']) {
      passed(
        await command(
          ['swap', `${core}-${name}`, '--replace', `${core}-${previous}`, '--no-interactive'],
          api,
          settings[name],
        ),
        `Swap to ${name}`,
      )
      await check(api, name, settings[name], goApi)
      previous = name
    }
    for (const [index, name] of ownedNames.entries()) {
      verify(
        owned[index].equals(await readFile(join(api, name))),
        'Model hosting changes modified a user-owned file.',
      )
    }

    passed(
      await command(
        [
          'create',
          'go-model-react',
          '--type',
          'full-stack',
          '--framework',
          'react',
          ...flags,
          '--packages',
          `${core}-docker`,
        ],
        root,
      ),
      'Create a React app with Go model hosting',
    )
    const full = join(root, 'go-model-react', 'api')
    const example = (await readFile(join(full, '.env.example'), 'utf8')).split('\n')
    verify(
      example.filter((line) => line.startsWith('MODEL_HOST_DOCKER_SCOPE=')).join('') ===
        'MODEL_HOST_DOCKER_SCOPE=',
      'The Docker scope example must be blank.',
    )
    await writeFile(join(full, 'go_model_hosting_test.go'), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], full), 'Resolve React Go model hosting dependencies')
    await check(full, 'docker', settings.docker, goApi)
    console.log(
      'Go model hosting passed CLI injection, provider swaps, and checks in standalone and React scaffolds.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyModelHosting()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go model hosting verifier failed.',
  )
  process.exitCode = 1
}
