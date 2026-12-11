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
const fixture = await readFile(new URL('./verify-go-templating.go.tpl', import.meta.url))
const core = '@molecule/api-templating'
const handlebars = `${core}-handlebars`
const mjml = `${core}-mjml`
const root = await mkdtemp(join(tmpdir(), 'go-templating-'))
const compiler = join(root, 'compiler')

const environment = {
  GOWORK: 'off',
  MOLECULE_TELEMETRY: '0',
  DATABASE_URL: '',
  DATABASE_PATH: join(root, 'go-templating.sqlite'),
  JWT_SECRET: randomBytes(32).toString('hex'),
  SECURE_COOKIES: 'false',
  PARTITIONED_COOKIES: 'false',
}

function run(program, args, cwd, kind = 'handlebars') {
  return execa(program, args, {
    cwd,
    env: {
      ...environment,
      GO_MLCL_TEMPLATING_KIND: kind,
      MOLECULE_MJML_NODE_DIR: kind === 'mjml' ? compiler : '',
    },
    reject: false,
    timeout: 180_000,
  })
}

function passed(result, stage) {
  assert.ok(!result.failed, `${stage} failed (${result.timedOut ? 'timeout' : result.exitCode})`)
  return result.stdout
}

function runCLI(args, cwd, kind) {
  return run(process.execPath, [cli, ...args], cwd, kind)
}

async function verify(project, kind) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(
    state.injected.includes(core) && state.injected.includes(`${core}-${kind}`),
    'Missing Go templating selection',
  )
  assert.ok(
    !state.injected.includes(kind === 'mjml' ? handlebars : mjml),
    'Conflicting template providers',
  )
  const kinds = ['typecheck', 'lint', 'build', 'unit']
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', kinds.join(','), '--json'], project, kind),
      `Check generated Go ${kind} template provider`,
    ),
  )
  for (const name of kinds) {
    const entries = report.results.filter(({ kind }) => kind === name)
    assert.ok(
      entries.length && entries.every(({ status }) => status === 'passed'),
      `Templating ${name} did not pass`,
    )
  }
}

try {
  assert.ok(
    !process.env.MLCL_GO_RUNTIME_DIR,
    'Use the signed Go runtime for templating verification',
  )
  passed(
    await run(
      'npm',
      [
        'install',
        '--prefix',
        compiler,
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--save-exact',
        'mjml@5.4.1',
      ],
      root,
    ),
    'Install the pinned local MJML runtime',
  )
  const scaffold = ['--backend', 'go', '--skip-install', '--no-verify']
  passed(
    await runCLI(['create', 'go-template-api', '--type', 'api', ...scaffold], root),
    'Create Go template API',
  )
  const api = join(root, 'go-template-api')
  passed(await runCLI(['add', core, '--inject'], api), 'Inject default Handlebars')
  await writeFile(join(api, 'templating_fixture_test.go'), fixture, { flag: 'wx' })
  await verify(api, 'handlebars')
  passed(
    await runCLI(['swap', mjml, '--replace', handlebars, '--no-interactive'], api),
    'Swap to local MJML',
  )
  await verify(api, 'mjml')
  passed(
    await runCLI(
      [
        'create',
        'go-template-react',
        '--type',
        'full-stack',
        '--framework',
        'react',
        ...scaffold,
        '--packages',
        mjml,
      ],
      root,
    ),
    'Create React project with an MJML API',
  )
  const react = join(root, 'go-template-react', 'api')
  assert.ok(
    (await readFile(join(react, '.env.example'), 'utf8')).includes('MOLECULE_MJML_NODE_DIR='),
  )
  await writeFile(join(react, 'templating_fixture_test.go'), fixture, { flag: 'wx' })
  passed(await run('go', ['mod', 'tidy'], react), 'Resolve the signed React API runtime')
  await verify(react, 'mjml')
  console.log(
    'Go Handlebars and MJML passed injection, swaps, escaping, and generated React API checks.',
  )
} catch (error) {
  console.error(
    error instanceof assert.AssertionError ? error.message : 'The Go templating verifier failed.',
  )
  process.exitCode = 1
} finally {
  await rm(root, { recursive: true, force: true })
}
