#!/usr/bin/env node
/** Verify the Go upload and search bindings in an isolated generated application. */
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

import { createPool } from '@molecule/api-database-postgresql'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const sqlite = '@molecule/api-database-sqlite'
const postgres = '@molecule/api-database-postgresql'
const filesystem = '@molecule/api-uploads-filesystem'
const searchSqlite = '@molecule/api-search-sqlite'
const searchPostgres = '@molecule/api-search-postgres'
const searchMeili = '@molecule/api-search-meilisearch'
const searchTypesense = '@molecule/api-search-typesense'
const steps = ['typecheck', 'lint', 'build', 'unit']

function runCLI(args, cwd, env) {
  return execa(process.execPath, [cli, ...args], {
    cwd,
    env: { ...env, MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 8 * 60_000,
  })
}

function successful(result, label) {
  assert.ok(!result.failed, `${label} failed (exit ${result.exitCode ?? 'unknown'}).`)
}

async function checkProject(project, env, label) {
  const result = await runCLI(['check', '--steps', steps.join(','), '--json'], project, env)
  successful(result, label)
  let report
  try {
    report = JSON.parse(result.stdout)
  } catch (error) {
    // The top-level handler reports this fixed message without the cause.
    throw new Error(`${label} did not return a JSON check report.`, { cause: error })
  }
  for (const kind of steps) {
    const checks = report.results?.filter((step) => step.kind === kind)
    assert.ok(
      checks?.length && checks.every((step) => step.status === 'passed'),
      `${label} ${kind} failed.`,
    )
  }
}

async function withPostgres(base, verify) {
  let address
  try {
    address = new URL(base)
  } catch (error) {
    // The top-level handler reports this fixed message without the URL parser cause.
    throw new Error('Set MOLECULE_TEST_POSTGRESQL_URL to a PostgreSQL role with CREATEDB.', {
      cause: error,
    })
  }
  assert.ok(['postgres:', 'postgresql:'].includes(address.protocol), 'Use a PostgreSQL test URL.')
  address.pathname = '/postgres'
  address.searchParams.delete('database')
  address.searchParams.delete('dbname')
  const pool = createPool({
    connectionString: address.href,
    connectionTimeoutMillis: 10_000,
    max: 1,
  })
  const name = `go-storage-search-${randomUUID()}`
  const query = async (statement, label) => {
    try {
      await pool.query(statement)
    } catch (error) {
      // The top-level handler reports this fixed message without connection details.
      throw new Error(`${label} the isolated PostgreSQL database failed.`, { cause: error })
    }
  }
  try {
    await query(`CREATE DATABASE "${name}"`, 'Creating')
    try {
      address.pathname = `/${name}`
      await verify(address.href)
    } finally {
      await query(`DROP DATABASE "${name}" WITH (FORCE)`, 'Dropping')
    }
  } finally {
    await pool.end()
  }
}

async function withSearchStub(credentialHeader, formattedKey, verify) {
  const key = randomBytes(24).toString('hex')
  let healthy = 0
  let unexpected = 0
  const server = createServer((request, response) => {
    const valid =
      request.method === 'GET' &&
      request.url === '/health' &&
      request.headers[credentialHeader] === formattedKey(key)
    if (valid) healthy++
    else unexpected++
    response.writeHead(valid ? 200 : 400, { 'content-type': 'application/json' })
    response.end('{"status":"available","ok":true}')
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve)
  })
  try {
    const { port } = server.address()
    await verify(port, key)
    assert.ok(
      healthy > 0 && unexpected === 0,
      'The scaffold uses the selected search health endpoint and credentials.',
    )
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
}

function swap(project, env, next, previous) {
  return runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env)
}

async function rejectSwap(project, env, next, previous, expected) {
  const files = ['molecule.go.json', 'molecule_generated.go', 'go.mod', 'go.sum']
  const snapshot = await Promise.all(files.map((path) => readFile(join(project, path))))
  const result = await swap(project, env, next, previous)
  const diagnostic = `${result.stdout}\n${result.stderr}`
  assert.ok(
    result.failed && expected.test(diagnostic),
    'The incompatible provider swap was rejected.',
  )
  for (const [index, path] of files.entries()) {
    assert.ok(
      snapshot[index].equals(await readFile(join(project, path))),
      `Rejected swap changed ${path}.`,
    )
  }
}

async function verifyStorageSearch() {
  const testPostgres = process.env.MOLECULE_TEST_POSTGRESQL_URL
  assert.ok(testPostgres, 'Set MOLECULE_TEST_POSTGRESQL_URL to a PostgreSQL role with CREATEDB.')
  const root = await mkdtemp(join(tmpdir(), 'go-storage-search-'))
  const project = join(root, 'go-api')
  const env = {
    DATABASE_PATH: join(project, 'go-storage-search.sqlite'),
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    FILE_UPLOAD_PATH: join(project, 'go-uploads'),
    SEARCH_INDEX_PREFIX: `go-${randomUUID()}-`,
    GO_STORAGE_SEARCH_MODE: 'sql',
  }

  try {
    const create = await runCLI(
      [
        'create',
        project,
        '--type',
        'api',
        '--backend',
        'go',
        '--packages',
        [sqlite, filesystem, searchSqlite].join(','),
        '--no-interactive',
        '--no-verify',
      ],
      root,
      env,
    )
    successful(create, 'Creating the uploads and search scaffold')
    const probe = await readFile(new URL('./verify-go-storage-search.go.tpl', import.meta.url))
    await writeFile(join(project, 'storage_search_test.go'), probe, { flag: 'wx' })
    const inject = await runCLI(
      ['add', filesystem, searchSqlite, '--inject', '--no-install'],
      project,
      env,
    )
    successful(inject, 'Reinjecting filesystem uploads and SQLite search')
    await checkProject(project, env, 'SQLite search and filesystem uploads')
    await rejectSwap(project, env, postgres, sqlite, /search[\s\S]*requires[\s\S]*sqlite/i)
    await rejectSwap(
      project,
      env,
      searchPostgres,
      searchSqlite,
      /search[\s\S]*requires[\s\S]*postgres/i,
    )
    console.log('Go SQLite uploads and search passed. Incompatible swaps preserved the scaffold.')

    await withSearchStub(
      'authorization',
      (key) => `Bearer ${key}`,
      async (port, key) => {
        const settings = {
          ...env,
          MEILISEARCH_URL: `http://127.0.0.1:${port}`,
          MEILISEARCH_API_KEY: key,
          GO_STORAGE_SEARCH_MODE: 'meili',
        }
        successful(
          await swap(project, settings, searchMeili, searchSqlite),
          'Swapping SQLite search to Meilisearch',
        )
        await checkProject(project, settings, 'Meilisearch scaffold')
      },
    )

    await withPostgres(testPostgres, async (databaseURL) => {
      const settings = {
        ...env,
        DATABASE_URL: databaseURL,
        MOLECULE_TEST_POSTGRESQL_URL: databaseURL,
      }
      successful(
        await swap(project, settings, postgres, sqlite),
        'Swapping the scaffold database to PostgreSQL',
      )
      await withSearchStub(
        'x-typesense-api-key',
        (key) => key,
        async (port, key) => {
          const remote = {
            ...settings,
            TYPESENSE_HOST: '127.0.0.1',
            TYPESENSE_PORT: String(port),
            TYPESENSE_PROTOCOL: 'http',
            TYPESENSE_API_KEY: key,
            GO_STORAGE_SEARCH_MODE: 'typesense',
          }
          successful(
            await swap(project, remote, searchTypesense, searchMeili),
            'Swapping Meilisearch to Typesense',
          )
          await checkProject(project, remote, 'Typesense scaffold')
        },
      )
      await rejectSwap(
        project,
        settings,
        searchSqlite,
        searchTypesense,
        /search[\s\S]*requires[\s\S]*sqlite/i,
      )
      successful(
        await swap(project, settings, searchPostgres, searchTypesense),
        'Swapping Typesense to PostgreSQL search',
      )
      await checkProject(project, settings, 'PostgreSQL search and filesystem uploads')
      await rejectSwap(project, settings, sqlite, postgres, /search[\s\S]*requires[\s\S]*postgres/i)
    })
    console.log(
      'Go PostgreSQL uploads and search, Meilisearch, and Typesense scaffold checks passed.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyStorageSearch()
} catch (error) {
  console.error(`Go uploads and search verification failed. ${error.message}`)
  process.exitCode = 1
}
