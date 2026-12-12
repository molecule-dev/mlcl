#!/usr/bin/env node
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const fixture = await readFile(new URL('./verify-go-image.go.tpl', import.meta.url))
const registry = JSON.parse(
  await readFile(new URL('../registry.json', import.meta.url), 'utf8'),
).goApi
const core = '@molecule/api-image'
const provider = (name) => `${core}-${name}`
const root = await mkdtemp(join(tmpdir(), 'go-image-'))

async function run(program, args, cwd, mode) {
  return execa(program, args, {
    cwd,
    env: {
      GOWORK: 'off',
      MOLECULE_TELEMETRY: '0',
      DATABASE_URL: '',
      DATABASE_PATH: join(root, 'go-image.sqlite'),
      JWT_SECRET: randomBytes(32).toString('hex'),
      SECURE_COOKIES: 'false',
      PARTITIONED_COOKIES: 'false',
      GO_MLCL_IMAGE_PROVIDER: mode ?? '',
      MOLECULE_API_KEY: mode === 'molecule' ? 'go-synthetic-image-key' : '',
      MOLECULE_SERVICES_URL: 'http://127.0.0.1:1/api/v1/services',
      MOLECULE_IMAGE_MAGICK_PATH: '',
      MOLECULE_IMAGE_FFMPEG_PATH: '',
      MOLECULE_IMAGE_AVIF_ENCODER_PATH: '',
    },
    reject: false,
    timeout: 180_000,
  })
}

function passed(result, stage) {
  assert.ok(!result.failed, `${stage} failed (${result.timedOut ? 'timeout' : result.exitCode})`)
  return result.stdout
}

function runCLI(args, cwd, mode) {
  return run(process.execPath, [cli, ...args], cwd, mode)
}

async function verify(project, mode, execute = true) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(
    state.injected.includes(core) && state.injected.includes(provider(mode)),
    `${mode} is missing its image core or provider selection`,
  )
  for (const other of ['jimp', 'molecule', 'sharp'].filter((name) => name !== mode)) {
    assert.ok(!state.injected.includes(provider(other)), `${mode} retained the ${other} provider`)
  }
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Inspect Go module'),
  )
  assert.ok(
    !module.Replace?.length &&
      module.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    `${mode} did not retain the signed Go runtime module pin`,
  )
  const checks = execute ? ['typecheck', 'lint', 'build', 'unit'] : ['typecheck', 'lint', 'build']
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', checks.join(','), '--json'], project, mode),
      `Check generated Go ${mode} image app`,
    ),
  )
  for (const name of checks) {
    const entries = report.results.filter(({ kind }) => kind === name)
    assert.ok(
      entries.length && entries.every(({ status }) => status === 'passed'),
      `${mode} ${name} did not pass`,
    )
  }
}

try {
  assert.ok(!process.env.MLCL_GO_RUNTIME_DIR, 'Use the signed Go runtime for the image verifier')
  const scaffold = ['--backend', 'go', '--skip-install', '--no-verify']
  passed(
    await runCLI(
      ['create', 'go-image-api', '--type', 'api', ...scaffold, '--packages', core],
      root,
    ),
    'Create standalone Go image API',
  )
  const project = join(root, 'go-image-api')
  passed(await runCLI(['add', provider('jimp'), '--inject'], project), 'Inject Jimp')
  await writeFile(join(project, 'image_fixture_test.go'), fixture, { flag: 'wx' })
  await verify(project, 'jimp')
  const generatedFile = join(project, 'molecule_generated.go')
  const original = await readFile(generatedFile)
  const duplicate = await runCLI(['add', provider('sharp'), '--inject', '--no-install'], project)
  assert.ok(
    duplicate.failed && !duplicate.timedOut && (await readFile(generatedFile)).equals(original),
    'Adding a conflicting image provider changed the generated file',
  )
  const originalEnv = await readFile(join(project, '.env'))
  passed(
    await runCLI(
      ['swap', provider('sharp'), '--replace', provider('jimp'), '--no-interactive'],
      project,
    ),
    'Swap Jimp to Sharp',
  )
  const sharp = !(await run('magick', ['-version'], project)).failed
  await verify(project, 'sharp', sharp)
  passed(
    await runCLI(
      ['swap', provider('molecule'), '--replace', provider('sharp'), '--no-interactive'],
      project,
    ),
    'Swap Sharp to hosted image transformations',
  )
  assert.ok(
    (await readFile(join(project, '.env'))).equals(originalEnv),
    'Image swaps edited the project environment',
  )
  await verify(project, 'molecule')
  passed(
    await runCLI(
      [
        'create',
        'go-image-react',
        '--type',
        'full-stack',
        '--framework',
        'react',
        ...scaffold,
        '--packages',
        provider('molecule'),
      ],
      root,
    ),
    'Create React project with hosted image transformations',
  )
  const reactAPI = join(root, 'go-image-react', 'api')
  const example = await readFile(join(reactAPI, '.env.example'), 'utf8')
  assert.ok(
    example.includes('\nMOLECULE_API_KEY=\n') && example.includes('\nMOLECULE_SERVICES_URL='),
    'The hosted image example did not include the broker settings',
  )
  await writeFile(join(reactAPI, 'image_fixture_test.go'), fixture, { flag: 'wx' })
  passed(await run('go', ['mod', 'tidy'], reactAPI), 'Resolve React Go image module')
  await verify(reactAPI, 'molecule')
  console.log(
    `Go image providers passed add, swap, check, and transforms${sharp ? ' with live ImageMagick' : ' with Sharp compilation'}.`,
  )
} catch (error) {
  console.error(
    error instanceof assert.AssertionError ? error.message : 'The Go image verifier failed.',
  )
  process.exitCode = 1
} finally {
  await rm(root, { recursive: true, force: true })
}
