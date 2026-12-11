#!/usr/bin/env node
/** Check the signed Go image-generation scaffold with a literal-loopback wire fixture. */
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-image-generation'
const providerPackage = (name) => `${core}-${name}`
const hosted = providerPackage('molecule')
const nativeProviders = {
  minimax: { key: 'MINIMAX_API_KEY', endpoint: 'https://api.minimax.io' },
  openai: { key: 'OPENAI_API_KEY', endpoint: 'https://api.openai.com' },
  stability: { key: 'STABILITY_API_KEY', endpoint: 'https://api.stability.ai' },
}
const translator = '@molecule/api-ai-translation-molecule'
const stages = ['typecheck', 'lint', 'build', 'unit']
const owned = ['main.go', '.env']
const persisted = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']
const transport = [
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'ALL_PROXY',
  'http_proxy',
  'https_proxy',
  'all_proxy',
]
const bypass = ['NO_PROXY', 'no_proxy']
const binding = 'TestGeneratedGoHostedImageBinding'
const loopback = 'TestGeneratedGoHostedImageLoopback'

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function environment(root) {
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
    ...transport,
    ...bypass,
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
    DATABASE_PATH: join(root, 'go-image-generation.sqlite'),
    MOLECULE_API_KEY: 'mk_go-image-startup-fixture',
    MOLECULE_SERVICES_URL: 'http://127.0.0.1:1',
    ...Object.fromEntries(
      Object.values(nativeProviders).map(({ key }) => [key, 'go-image-startup-fixture']),
    ),
  }
}

async function verifyHostedImage() {
  verify(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Clear MLCL_GO_RUNTIME_DIR to use the signed Go runtime.',
  )
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  verify(
    [core, hosted].every((name) => semver.valid(goApi.packages[name]?.minimumRuntime)),
    'Image generation must declare a signed Go runtime floor.',
  )
  const root = await mkdtemp(join(tmpdir(), 'go-hosted-image-generation-'))
  const env = environment(root)
  const run = (command, args, cwd, extra = {}) =>
    execa(command, args, {
      cwd,
      env: { ...env, ...extra },
      extendEnv: false,
      reject: false,
      timeout: 300_000,
    })
  const runCLI = (args, cwd, extra) => run(process.execPath, [cli, ...args], cwd, extra)

  async function scaffold(name, packages) {
    passed(
      await runCLI(
        [
          'create',
          name,
          '--type',
          'api',
          '--backend',
          'go',
          '--skip-install',
          '--no-verify',
          ...packages.flatMap((name) => ['--packages', name]),
        ],
        root,
      ),
      'Create the Go image-generation fixture',
    )
    return join(root, name)
  }

  async function verifySelection(project, mode) {
    const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
    const source = await readFile(join(project, 'molecule_generated.go'), 'utf8')
    for (const selection of [state.requested, state.injected]) {
      verify(
        selection.includes(core) &&
          [hosted, ...Object.keys(nativeProviders).map(providerPackage)].every(
            (name) => selection.includes(name) === (name === providerPackage(mode)),
          ),
        'Unexpected Go image-generation selection.',
      )
    }
    verify(
      source.includes('config.AIImageGeneration = imageGenerationProvider') === (mode !== 'core'),
      'Generated image-generation binding differs from the selected provider.',
    )
    if (mode === 'molecule') {
      verify(
        source.includes('ServicesURL: "https://api.molecule.dev/api/v1/services"') &&
          !source.includes('MOLECULE_SERVICES_URL'),
        'The generated image-generation credential must use the canonical services URL.',
      )
    }
    if (nativeProviders[mode]) {
      verify(
        source.includes(`BaseURL: "${nativeProviders[mode].endpoint}"`),
        'The generated native image provider must use its canonical endpoint.',
      )
    }
    const pin = [
      goApi.version,
      ...state.injected.flatMap((name) => {
        const minimum = goApi.packages[name]?.minimumRuntime
        return minimum ? [minimum] : []
      }),
    ].sort(semver.rcompare)[0]
    const manifest = JSON.parse(
      passed(
        await run('go', ['mod', 'edit', '-json'], project),
        'Inspect the generated image-generation module',
      ),
    )
    verify(
      !manifest.Replace?.length &&
        manifest.Require?.some(
          ({ Path: path, Version: version }) => path === goApi.module && version === pin,
        ),
      'Expected the signed runtime required by the selected packages and no replacement.',
    )
  }

  async function check(project, mode) {
    await verifySelection(project, mode)
    const testEnv = {
      GO_MLCL_IMAGE_GENERATION_MODE: mode,
      GOPROXY: 'off',
      ...Object.fromEntries(transport.map((name) => [name, 'http://127.0.0.1:1'])),
      ...Object.fromEntries(bypass.map((name) => [name, 'localhost,127.0.0.1,::1'])),
    }
    if (mode !== 'core') {
      const report = JSON.parse(
        passed(
          await runCLI(['check', '--steps', stages.join(','), '--json'], project, testEnv),
          `Check Go image generation with ${mode}`,
        ),
      )
      for (const stage of stages) {
        const checks = report.results?.filter(({ kind }) => kind === stage)
        verify(
          checks?.length && checks.every(({ status }) => status === 'passed'),
          `Go image generation with ${mode} did not pass ${stage}.`,
        )
      }
    }
    const tests = mode === 'molecule' ? [binding, loopback] : [binding]
    const named = passed(
      await run(
        'go',
        ['test', '-count=1', '-v', '-run', `^(${tests.join('|')})$`, './...'],
        project,
        testEnv,
      ),
      `Run Go image-generation ${mode} fixture tests`,
    )
    verify(
      tests.every((test) => new RegExp(`^--- PASS: ${test}\\b`, 'm').test(named)),
      'The named image-generation fixture tests must run.',
    )
    console.log(`Go SQLite image generation ${mode} passed selection and synthetic fixture checks.`)
  }

  try {
    const project = await scaffold('go-hosted-image-api', [core])
    const fixture = await readFile(
      new URL('./verify-go-hosted-image-generation.go.tpl', import.meta.url),
    )
    await writeFile(join(project, 'image_generation_test.go'), fixture, { flag: 'wx' })
    passed(
      await run('go', ['mod', 'tidy'], project),
      'Resolve the generated image test dependencies',
    )
    const snapshot = (files) => Promise.all(files.map((file) => readFile(join(project, file))))
    const owners = await snapshot(owned)
    await check(project, 'core')
    passed(
      await runCLI(['add', hosted, '--inject'], project),
      'Inject hosted Molecule image generation',
    )
    await check(project, 'molecule')
    const before = await snapshot(persisted)
    passed(
      await runCLI(['add', hosted, '--inject', '--no-install'], project),
      'Reinject hosted Molecule image generation',
    )
    verify(
      (await snapshot(persisted)).every((content, index) => content.equals(before[index])),
      'Reinjecting hosted image generation changed persisted scaffold files.',
    )
    verify(
      (await snapshot(owned)).every((content, index) => content.equals(owners[index])),
      'Hosted image generation changed application-owned files.',
    )

    let previous = hosted
    for (const [mode, { key }] of Object.entries(nativeProviders)) {
      const next = providerPackage(mode)
      const created = await scaffold(`go-image-${mode}-on-create`, [next])
      await verifySelection(created, mode)
      const example = await readFile(join(created, '.env.example'), 'utf8')
      verify(
        example.split('\n').filter((line) => line === `${key}=`).length === 1,
        'A fresh native image scaffold must declare one blank example key.',
      )
      passed(
        await runCLI(['swap', next, '--replace', previous, '--no-interactive'], project),
        `Swap Go image generation to ${mode}`,
      )
      await check(project, mode)
      previous = next
    }
    verify(
      (await snapshot(owned)).every((content, index) => content.equals(owners[index])),
      'Swapping native Go image generation changed application-owned files.',
    )

    const selected = await scaffold('go-image-generation-on-create', [hosted, translator])
    await verifySelection(selected, 'molecule')
    const example = await readFile(join(selected, '.env.example'), 'utf8')
    verify(
      example.split('\n').filter((line) => line === 'MOLECULE_API_KEY=').length === 1,
      'The generated environment must declare one blank shared project key.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyHostedImage()
} catch (error) {
  console.error(
    error instanceof VerificationError ? error.message : 'The Go image-generation verifier failed.',
  )
  process.exitCode = 1
}
