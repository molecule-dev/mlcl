import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'
import type { ApiErrorResponse, AuthResponse, PaginatedResponse } from '../types/contracts.js'

interface WorkspaceNoteDto {
  id: string
  title: string
  body: string
  ownerId: string
}

describe('authenticated API HTTP contract', () => {
  let api: TestApiHandle

  beforeEach(async () => {
    api = await startTestApi()
  })

  afterEach(async () => {
    await api.cleanup()
  })

  it('enforces auth boundaries, login, and server-side logout token revocation', async () => {
    const anon = api.createClient()
    const unauthMe = await anon.get<ApiErrorResponse>('/api/users/me')
    expect(unauthMe.status).toBe(401)

    const owner = api.createClient()
    const email = 'owner@example.test'
    const password = 'StrongPassword123!'
    const signup = await api.signupUser({ email, password, name: 'Owner' }, owner)
    expect(signup.response.status).toBe(201)
    expect(signup.accessToken).toBeTruthy()

    const badLogin = await api.createClient().post<ApiErrorResponse>('/api/users/log-in', {
      email,
      password: 'WrongPassword999!',
    })
    expect(badLogin.ok).toBe(false)

    const goodLogin = await api.createClient().post<AuthResponse>('/api/users/log-in', {
      email,
      password,
    })
    expect(goodLogin.status).toBe(200)
    const token = goodLogin.body?.accessToken ?? signup.accessToken
    expect(token).toBeTruthy()

    // Proves 200 before logout -> 2xx POST /api/users/logout -> 401 when replaying
    // the revoked Bearer token with cookies disabled (real server-side revocation).
    const revocation = await api.assertLogoutRevokes(token)
    expect(revocation.before.status).toBe(200)
    expect(revocation.logout.ok).toBe(true)
    expect(revocation.after.status).toBe(401)
  })

  it('validates payloads (400), enforces cross-user ownership (403), and persists across restart', async () => {
    const owner = api.createClient()
    const otherUser = api.createClient()
    const ownerAuth = await api.signupUser(
      { email: 'alice@example.test', password: 'StrongPassword123!', name: 'Alice' },
      owner,
    )
    const otherAuth = await api.signupUser(
      { email: 'bob@example.test', password: 'StrongPassword123!', name: 'Bob' },
      otherUser,
    )
    expect(ownerAuth.response.status).toBe(201)
    expect(otherAuth.response.status).toBe(201)

    const invalid = await owner.post<ApiErrorResponse>('/api/notes', { title: '', body: '' })
    expect(invalid.status).toBe(400)

    const created = await owner.post<WorkspaceNoteDto>('/api/notes', {
      title: 'Deployment Checklist',
      body: 'Verify migrations before rollout.',
    })
    expect(created.status).toBe(201)
    const noteId = created.body?.id
    expect(noteId).toBeTruthy()

    const forbiddenPatch = await otherUser.patch<ApiErrorResponse>(`/api/notes/${noteId}`, {
      title: 'Tampered',
    })
    expect(forbiddenPatch.status).toBe(403)

    const forbiddenDelete = await otherUser.delete<ApiErrorResponse>(`/api/notes/${noteId}`)
    expect(forbiddenDelete.status).toBe(403)

    const updated = await owner.patch<WorkspaceNoteDto>(`/api/notes/${noteId}`, {
      title: 'Updated Checklist',
    })
    expect(updated.status).toBe(200)

    // Reboot server + SQLite pool against the same temp DB file and re-acquire clients.
    await api.restart()
    const reopened = api.createClient()
    const relogin = await reopened.post<AuthResponse>('/api/users/log-in', {
      email: 'alice@example.test',
      password: 'StrongPassword123!',
    })
    expect(relogin.status).toBe(200)

    const listed = await reopened.get<PaginatedResponse<WorkspaceNoteDto>>('/api/notes')
    expect(listed.status).toBe(200)
    expect(
      listed.body?.data.some(
        (note: WorkspaceNoteDto) => note.id === noteId && note.title === 'Updated Checklist',
      ),
    ).toBe(true)

    const deleted = await reopened.delete(`/api/notes/${noteId}`)
    expect(deleted.ok).toBe(true)
  })
})
