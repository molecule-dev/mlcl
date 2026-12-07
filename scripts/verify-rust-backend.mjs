/** Exercise a running Rust scaffold with the published, unmodified Molecule auth client. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

import { createJWTAuthClient } from '@molecule/app-auth'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))

if (process.argv[2] === '--scaffold') {
  await verifyScaffolds()
} else {
  await verifyClient(process.argv[2])
}

/** Find an unused loopback port to exercise the generated entry point. */
async function port() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

/** Exercise the CLI and the readiness route for both generated project shapes. */
async function verifyScaffolds() {
  const root = await mkdtemp(join(tmpdir(), 'rust-'))
  const sqlite = '@molecule/api-database-sqlite'
  const postgres = '@molecule/api-database-postgresql'
  const cors = '@molecule/api-middleware-cors-express'
  const connection = process.env.MOLECULE_TEST_POSTGRESQL_URL
  if (connection) {
    const db = new URL(connection)
    assert.ok(db.pathname.startsWith('/rust-'), 'Use a disposable rust-* PostgreSQL database.')
  }
  async function run(args, cwd = root, env = {}) {
    const result = await execa(process.execPath, [cli, ...args], { cwd, env, reject: false })
    if (result.failed) throw new Error(`Rust scaffold verification failed during mlcl ${args[0]}.`)
    return result.stdout
  }
  async function verify(project, credential) {
    const listen = `127.0.0.1:${await port()}`
    const env = { DATABASE_URL: credential, MOLECULE_LISTEN_ADDR: listen }
    await run(['check', '--steps', 'typecheck,lint,build,unit', '--json'], project, env)
    const ready = `http://${listen}/health/ready`
    await run(
      ['check', '--steps', 'serve', '--ready', ready, '--run', `curl -fsS '${ready}'`],
      project,
      env,
    )
  }
  try {
    for (const shape of ['api', 'full-stack']) {
      const project = join(root, `rust-${shape}`)
      await run(['create', project, '--language', 'rust', '--type', shape, '--no-verify', '--json'])
      const api = shape === 'api' ? project : join(project, 'api')
      await run(['add', cors, '--inject'], project)
      const state = JSON.parse(await readFile(join(api, 'molecule.rust.json'), 'utf8'))
      assert.deepEqual(state.injected, [sqlite, cors])
      await verify(project, `sqlite://rust-${shape}.sqlite3`)
      console.log(`${shape}: SQLite scaffold commands and readiness passed.`)
      if (connection) {
        await run(['swap', postgres, '--replace', sqlite], project)
        const state = JSON.parse(await readFile(join(api, 'molecule.rust.json'), 'utf8'))
        assert.equal(state.database, postgres)
        await verify(project, connection)
        console.log(`${shape}: PostgreSQL scaffold commands and readiness passed.`)
      }
    }
  } finally {
    await rm(root, { force: true, recursive: true })
  }
}

/** Exercise a running API with the version of the published client pinned by mlcl. */
async function verifyClient(endpoint) {
  if (!endpoint) throw new Error('Pass the local scaffold API base URL as the first argument.')
  const url = new URL(endpoint)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Use a loopback API base URL without credentials, a query, or a fragment.')
  }

  const baseURL = url.href.replace(/\/$/, '')
  const client = createJWTAuthClient({
    baseURL,
    loginEndpoint: '/users/log-in',
    registerEndpoint: '/users',
    profileEndpoint: '/users/me',
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  })

  const username = `rust-${randomUUID()}`
  const email = `${username}@example.test`
  const password = randomUUID()
  let phase = 'registration'

  try {
    const { user } = await client.register({ username, email, password })
    assert.equal(user.email, email)
    assert.ok(client.isAuthenticated())
    phase = 'profile update'
    assert.equal((await client.updateProfile({ name: username })).name, username)
    phase = 'logout'
    await client.logout()
    assert.equal(client.isAuthenticated(), false)

    phase = 'login'
    assert.equal((await client.login({ email, password })).user.id, user.id)
    phase = 'current device'
    const token = client.getAccessToken()
    assert.ok(typeof token === 'string' && token.length > 0)
    const headers = { authorization: `Bearer ${token}` }
    const devices = await fetch(`${baseURL}/devices`, { headers })
    assert.equal(devices.status, 200)
    assert.ok((await devices.json()).some((device) => device.isCurrent === true))

    phase = 'refresh'
    assert.equal((await client.refresh()).user.id, user.id)
    const refreshed = client.getAccessToken()
    assert.ok(typeof refreshed === 'string' && refreshed.length > 0)
    const refreshedHeaders = { authorization: `Bearer ${refreshed}` }
    const profile = await fetch(`${baseURL}/users/me`, { headers: refreshedHeaders })
    assert.equal(profile.status, 200)
    phase = 'session revocation'
    await client.logout()
    const revoked = await fetch(`${baseURL}/users/me`, { headers: refreshedHeaders })
    assert.equal(revoked.status, 401)
    console.log('Passed the Molecule auth client contract against the local API.')
  } catch (error) {
    // Client errors can include request or response data carrying a session credential.
    const failure = error instanceof assert.AssertionError ? 'assertion failed' : 'request failed'
    console.error(`Rust scaffold client verification failed during ${phase} (${failure}).`)
    process.exitCode = 1
  } finally {
    client.destroy()
  }
}
