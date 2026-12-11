#!/usr/bin/env node
/** Verify signed Go MySQL scaffolds against private, disposable loopback databases. */
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { execa } from 'execa'

import { createJWTAuthClient } from '@molecule/app-auth'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const mysql = '@molecule/api-database-mysql'
const sqlite = '@molecule/api-database-sqlite'
const checkSteps = ['typecheck', 'lint', 'build', 'unit']
const owned = ['main.go', 'main_test.go', '.env', '.env.example']

class VerificationError extends Error {}

function verify(condition, message) {
  if (!condition) throw new VerificationError(message)
}

async function withDatabases(run) {
  let url
  try {
    url = new URL(process.env.MOLECULE_TEST_MYSQL_URL)
  } catch (_error) {
    // Report the invalid configuration without printing the connection string.
    throw new VerificationError('Set MOLECULE_TEST_MYSQL_URL to a local MySQL test service.')
  }
  verify(
    url.protocol === 'mysql:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      !url.search &&
      !url.hash,
    'The Go MySQL verifier requires a loopback service.',
  )
  const fixture = process.env.MOLECULE_TEST_MYSQL_NODE_DIR ?? ''
  verify(isAbsolute(fixture), 'Set MOLECULE_TEST_MYSQL_NODE_DIR to the pinned mysql2 fixture.')
  const { default: driver } = await import(
    pathToFileURL(join(fixture, 'node_modules', 'mysql2', 'promise.js'))
  )
  url.pathname = '/'
  const pool = driver.createPool(url.href)
  const databases = []
  try {
    const addresses = []
    for (const role of ['app', 'tests', 'react', 'react-tests']) {
      const name = `go-mysql-${role}-${randomUUID()}`
      await pool.query('CREATE DATABASE ??', [name])
      databases.push(name)
      const isolated = new URL(url.href)
      isolated.pathname = `/${name}`
      addresses.push(isolated.href)
    }
    await run(addresses)
  } finally {
    const cleanup = await Promise.allSettled(
      databases.map((name) => pool.query('DROP DATABASE ??', [name])),
    )
    await pool.end()
    verify(
      cleanup.every(({ status }) => status === 'fulfilled'),
      'MySQL fixture cleanup failed.',
    )
  }
}

const exec = (file, args, cwd, env) =>
  execa(file, args, {
    cwd,
    env: { ...env, GOWORK: 'off', MOLECULE_TELEMETRY: '0' },
    reject: false,
    timeout: 180_000,
  })

const command = (args, cwd, env) => exec(process.execPath, [cli, ...args], cwd, env)

function passed(result, label) {
  verify(!result.failed, `${label} failed (${result.timedOut ? 'timeout' : result.exitCode}).`)
  return result.stdout
}

async function check(project, env, registry, fixture) {
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  for (const list of [state.requested, state.injected]) {
    verify(list.includes(mysql) && !list.includes(sqlite), 'The Go app must select only MySQL.')
  }
  const manifest = JSON.parse(
    passed(await exec('go', ['mod', 'edit', '-json'], project, env), 'Inspect the Go module'),
  )
  verify(
    !manifest.Replace?.length &&
      manifest.Require?.some(
        ({ Path: path, Version: version }) =>
          path === registry.module && version === registry.version,
      ),
    'The Go MySQL scaffold must use the signed runtime.',
  )
  const result = await command(['check', '--steps', checkSteps.join(','), '--json'], project, env)
  const report = JSON.parse(passed(result, `Check the generated ${fixture} Go MySQL application`))
  for (const kind of checkSteps) {
    const checks = report.results?.filter((row) => row.kind === kind)
    verify(
      checks?.length && checks.every(({ status }) => status === 'passed'),
      `The generated ${fixture} Go MySQL application's ${kind} checks did not pass.`,
    )
  }
}

async function useAPI(project, env, action) {
  const reservation = createServer()
  await new Promise((resolve, reject) => {
    reservation.once('error', reject)
    reservation.listen(0, '127.0.0.1', resolve)
  })
  const address = reservation.address()
  verify(address && typeof address !== 'string', 'Could not reserve the Go MySQL API port.')
  await new Promise((resolve, reject) =>
    reservation.close((error) => (error ? reject(error) : resolve())),
  )
  const control = new AbortController()
  const server = execa('./go-mysql-fixture', [], {
    cwd: project,
    env: { ...env, HOST: '127.0.0.1', PORT: String(address.port) },
    cancelSignal: control.signal,
    reject: false,
  })
  try {
    const origin = `http://127.0.0.1:${address.port}`
    const deadline = Date.now() + 15_000
    let ready = false
    while (!ready && Date.now() < deadline) {
      ready = await fetch(`${origin}/health/ready`, { signal: AbortSignal.timeout(1000) })
        .then((response) => response.ok)
        .catch(() => false)
      if (!ready) await delay(100)
    }
    verify(ready, 'The generated Go API did not become ready against live MySQL.')
    const client = createJWTAuthClient({
      baseURL: `${origin}/api`,
      loginEndpoint: '/users/log-in',
      registerEndpoint: '/users',
      profileEndpoint: ({ id }) => `/users/${encodeURIComponent(id)}`,
      currentUserEndpoint: '/users/me',
      logoutEndpoint: '/users/logout',
      sessionStorage: 'memory',
    })
    await action(client)
  } finally {
    control.abort()
    await server
  }
}

async function verifyMySQL() {
  verify(!process.env.MLCL_GO_RUNTIME_DIR, 'Clear MLCL_GO_RUNTIME_DIR for the signed fixture.')
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const root = await mkdtemp(join(tmpdir(), 'go-mlcl-mysql-'))
  try {
    await withDatabases(async ([database, testDatabase, reactDatabase, reactTestDatabase]) => {
      const env = {
        MYSQL_URL: database,
        MOLECULE_TEST_MYSQL_URL: testDatabase,
        JWT_SECRET: randomBytes(32).toString('hex'),
        SECURE_COOKIES: 'false',
        PARTITIONED_COOKIES: 'false',
      }
      const flags = ['--backend', 'go', '--skip-install', '--no-verify']
      const name = 'go-mysql-api'
      passed(
        await command(['create', name, '--type', 'api', ...flags], root, env),
        'Create SQLite API',
      )
      const project = join(root, name)
      const originals = await Promise.all(owned.map((file) => readFile(join(project, file))))
      const duplicate = await command(['add', mysql, '--inject', '--no-install'], project, env)
      verify(duplicate.failed && !duplicate.timedOut, 'Adding a second Go database must fail.')
      passed(
        await command(['swap', mysql, '--replace', sqlite, '--no-interactive'], project, env),
        'Swap the Go API to MySQL',
      )
      for (const [index, file] of owned.entries()) {
        verify(
          originals[index].equals(await readFile(join(project, file))),
          `The Go database swap changed the application's ${file}.`,
        )
      }
      await check(project, env, goApi, 'standalone')
      passed(
        await exec('go', ['build', '-buildvcs=false', '-o', 'go-mysql-fixture', '.'], project, env),
        'Build the Go MySQL service',
      )
      const username = `go-${randomBytes(8).toString('hex')}`
      const credentials = {
        username,
        email: `${username}@example.test`,
        password: randomBytes(24).toString('hex'),
      }
      const updatedName = 'Go MySQL persisted profile'
      let id
      await useAPI(project, env, async (client) => {
        const registration = await client.register(credentials)
        id = registration.user.id
        const updated = await client.updateProfile({ name: updatedName })
        verify(id && updated.name === updatedName, 'Could not persist the authenticated profile.')
      })
      await useAPI(project, env, async (client) => {
        const loggedIn = await client.login({
          email: credentials.email,
          password: credentials.password,
        })
        verify(
          loggedIn.user.id === id && loggedIn.user.name === updatedName,
          'The MySQL profile did not survive an API restart.',
        )
        await client.logout()
      })
      const react = 'go-mysql-react'
      const reactEnv = {
        ...env,
        MYSQL_URL: reactDatabase,
        MOLECULE_TEST_MYSQL_URL: reactTestDatabase,
      }
      passed(
        await command(
          [
            'create',
            react,
            '--type',
            'full-stack',
            '--framework',
            'react',
            ...flags,
            '--packages',
            mysql,
          ],
          root,
          reactEnv,
        ),
        'Create the React Go MySQL project',
      )
      const api = join(root, react, 'api')
      const example = await readFile(join(api, '.env.example'), 'utf8')
      for (const key of ['MYSQL_URL', 'MOLECULE_TEST_MYSQL_URL']) {
        verify(
          example.split('\n').includes(`${key}=`),
          'The examples must leave MySQL credentials blank.',
        )
      }
      passed(await exec('go', ['mod', 'tidy'], api, reactEnv), 'Resolve the React Go MySQL backend')
      await check(api, reactEnv, goApi, 'React API')
    })
    console.log(
      'Go MySQL passed live standalone and React API scaffolds, provider swap, checks, and published-client persistence.',
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

try {
  await verifyMySQL()
} catch (error) {
  // Child output and MySQL errors can contain connection details.
  console.error(
    error instanceof VerificationError ? error.message : 'The Go MySQL verifier failed.',
  )
  process.exitCode = 1
}
