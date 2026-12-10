#!/usr/bin/env node
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const fixture = await readFile(new URL('./verify-go-ocr.go.tpl', import.meta.url))
const root = await mkdtemp(join(tmpdir(), 'go-ocr-'))
const project = join(root, 'go-ocr-api')
const core = '@molecule/api-ocr'
const chat = '@molecule/api-ai-local'
const bond = (kind) => `${core}-${kind}`
const providers = ['tesseract', 'molecule', 'textract', 'teleocr', 'llm']
const steps = ['typecheck', 'lint', 'build', 'unit']
const infrastructure = [
  'PATH',
  'HOME',
  'TMPDIR',
  'GOCACHE',
  'GOMODCACHE',
  'GOPATH',
  'GOTOOLCHAIN',
  'GOTMPDIR',
  'GOPROXY',
  'GOSUMDB',
  'GONOSUMDB',
  'GONOPROXY',
  'GOFLAGS',
  'GOMAXPROCS',
]
const env = {
  ...Object.fromEntries(
    infrastructure
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  ),
  GOWORK: 'off',
  MOLECULE_TELEMETRY: '0',
  JWT_SECRET: randomBytes(32).toString('hex'),
  DATABASE_PATH: join(root, 'go-ocr.sqlite'),
  MOLECULE_API_KEY: 'go-ocr-startup-fixture',
  AWS_TEXTRACT_REGION: 'us-east-1',
  AWS_EC2_METADATA_DISABLED: 'true',
  TESSERACT_LANGUAGE: 'eng',
  LOCAL_AI_BASE_URL: 'http://127.0.0.1:1/v1',
  LOCAL_AI_MODEL: 'go-vision-fixture',
  OCR_MODEL: 'go-vision-fixture',
  TELEOCR_MODEL: 'go-vision-fixture',
}

function run(program, args, cwd, extra = {}) {
  return execa(program, args, {
    cwd,
    env: { ...env, ...extra },
    extendEnv: false,
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd = project, extra = {}) {
  return run(process.execPath, [cli, ...args], cwd, extra)
}

function passed(result, stage) {
  const detail = (result.stderr || '').match(
    /(?:no space left on device|go mod tidy failed|Go generator produced invalid Go|go\.mod or go\.sum was modified|could not verify module|package is not supported)/i,
  )?.[0]
  assert.ok(
    !result.failed,
    `${stage} failed (${result.timedOut ? 'timeout' : result.exitCode}${detail ? `, ${detail}` : ''})`,
  )
  return result.stdout
}

async function verify(kind, settings = {}) {
  const selections = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const selected of [selections.requested, selections.injected]) {
    assert.ok(selected.includes(core))
    assert.deepEqual(
      providers.filter((candidate) => selected.includes(bond(candidate))),
      [kind],
    )
  }
  const report = JSON.parse(
    passed(
      await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
        ...settings,
        GO_MLCL_OCR_PROVIDER: kind,
      }),
      `Check generated ${kind} OCR scaffold`,
    ),
  )
  for (const step of steps) {
    const results = report.results.filter(({ kind: tested }) => tested === step)
    assert.ok(
      results.length && results.every(({ status }) => status === 'passed'),
      `${kind} ${step} did not pass`,
    )
  }
  if (kind === 'textract') {
    const invalid = await run(
      'go',
      ['test', '-count=1', '-run', '^TestHealthEndpoints$'],
      project,
      { AWS_TEXTRACT_ENDPOINT: 'https://go-invalid.example' },
    )
    assert.ok(
      invalid.failed &&
        invalid.stdout.includes('Textract scaffold requires a regional AWS endpoint'),
      'Textract accepted a custom endpoint',
    )
  }
}

try {
  assert.ok(!process.env.MLCL_GO_RUNTIME_DIR, 'Use the signed Go runtime for OCR verification')
  passed(await run('tesseract', ['--version'], root), 'Check native Tesseract')
  passed(
    await runCLI(
      ['create', 'go-ocr-api', '--type', 'api', '--language', 'go', '--no-interactive'],
      root,
    ),
    'Create Go API',
  )
  const main = await readFile(join(project, 'main.go'))
  passed(await runCLI(['add', bond('tesseract'), '--inject']), 'Inject native Tesseract OCR')
  await writeFile(join(project, 'ocr_scaffold_test.go'), fixture)
  await verify('tesseract')
  const conflict = await runCLI(['add', bond('molecule'), '--inject'])
  assert.ok(conflict.failed && conflict.stderr.includes('Select one Go OCR provider'))
  const missingChat = await runCLI([
    'swap',
    bond('llm'),
    '--replace',
    bond('tesseract'),
    '--no-interactive',
  ])
  assert.ok(missingChat.failed && missingChat.stderr.includes('Select a Go chat provider'))
  const languages = passed(await run('tesseract', ['--list-langs'], project), 'Find language data')
  const installed = languages.match(/List of available languages in "([^"]+)"/)?.[1]
  assert.ok(installed, 'Native Tesseract did not expose its installed language data directory')
  const source = join(root, 'go-model-source')
  const cache = join(root, 'go-model-cache')
  await mkdir(source)
  const model = await readFile(join(installed, 'eng.traineddata'))
  await writeFile(join(source, 'eng.traineddata.gz'), gzipSync(model))
  await verify('tesseract', { TESSERACT_MODEL_SOURCE: source, TESSERACT_MODEL_CACHE: cache })
  const [cacheBucket] = await readdir(cache)
  assert.ok(cacheBucket, 'Generated Tesseract did not cache the configured language data')
  assert.ok((await readFile(join(cache, cacheBucket, 'eng.traineddata'))).equals(model))
  let previous = 'tesseract'
  for (const kind of providers.slice(1)) {
    passed(
      await runCLI(['swap', bond(kind), '--replace', bond(previous), '--no-interactive']),
      `Select ${kind} OCR`,
    )
    await verify(kind)
    previous = kind
  }
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(state.injected.includes(chat), 'Local chat was not selected for TeleOCR')
  assert.deepEqual(await readFile(join(project, 'main.go')), main)
} finally {
  await rm(root, { recursive: true, force: true })
}
