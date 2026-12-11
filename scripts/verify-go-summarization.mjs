#!/usr/bin/env node
/** Verify generated Go summarization against a loopback-only service fixture. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-summarization'
const hosted = `${core}-molecule`
const steps = ['typecheck', 'unit']

class VerificationError extends Error {}

function assert(condition, message) {
  if (!condition) throw new VerificationError(message)
}

async function run(command, args, cwd, env, label) {
  const result = await execa(command, args, {
    cwd,
    env,
    extendEnv: false,
    reject: false,
    timeout: 300_000,
  })
  assert(
    !result.failed,
    result.timedOut
      ? `${label} timed out.`
      : `${label} failed (exit ${result.exitCode ?? 'unknown'}).`,
  )
  return result.stdout
}

function runCLI(args, cwd, env, label) {
  return run(process.execPath, [cli, ...args], cwd, env, label)
}

function isolatedEnvironment() {
  const allowed = [
    'PATH',
    'HOME',
    'TMPDIR',
    'GOCACHE',
    'GOMODCACHE',
    'GOPATH',
    'GOTMPDIR',
    'GOMAXPROCS',
    'GOTOOLCHAIN',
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
    JWT_SECRET: randomBytes(32).toString('hex'),
  }
}

async function scaffold(root, slug, selected, env) {
  await runCLI(
    [
      'create',
      slug,
      '--type',
      'api',
      '--backend',
      'go',
      '--packages',
      selected,
      '--skip-install',
      '--no-verify',
    ],
    root,
    env,
    'Create a Go summarization fixture',
  )
  return join(root, slug)
}

async function verifySelection(project, goApi, env, selected) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    assert(
      packages.includes(core) && packages.includes(hosted) === selected,
      'Unexpected Go summarization selection.',
    )
  }
  const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
  assert(
    source.includes('config.AISummarization = summarizationProvider') === selected &&
      /ServicesURL:\s+summarizationbackend\.DefaultServicesURL/.test(source) === selected,
    'Summarization wiring differs from the selection.',
  )
  const manifest = JSON.parse(
    await run('go', ['mod', 'edit', '-json'], project, env, 'Read the generated Go module'),
  )
  const version = [goApi.version, goApi.packages[core].minimumRuntime]
  if (selected) version.push(goApi.packages[hosted].minimumRuntime)
  assert(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        (entry) => entry.Path === goApi.module && entry.Version === semver.rsort(version)[0],
      ),
    'Expected the configured signed Go runtime and no replacement.',
  )
}

async function check(project, env, mode) {
  const report = JSON.parse(
    await runCLI(
      ['check', '--steps', steps.join(','), '--json'],
      project,
      { ...env, GO_MLCL_SUMMARIZATION_MODE: mode },
      `Go summarization ${mode} check`,
    ),
  )
  for (const kind of steps) {
    const results = report.results?.filter((result) => result.kind === kind)
    assert(
      results?.length && results.every((result) => result.status === 'passed'),
      `Go summarization ${mode} ${kind} failed.`,
    )
  }
}

async function verifySummarization() {
  assert(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the signed runtime.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-summarization-'))
  try {
    const env = { ...isolatedEnvironment(), DATABASE_PATH: join(root, 'go-summarization.sqlite') }
    const project = await scaffold(root, 'go-summary-api', core, env)
    await writeFile(
      join(project, 'go_summarization_test.go'),
      await readFile(new URL('./verify-go-summarization.go.tpl', import.meta.url)),
      { flag: 'wx' },
    )
    await run('go', ['mod', 'tidy'], project, env, 'Resolve the core summarization dependencies')
    await verifySelection(project, goApi, env, false)
    await check(project, env, 'core')
    console.log('Go SQLite passed the core-only summarization contract and compiler checks.')

    const ownedFiles = ['main.go', '.env', '.env.example']
    const owned = await Promise.all(ownedFiles.map((name) => readFile(join(project, name))))
    const hostedEnv = { ...env, MOLECULE_API_KEY: 'mk_go-summary-fixture' }
    await runCLI(['add', hosted, '--inject'], project, hostedEnv, 'Inject hosted summarization')
    await verifySelection(project, goApi, env, true)
    await check(project, hostedEnv, 'hosted')
    await runCLI(
      ['add', hosted, '--inject', '--no-install'],
      project,
      hostedEnv,
      'Reinject hosted summarization',
    )
    await verifySelection(project, goApi, env, true)
    for (const [index, name] of ownedFiles.entries()) {
      assert(
        (await readFile(join(project, name))).equals(owned[index]),
        'Summarization injection changed an application-owned file.',
      )
    }
    const selectedAtCreation = await scaffold(
      root,
      'go-hosted-summary-api',
      `${hosted},@molecule/api-ai-translation-molecule`,
      env,
    )
    await verifySelection(selectedAtCreation, goApi, env, true)
    const example = (await readFile(join(selectedAtCreation, '.env.example'), 'utf8')).split('\n')
    assert(
      example.filter((line) => line.startsWith('MOLECULE_API_KEY=')).length === 1 &&
        example.includes('MOLECULE_API_KEY='),
      'The hosted summarization scaffold must leave one blank example key.',
    )
    console.log('Go SQLite passed hosted summarization, guarded loopback and compiler checks.')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifySummarization()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go summarization verifier failed.',
  )
  process.exitCode = 1
}
