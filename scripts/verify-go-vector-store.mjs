#!/usr/bin/env node
/** Exercise generated Go vector stores without sharing external fixture records. */
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

import { createPool } from '@molecule/api-database-postgresql'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-ai-vector-store'
const providers = {
  memory: '@molecule/api-ai-vector-store-memory',
  pgvector: '@molecule/api-ai-vector-store-pgvector',
  chroma: '@molecule/api-ai-vector-store-chroma',
  pinecone: '@molecule/api-ai-vector-store-pinecone',
}
const fixture = 'vector_store_test.go'
const steps = ['typecheck', 'lint', 'build', 'unit']
const owned = ['main.go', fixture, '.env', '.env.example']
const managed = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

function loopback(value, protocols, setting) {
  let address
  try {
    address = new URL(value)
  } catch (error) {
    throw new VerificationError(`Set ${setting} to a local test service URL.`, { cause: error })
  }
  verify(
    protocols.includes(address.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(address.hostname) &&
      !address.hash,
    `Set ${setting} to a loopback test service.`,
  )
  return address
}

async function withVectorDatabases(url, runFixture) {
  const address = loopback(url, ['postgres:', 'postgresql:'], 'MOLECULE_TEST_PGVECTOR_URL')
  verify(
    [...address.searchParams.keys()].every((key) => key === 'sslmode'),
    'Use a pgvector test URL with connection credentials in the authority and optional sslmode.',
  )
  address.pathname = '/postgres'
  const pool = createPool({
    connectionString: address.href,
    connectionTimeoutMillis: 10_000,
    max: 1,
  })
  const names = { vector: `go-vector-data-${randomUUID()}`, api: `go-vector-api-${randomUUID()}` }
  const ownedDatabases = []
  const urls = {}
  try {
    for (const [kind, name] of Object.entries(names)) {
      try {
        await pool.query(`CREATE DATABASE "${name}"`)
        ownedDatabases.push(name)
      } catch (error) {
        throw new VerificationError('Could not create dedicated pgvector test databases.', {
          cause: error,
        })
      }
      const fixtureURL = new URL(address.href)
      fixtureURL.pathname = `/${name}`
      urls[kind] = fixtureURL.href
    }
    await runFixture(urls)
  } finally {
    const cleanup = await Promise.allSettled(
      ownedDatabases.map((name) => pool.query(`DROP DATABASE "${name}" WITH (FORCE)`)),
    )
    await pool.end()
    verify(
      cleanup.every(({ status }) => status === 'fulfilled'),
      'Could not remove a dedicated pgvector fixture database.',
    )
  }
}

function run(command, args, cwd, env) {
  return execa(command, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 300_000,
  })
}

function runCLI(args, cwd, env) {
  return run(process.execPath, [cli, ...args], cwd, env)
}

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

function rejected(result, label) {
  verify(result.failed && !result.timedOut, label)
}

async function create(root, name, env, packages, fullStack = false) {
  passed(
    await runCLI(
      [
        'create',
        name,
        '--type',
        fullStack ? 'full-stack' : 'api',
        '--backend',
        'go',
        '--skip-install',
        '--no-verify',
        ...(fullStack ? ['--framework', 'react'] : []),
        '--packages',
        ...packages,
      ],
      root,
      env,
    ),
    'Create the Go vector store fixture',
  )
  return join(root, name, ...(fullStack ? ['api'] : []))
}

function snapshot(project, files) {
  return Promise.all(files.map((file) => readFile(join(project, file))))
}

async function unchanged(project, files, baseline) {
  const current = await snapshot(project, files)
  for (const [index, file] of files.entries()) {
    verify(baseline[index].equals(current[index]), `A vector store operation changed ${file}.`)
  }
}

async function check(project, env, registry, mode) {
  const state = JSON.parse(await readFile(join(project, managed[0]), 'utf8'))
  for (const packages of [state.requested, state.injected]) {
    verify(
      packages.includes(core) &&
        Object.entries(providers).every(
          ([kind, name]) => packages.includes(name) === (kind === mode),
        ),
      'The Go scaffold did not select exactly the requested vector store.',
    )
  }
  const manifest = JSON.parse(
    passed(await run('go', ['mod', 'edit', '-json'], project, env), 'Inspect the Go module'),
  )
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        ({ Path: path, Version: pin }) => path === registry.module && pin === registry.version,
      ),
    'The generated Go app must use the signed public pin without replacements.',
  )
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, {
    ...env,
    GO_MLCL_VECTOR_MODE: mode,
  })
  const report = JSON.parse(passed(result, `Generated vector store ${mode} checks`))
  for (const step of steps) {
    const results = report.results?.filter(({ kind }) => kind === step)
    verify(
      results?.length && results.every(({ status }) => status === 'passed'),
      `The Go vector store ${mode} ${step} did not pass (${results?.map(({ status }) => status).join(', ') || 'missing result'}).`,
    )
  }
}

async function verifyFixture(root, goApi, probe, urls, chroma) {
  const env = {
    DATABASE_PATH: join(root, 'go-vector-app.sqlite'),
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: urls.api,
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    PGVECTOR_URL: urls.vector,
    VECTOR_STORE_NAMESPACE: `go-vector-${randomUUID()}`,
    CHROMA_URL: 'http://127.0.0.1:1',
    CHROMA_API_KEY: '',
    CHROMA_TENANT: '',
    CHROMA_DATABASE: '',
    PINECONE_API_KEY: 'go-vector-synthetic-bearer',
    PINECONE_INDEX_PREFIX: 'go-vector-pinecone-',
    PINECONE_CLOUD: '',
    PINECONE_REGION: '',
    MOLECULE_TEST_CHROMA_URL: chroma,
  }
  async function prepare(project, settings) {
    await writeFile(join(project, fixture), probe, { flag: 'wx' })
    passed(
      await run('go', ['mod', 'tidy'], project, settings),
      'Resolve vector store fixture modules',
    )
    passed(
      await run('go', ['test', '-run', '^$', './...'], project, settings),
      'Compile the vector store fixture',
    )
  }
  const project = await create(root, 'go-vector-api', env, [core])
  await prepare(project, env)
  await check(project, env, goApi, 'core')
  const ownerFiles = await snapshot(project, owned)
  const original = await snapshot(project, managed)
  rejected(
    await runCLI(['swap', providers.memory, '--no-interactive'], project, env),
    'Swap accepted a vector store app with no active provider.',
  )
  await unchanged(project, managed, original)

  passed(
    await runCLI(['add', providers.memory, '--inject'], project, env),
    'Inject Go memory vector store',
  )
  await check(project, env, goApi, 'memory')
  const initial = await snapshot(project, managed)
  rejected(
    await runCLI(['add', providers.pgvector, '--inject', '--no-install'], project, env),
    'The scaffold accepted two vector stores.',
  )
  rejected(
    await runCLI(
      ['swap', providers.pgvector, '--replace', providers.chroma, '--no-interactive'],
      project,
      env,
    ),
    'The vector store swap accepted a stale provider.',
  )
  await unchanged(project, managed, initial)

  const main = join(project, 'main.go')
  await appendFile(main, '\nvar _ = goVectorFixtureUndefinedSymbol\n')
  const failed = await runCLI(
    ['swap', providers.pgvector, '--replace', providers.memory, '--no-interactive'],
    project,
    env,
  )
  rejected(failed, 'The vector store swap accepted application code that failed compilation.')
  verify(
    /undefined: goVectorFixtureUndefinedSymbol/.test(`${failed.stdout}\n${failed.stderr}`),
    'The vector store swap did not report the expected compiler failure.',
  )
  await unchanged(project, managed, initial)
  await writeFile(main, ownerFiles[0])

  for (const [next, previous] of [
    ['pgvector', 'memory'],
    ['memory', 'pgvector'],
    ['chroma', 'memory'],
    ['memory', 'chroma'],
    ['pinecone', 'memory'],
    ['memory', 'pinecone'],
  ]) {
    passed(
      await runCLI(
        ['swap', providers[next], '--replace', providers[previous], '--no-interactive'],
        project,
        env,
      ),
      `Swap Go vector store to ${next}`,
    )
    await check(project, env, goApi, next)
    await unchanged(project, owned, ownerFiles)
  }
  await unchanged(project, managed, initial)

  const fullEnv = { ...env, DATABASE_URL: urls.api }
  const fullStack = await create(
    root,
    'go-vector-react',
    fullEnv,
    [providers.chroma, '@molecule/api-database-postgresql'],
    true,
  )
  const example = await readFile(join(fullStack, '.env.example'), 'utf8')
  for (const key of ['CHROMA_URL', 'CHROMA_API_KEY', 'VECTOR_STORE_NAMESPACE']) {
    verify(
      example
        .split('\n')
        .filter((line) => line.startsWith(`${key}=`))
        .join('') === `${key}=`,
      'The generated Chroma settings must begin blank.',
    )
  }
  await prepare(fullStack, fullEnv)
  await check(fullStack, fullEnv, goApi, 'chroma')
}

async function verifyVectorStore() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR to use the public Go module.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const probe = await readFile(new URL('./verify-go-vector-store.go.tpl', import.meta.url))
  const root = await mkdtemp(join(tmpdir(), 'go-vector-store-'))
  try {
    const chroma = process.env.MOLECULE_TEST_CHROMA_URL
      ? loopback(
          process.env.MOLECULE_TEST_CHROMA_URL,
          ['http:', 'https:'],
          'MOLECULE_TEST_CHROMA_URL',
        )
      : undefined
    verify(
      !chroma ||
        (!chroma.username && !chroma.password && !chroma.search && chroma.pathname === '/'),
      'Use an uncredentialed local Chroma fixture origin.',
    )
    await withVectorDatabases(process.env.MOLECULE_TEST_PGVECTOR_URL, (urls) =>
      verifyFixture(root, goApi, probe, urls, chroma?.href ?? ''),
    )
    console.log(
      chroma
        ? 'Go vector store passed SQLite and PostgreSQL apps, memory and pgvector swaps, live Chroma, and loopback Pinecone.'
        : 'Go vector store passed SQLite and PostgreSQL apps, memory and pgvector swaps, and loopback Chroma and Pinecone.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyVectorStore()
} catch (error) {
  // Never print credentials, database URLs, or child process logs.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go vector store verifier failed.',
  )
  process.exitCode = 1
}
