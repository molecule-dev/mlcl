#!/usr/bin/env node
/** Exercise generated speech capability wiring against synthetic loopback requests. */
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-speech'
const packageName = (provider) => `${core}-${provider}`
const providers = ['molecule', 'openai', 'whistle']
const checks = ['typecheck', 'unit']

class VerificationError extends Error {}

function assert(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env) {
  return execa(command, args, { cwd, env, extendEnv: false, reject: false, timeout: 300_000 })
}

function cliRun(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  assert(
    !result.failed,
    result.timedOut
      ? `${label} timed out.`
      : `${label} failed (exit ${result.exitCode ?? 'unknown'}).`,
  )
  return result.stdout
}

function isolatedEnv(database) {
  const allowed = [
    'PATH',
    'HOME',
    'TMPDIR',
    'GOCACHE',
    'GOMODCACHE',
    'GOPATH',
    'GOTMPDIR',
    'GOTOOLCHAIN',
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
  const system = Object.fromEntries(
    allowed.flatMap((name) => {
      const value = process.env[name]
      return value === undefined ? [] : [[name, value]]
    }),
  )
  return {
    ...system,
    GOENV: 'off',
    GOWORK: 'off',
    GOPROXY: 'https://proxy.golang.org',
    GOSUMDB: 'sum.golang.org',
    GONOPROXY: 'none',
    GONOSUMDB: 'none',
    GOVCS: '*:off',
    MOLECULE_TELEMETRY: '0',
    DATABASE_PATH: database,
    JWT_SECRET: randomBytes(32).toString('hex'),
  }
}

async function scaffold(root, slug, selection, env) {
  passed(
    await cliRun(
      [
        'create',
        slug,
        '--type',
        'api',
        '--backend',
        'go',
        '--packages',
        selection,
        '--skip-install',
        '--no-verify',
      ],
      root,
      env,
    ),
    'Create a Go speech fixture',
  )
  return join(root, slug)
}

async function verifySelection(project, goApi, env, mode) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    assert(
      packages.includes(core) &&
        providers.every((name) => packages.includes(packageName(name)) === (mode === name)),
      'The generated speech selection differs from the requested provider.',
    )
  }
  const managed = await readFile(join(project, 'molecule_generated.go'), 'utf8')
  assert(
    managed.includes('config.Speech = speechProvider') === providers.includes(mode) &&
      /ServicesURL:\s+speechbackend\.DefaultServicesURL/.test(managed) === (mode === 'molecule') &&
      /BaseURL:\s+"https:\/\/api\.openai\.com"/.test(managed) === (mode === 'openai') &&
      managed.includes('speechbackend.OpenNeedle(') === (mode === 'whistle'),
    'The generated speech binding or credential destination differs from the selection.',
  )
  const list = [goApi.version, goApi.packages[core].minimumRuntime]
  if (providers.includes(mode)) list.push(goApi.packages[packageName(mode)].minimumRuntime)
  const manifest = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project, env), 'Read the generated Go module'),
  )
  assert(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        (entry) => entry.Path === goApi.module && entry.Version === semver.rsort(list)[0],
      ),
    'Expected the signed speech runtime without a local replacement.',
  )
}

async function verifyOfflineSpeech(root, goApi, env, probe) {
  const input = process.env.MOLECULE_TEST_WHISTLE_NODE_DIR
  const nodeDir = input || join(root, 'go-whistle')
  const assets = join(nodeDir, 'assets')
  const settings = {
    ...env,
    MOLECULE_WHISTLE_NODE_DIR: nodeDir,
    NEEDLE_ENGINE_PATH: join(assets, 'needle.js'),
    NEEDLE_WASM_PATH: join(assets, 'needle.wasm'),
    NEEDLE_WHISTLE_WEIGHTS: join(assets, 'whistle.cact'),
    GO_MLCL_WHISTLE_AUDIO: input ? join(assets, 'go-spoken.wav') : '',
  }
  if (!input) {
    await mkdir(assets, { recursive: true })
    await Promise.all(
      [settings.NEEDLE_ENGINE_PATH, settings.NEEDLE_WASM_PATH, settings.NEEDLE_WHISTLE_WEIGHTS].map(
        (file) => writeFile(file, 'go-lazy-load-fixture', { flag: 'wx' }),
      ),
    )
  }
  const app = await scaffold(root, 'go-whistle-api', packageName('molecule'), env)
  await writeFile(join(app, 'go_speech_test.go'), probe, { flag: 'wx' })
  passed(
    await cliRun(
      ['swap', packageName('whistle'), '--replace', packageName('molecule')],
      app,
      settings,
    ),
    'Swap hosted speech for offline Whistle',
  )
  await verifySelection(app, goApi, env, 'whistle')
  await check(app, settings, 'whistle')

  const created = await scaffold(root, 'go-created-whistle', packageName('whistle'), settings)
  const example = (await readFile(join(created, '.env.example'), 'utf8')).split('\n')
  assert(
    [
      'MOLECULE_WHISTLE_NODE_DIR=',
      'NEEDLE_ENGINE_PATH=',
      'NEEDLE_WASM_PATH=',
      'NEEDLE_WHISTLE_WEIGHTS=',
    ].every((entry) => example.includes(entry)) && !example.includes('MOLECULE_API_KEY='),
    'The offline scaffold should expose local paths without requiring a hosted key.',
  )
  console.log(
    input
      ? 'Go Whistle passed the signed swap, local WASM transcription and worker shutdown.'
      : 'Go Whistle passed the signed swap, lazy startup and local-path validation.',
  )
}

async function check(project, env, mode) {
  const json = passed(
    await cliRun(['check', '--steps', checks.join(','), '--json'], project, {
      ...env,
      GO_MLCL_SPEECH_MODE: mode,
    }),
    `Go speech ${mode} check`,
  )
  const { results } = JSON.parse(json)
  for (const kind of checks) {
    const runs = results?.filter((result) => result.kind === kind)
    assert(
      runs?.length && runs.every((result) => result.status === 'passed'),
      `Go speech ${mode} ${kind} failed.`,
    )
  }
}

async function verifySpeech() {
  assert(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed public runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-speech-'))
  try {
    const env = isolatedEnv(join(root, 'go-speech.sqlite'))
    const app = await scaffold(root, 'go-speech-api', core, env)
    const probe = await readFile(new URL('./verify-go-speech.go.tpl', import.meta.url))
    await writeFile(join(app, 'go_speech_test.go'), probe, { flag: 'wx' })
    passed(await run('go', ['mod', 'tidy'], app, env), 'Resolve core speech modules')
    await verifySelection(app, goApi, env, 'core')
    await check(app, env, 'core')
    console.log('Go SQLite passed core-only speech and compiler checks.')

    const molecule = packageName('molecule')
    const openai = packageName('openai')
    const hostedEnv = { ...env, MOLECULE_API_KEY: 'mk_go-speech-fixture' }
    const openAIEnv = { ...env, OPENAI_API_KEY: 'go-openai-speech-fixture' }
    const ownedFiles = ['main.go', '.env', '.env.example']
    const owned = await Promise.all(ownedFiles.map((name) => readFile(join(app, name))))
    passed(await cliRun(['add', molecule, '--inject'], app, hostedEnv), 'Inject hosted speech')
    await verifySelection(app, goApi, env, 'molecule')
    await check(app, hostedEnv, 'molecule')
    console.log('Go SQLite passed hosted speech wire, validation and guarded redirects.')

    const conflict = await cliRun(['add', openai, '--inject', '--no-install'], app, env)
    assert(
      conflict.failed &&
        !conflict.timedOut &&
        /Select one Go speech provider/.test(conflict.stderr),
      'Speech injection did not guard the active provider.',
    )
    await verifySelection(app, goApi, env, 'molecule')
    passed(
      await cliRun(['swap', openai, '--replace', molecule], app, openAIEnv),
      'Swap hosted speech for OpenAI',
    )
    await verifySelection(app, goApi, env, 'openai')
    await check(app, openAIEnv, 'openai')
    passed(
      await cliRun(['swap', molecule, '--replace', openai], app, hostedEnv),
      'Restore hosted speech',
    )
    await verifySelection(app, goApi, env, 'molecule')
    for (const [index, name] of ownedFiles.entries()) {
      assert(
        (await readFile(join(app, name))).equals(owned[index]),
        'Speech wiring changed an application-owned file.',
      )
    }
    const created = await scaffold(
      root,
      'go-created-speech',
      `${molecule},@molecule/api-ai-summarization-molecule`,
      env,
    )
    await verifySelection(created, goApi, env, 'molecule')
    const example = (await readFile(join(created, '.env.example'), 'utf8')).split('\n')
    assert(
      example.filter((line) => line.startsWith('MOLECULE_API_KEY=')).length === 1 &&
        example.includes('MOLECULE_API_KEY='),
      'Hosted providers should share one blank example key.',
    )
    console.log(
      'Go SQLite passed OpenAI speech wire, guarded redirects and compiler-checked swaps.',
    )
    await verifyOfflineSpeech(root, goApi, env, probe)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifySpeech()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go speech verifier failed.',
  )
  process.exitCode = 1
}
