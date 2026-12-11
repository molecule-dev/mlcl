#!/usr/bin/env node
/** Verify generated applications select and use one video room bond. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-video-rooms'
const daily = `${core}-daily-co`
const livekit = `${core}-livekit`
const files = ['main.go', 'main_test.go', '.env', '.env.example']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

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
]
const env = {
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

const command = (args, cwd, extra = {}) => run(process.execPath, [cli, ...args], cwd, extra)

function run(executable, args, cwd, extra = {}) {
  return execa(executable, args, {
    cwd,
    env: { ...env, ...extra },
    extendEnv: false,
    reject: false,
    timeout: 180_000,
  })
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function check(project, provider, registry, credentials) {
  const mode = provider === daily ? 'daily' : 'livekit'
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    verify(
      packages.includes(core) &&
        packages.includes(provider) &&
        packages.filter((item) => item === daily || item === livekit).length === 1,
      `The generated ${mode} application did not select exactly one video room provider.`,
    )
  }
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Read the video rooms module'),
  )
  verify(
    !module.Replace?.length &&
      module.Require?.some(
        (entry) => entry.Path === registry.module && entry.Version === registry.version,
      ),
    'The generated video rooms application must use the signed module.',
  )
  const steps = ['typecheck', 'lint', 'build', 'unit']
  const probe = await command(['check', '--steps', steps.join(','), '--json'], project, {
    ...credentials,
    GO_MLCL_ROOM_MODE: mode,
  })
  const report = JSON.parse(passed(probe, 'Run video room checks'))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The ${mode} ${step} check did not pass.`,
    )
  }
}

async function verifyScaffolds() {
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-video-rooms.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-video-rooms-'))
  const dailyEnv = { DAILY_CO_API_KEY: 'go-daily-room-fixture' }
  const roomEnv = {
    LIVEKIT_URL: 'https://go-room.example.test',
    LIVEKIT_API_KEY: 'go-livekit-room-fixture',
    LIVEKIT_API_SECRET: randomBytes(32).toString('hex'),
  }
  const flags = ['--backend', 'go', '--skip-install', '--no-verify']
  try {
    const name = 'go-room-api'
    passed(
      await command(['create', name, '--type', 'api', ...flags, '--packages', core], root),
      'Create the Go video rooms application',
    )
    const api = join(root, name)
    await writeFile(join(api, 'go_video_rooms_test.go'), probe, { flag: 'wx' })
    const owned = await Promise.all(files.map((name) => readFile(join(api, name))))
    passed(await command(['add', daily, '--inject'], api, dailyEnv), 'Inject Daily video rooms')
    await check(api, daily, goApi, dailyEnv)
    const conflict = await command(['add', livekit, '--inject', '--no-install'], api, roomEnv)
    verify(
      conflict.failed &&
        !conflict.timedOut &&
        /Select one Go video room provider/.test(`${conflict.stdout}\n${conflict.stderr}`),
      'Adding a second video room provider must fail.',
    )
    passed(
      await command(['swap', livekit, '--replace', daily, '--no-interactive'], api, roomEnv),
      'Swap to LiveKit rooms',
    )
    for (const [index, name] of files.entries()) {
      verify(
        owned[index].equals(await readFile(join(api, name))),
        'The provider swap modified a user-owned file.',
      )
    }
    await check(api, livekit, goApi, roomEnv)

    const full = 'go-room-react'
    passed(
      await command(
        [
          'create',
          full,
          '--type',
          'full-stack',
          '--framework',
          'react',
          ...flags,
          '--packages',
          livekit,
        ],
        root,
        roomEnv,
      ),
      'Create the React LiveKit application',
    )
    const generated = join(root, full, 'api')
    const example = (await readFile(join(generated, '.env.example'), 'utf8')).split('\n')
    for (const key of Object.keys(roomEnv)) {
      verify(
        example.filter((line) => line.startsWith(`${key}=`)).join('') === `${key}=`,
        'The generated settings must contain one blank entry for each LiveKit credential.',
      )
    }
    await writeFile(join(generated, 'go_video_rooms_test.go'), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], generated), 'Resolve generated React LiveKit modules')
    await check(generated, livekit, goApi, roomEnv)
    console.log(
      'Go video room scaffolds passed provider selection, swaps, and private LiveKit rooms over loopback.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyScaffolds()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go video rooms verifier failed.',
  )
  process.exitCode = 1
}
