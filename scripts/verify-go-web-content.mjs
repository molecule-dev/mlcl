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
const fixture = new URL('./verify-go-web-content.go.tpl', import.meta.url)
const registry = JSON.parse(
  await readFile(new URL('../registry.json', import.meta.url), 'utf8'),
).goApi
const core = '@molecule/api-web-content'
const readable = `${core}-readability`
const hosted = `${core}-molecule`
const root = await mkdtemp(join(tmpdir(), 'go-web-content-'))
const environment = {
  GOWORK: 'off',
  MOLECULE_TELEMETRY: '0',
  DATABASE_URL: '',
  DATABASE_PATH: join(root, 'go-web-content.sqlite'),
  JWT_SECRET: randomBytes(32).toString('hex'),
  SECURE_COOKIES: 'false',
  PARTITIONED_COOKIES: 'false',
  MOLECULE_API_KEY: '',
  MOLECULE_SERVICES_URL: 'http://127.0.0.1:1',
}

async function run(program, args, cwd, mode) {
  return execa(program, args, {
    cwd,
    env: {
      ...environment,
      GO_MLCL_WEB_CONTENT_MODE: mode ?? '',
      MOLECULE_API_KEY: mode === 'molecule' ? 'go-synthetic-content-key' : '',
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

async function verify(project, mode) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(
    state.injected.includes(core) &&
      state.injected.includes(mode === 'readability' ? readable : hosted),
  )
  assert.ok(!state.injected.includes(mode === 'readability' ? hosted : readable))
  const module = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Inspect Go pin'),
  )
  assert.ok(
    !module.Replace?.length &&
      module.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
  )
  const checks = ['typecheck', 'lint', 'build', 'unit']
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', checks.join(','), '--json'], project, mode),
      'Check generated Go web content',
    ),
  )
  for (const name of checks) {
    const entries = report.results.filter(({ kind }) => kind === name)
    assert.ok(
      entries.length && entries.every(({ status }) => status === 'passed'),
      `Missing passing ${name} check`,
    )
  }
}

try {
  assert.ok(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Use the signed public Go runtime for web content verification',
  )
  const scaffold = ['--backend', 'go', '--skip-install', '--no-verify']
  passed(
    await runCLI(
      ['create', 'go-content-api', '--type', 'api', ...scaffold, '--packages', core],
      root,
    ),
    'Create core Go app',
  )
  const api = join(root, 'go-content-api')
  passed(await runCLI(['add', readable, '--inject'], api), 'Inject Readability')
  await writeFile(join(api, 'web_content_fixture_test.go'), await readFile(fixture), { flag: 'wx' })
  await verify(api, 'readability')
  const managed = join(api, 'molecule_generated.go')
  const before = await readFile(managed)
  const conflict = await runCLI(['add', hosted, '--inject', '--no-install'], api)
  assert.ok(
    conflict.failed && !conflict.timedOut && (await readFile(managed)).equals(before),
    'Conflicting providers must leave the scaffold intact',
  )
  const environmentPath = join(api, '.env')
  const owned = await readFile(environmentPath)
  passed(
    await runCLI(['swap', hosted, '--replace', readable, '--no-interactive'], api),
    'Swap to hosted web content',
  )
  assert.ok(
    (await readFile(environmentPath)).equals(owned),
    'Provider swap edited the owner environment',
  )
  await verify(api, 'molecule')
  passed(
    await runCLI(
      [
        'create',
        'go-content-react',
        '--type',
        'full-stack',
        '--framework',
        'react',
        ...scaffold,
        '--packages',
        hosted,
      ],
      root,
    ),
    'Create React and Go web content app',
  )
  const fullStack = join(root, 'go-content-react', 'api')
  const example = await readFile(join(fullStack, '.env.example'), 'utf8')
  assert.ok(
    example.includes('\nMOLECULE_API_KEY=\n') && example.includes('\nMOLECULE_SERVICES_URL='),
  )
  await writeFile(join(fullStack, 'web_content_fixture_test.go'), await readFile(fixture), {
    flag: 'wx',
  })
  passed(await run('go', ['mod', 'tidy'], fullStack), 'Resolve React Go module')
  await verify(fullStack, 'molecule')
  console.log(
    'Go web content passed standalone add and swap, scoped broker requests, and React API checks.',
  )
} catch (error) {
  console.error(
    error instanceof assert.AssertionError ? error.message : 'The Go web content verifier failed.',
  )
  process.exitCode = 1
} finally {
  await rm(root, { recursive: true, force: true })
}
