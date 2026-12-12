#!/usr/bin/env node
/** Check signed Go offline embeddings scaffolds using a private Node worker fixture. */
import { appendFile, lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-embeddings'
const packageName = (name) => `${core}-${name}`
const fixture = 'local_embeddings_test.go'
const workerDir = 'embeddings-worker'
const workerFiles = ['package.json', 'package-lock.json', 'models.lock.json'].map((name) =>
  join(workerDir, name),
)
const ownedFiles = ['main.go', '.env', '.env.example']
const managedFiles = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function run(command, args, cwd, env = {}) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 360_000,
  })
}

function runCLI(args, cwd) {
  return run(process.execPath, [cli, ...args], cwd)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function readExisting(path) {
  return lstat(path).catch((error) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, expected) {
  const current = await snapshot(project, files)
  verify(
    current.every((content, index) => content.equals(expected[index])),
    'A worker operation modified preserved project files.',
  )
}

async function create(root, slug, selected, fullStack = false) {
  passed(
    await runCLI(
      [
        'create',
        slug,
        '--type',
        fullStack ? 'full-stack' : 'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        ...(fullStack ? ['--framework', 'react'] : []),
        '--packages',
        selected,
      ],
      root,
    ),
    'Create signed Go offline embedding project',
  )
  return join(root, slug, ...(fullStack ? ['api'] : []))
}

async function signed(project, registry) {
  const definition = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project), 'Inspect Go runtime pin'),
  )
  verify(
    !definition.Replace?.length &&
      definition.Require?.some(
        ({ Path: path, Version: version }) =>
          path === registry.module && version === registry.version,
      ),
    'The offline embeddings fixture used an unexpected runtime pin or a replacement.',
  )
}

async function checkWorker(project, registry, probe, mode) {
  await signed(project, registry)
  const worker = await snapshot(project, workerFiles)
  const [manifest, dependencyLock, modelLock] = worker.map((data) => JSON.parse(data.toString()))
  verify(
    manifest.dependencies['@huggingface/transformers'] === '4.3.1' &&
      dependencyLock.packages['node_modules/@huggingface/transformers'].version === '4.3.1' &&
      Object.values(dependencyLock.packages)
        .slice(1)
        .every(({ integrity }) => integrity),
    'The generated worker npm dependencies were not pinned.',
  )
  verify(
    modelLock.models[mode] &&
      /^[0-9a-f]{40}$/.test(modelLock.models[mode].revision) &&
      Object.values(modelLock.models[mode].files).every(
        ({ size, sha256 }) =>
          Number.isSafeInteger(size) && size > 0 && /^[0-9a-f]{64}$/.test(sha256),
      ),
    'The generated worker model files were not pinned.',
  )
  verify(
    !(await readExisting(join(project, workerDir, 'node_modules'))),
    'Generating an optional Go worker installed Node packages.',
  )
  await writeFile(join(project, fixture), probe, { flag: 'wx' })
  try {
    passed(await run('go', ['mod', 'tidy'], project), 'Resolve the signed Go runtime')
    passed(
      await run(
        'go',
        ['test', '-run', '^TestGeneratedLocalEmbeddings$', '-count=1', './...'],
        project,
        {
          GO_MLCL_LOCAL_EMBEDDINGS_MODE: mode,
        },
      ),
      `Verify offline ${mode} worker and cleanup`,
    )
    const report = JSON.parse(
      passed(
        await runCLI(['check', '--steps', 'typecheck,lint,build', '--json'], project),
        `Check signed offline ${mode} scaffold`,
      ),
    )
    verify(
      report.results?.length === 3 && report.results.every(({ status }) => status === 'passed'),
      `The offline ${mode} scaffold check failed.`,
    )
  } finally {
    await rm(join(project, fixture), { force: true })
  }
  console.log(`Go ${mode} offline embeddings worker and compiler checks passed`)
}

async function verifyWorker() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the signed runtime.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url)))
  const probe = await readFile(new URL('./verify-go-local-embeddings.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-local-embeddings-'))
  try {
    const project = await create(root, 'go-offline-embeddings-api', core)
    passed(await run('go', ['mod', 'tidy'], project), 'Resolve core-only Go runtime')
    await signed(project, goApi)
    const plain = await snapshot(project, managedFiles)
    const owner = await snapshot(project, ownedFiles)
    const worker = join(project, workerDir)
    verify(!(await readExisting(worker)), 'Core-only Go scaffold created a local worker.')
    const add = ['add', packageName('local'), '--inject']

    await mkdir(worker)
    const ownerWorkerFile = join(project, workerFiles[0])
    await writeFile(ownerWorkerFile, '{"name":"go-test-owner"}\n')
    const declined = await runCLI([...add, '--no-install'], project)
    verify(
      declined.failed &&
        /would overwrite .*package\.json/.test(`${declined.stdout}\n${declined.stderr}`),
      'Go injection accepted a conflicting owner worker package.',
    )
    await unchanged(project, managedFiles, plain)
    verify(
      (await readFile(ownerWorkerFile, 'utf8')) === '{"name":"go-test-owner"}\n',
      'The owner worker file was overwritten.',
    )
    await rm(worker, { recursive: true })

    const main = join(project, 'main.go')
    await appendFile(main, '\nvar _ = goOfflineEmbeddingUndefinedSymbol\n')
    const broken = await runCLI(add, project)
    verify(
      broken.failed &&
        /undefined: goOfflineEmbeddingUndefinedSymbol/.test(`${broken.stdout}\n${broken.stderr}`),
      'Go injection accepted a compiler error in the owner app.',
    )
    await unchanged(project, managedFiles, plain)
    verify(!(await readExisting(worker)), 'A rejected Go injection created worker files.')
    await writeFile(main, owner[0])

    passed(await runCLI(add, project), 'Inject the offline Go provider')
    const installed = await snapshot(project, workerFiles)
    await checkWorker(project, goApi, probe, 'local')
    for (const [next, previous] of [
      ['embeddinggemma', 'local'],
      ['openai', 'embeddinggemma'],
      ['local', 'openai'],
    ]) {
      passed(
        await runCLI(
          ['swap', packageName(next), '--replace', packageName(previous), '--no-interactive'],
          project,
        ),
        `Swap Go embeddings to ${next}`,
      )
      await signed(project, goApi)
      await unchanged(project, ownedFiles, owner)
      await unchanged(project, workerFiles, installed)
      if (next === 'embeddinggemma') await checkWorker(project, goApi, probe, next)
    }

    const reactAPI = await create(
      root,
      'go-offline-embeddings-react',
      packageName('embeddinggemma'),
      true,
    )
    await unchanged(reactAPI, workerFiles, installed)
    const example = await readFile(join(reactAPI, '.env.example'), 'utf8')
    verify(
      example.split('\n').includes('MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH='),
      'The React Go API did not show its local model setting.',
    )
    await checkWorker(reactAPI, goApi, probe, 'embeddinggemma')
    console.log('Go offline embeddings create, inject, swap, rollback, and React API passed')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyWorker()
} catch (error) {
  console.error(
    error instanceof VerificationError
      ? error.message
      : 'Go local embeddings verification could not complete.',
  )
  process.exitCode = 1
}
