/** Exercise a running Rust scaffold with the published, unmodified Molecule auth client. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import { createJWTAuthClient } from '@molecule/app-auth'

const endpoint = process.argv[2]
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
