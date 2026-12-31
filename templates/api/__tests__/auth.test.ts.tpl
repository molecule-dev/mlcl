import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'
import type { ApiErrorResponse, AuthResponse } from '../types/contracts.js'

describe('authentication HTTP contract', () => {
  let api: TestApiHandle

  beforeEach(async () => {
    api = await startTestApi()
  })

  afterEach(async () => {
    await api.cleanup()
  })

  it('rejects unauthenticated session reads and signs up a new account', async () => {
    const anon = api.createClient()
    const unauth = await anon.get<ApiErrorResponse>('/api/users/me')
    expect(unauth.status).toBe(401)

    const owner = api.createClient()
    const email = 'starter-auth@example.test'
    const password = 'StarterPassword123!'
    const { response, user, accessToken } = await api.signupUser(
      { email, password, name: 'Starter User' },
      owner,
    )
    expect(response.status).toBe(201)
    expect(user?.id).toBeTruthy()
    expect(accessToken).toBeTruthy()

    const me = await owner.get<AuthResponse>('/api/users/me')
    expect(me.status).toBe(200)
    const profile = me.body?.user ?? me.body?.props
    expect(profile?.email).toBe(email)
  })

  it('authenticates valid logins, rejects bad passwords, and revokes tokens server-side on logout', async () => {
    const email = 'revoke-check@example.test'
    const password = 'StarterPassword123!'
    const signup = await api.signupUser(
      { email, password, name: 'Revoke Check' },
      api.createClient(),
    )
    expect(signup.response.status).toBe(201)

    const badLogin = await api.createClient().post<ApiErrorResponse>('/api/users/log-in', {
      email,
      password: 'WrongPassword999!',
    })
    expect(badLogin.status).toBe(403)

    const loginClient = api.createClient()
    const goodLogin = await loginClient.post<AuthResponse>('/api/users/log-in', {
      email,
      password,
    })
    expect(goodLogin.status).toBe(200)
    const token = goodLogin.body?.accessToken ?? signup.accessToken
    expect(token).toBeTruthy()

    // Prove real server-side revocation: 200 before logout -> 200 logout -> 401 on replayed token.
    const revocation = await api.assertLogoutRevokes(token)
    expect(revocation.before.status).toBe(200)
    expect(revocation.logout.status).toBe(200)
    expect(revocation.after.status).toBe(401)
  })
})
