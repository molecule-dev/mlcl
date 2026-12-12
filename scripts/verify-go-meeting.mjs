/** HTTP contract for Go meetings and owner-scoped action items. */
import assert from 'node:assert/strict'

export async function verifyMeetingAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const root = '/meetings'
  const title = `go-meeting-${label}`
  const input = {
    title,
    description: `${title}-notes`,
    scheduled_at: '2030-01-02T10:00:00+02:00',
    owner_id: 'go-forged-owner',
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} meeting probe.`)
    return response
  }
  const read = async (path, auth, description) => {
    const response = await check(path, 200, auth)
    assert.ok(
      response.headers.get('cache-control') === 'no-store',
      'Meeting data stays out of shared caches.',
    )
    return responseJSON(response, description)
  }

  await check(root, 401, {})
  await check(root, 401, {}, 'POST', input)
  const created = await responseJSON(
    await check(root, 201, ownerAuth, 'POST', input),
    'Create meeting',
  )
  assert.ok(
    created.id &&
      created.owner_id === ownerID &&
      created.title === title &&
      created.status === 'scheduled' &&
      created.scheduled_at === '2030-01-02T08:00:00.000Z' &&
      created.duration_seconds === 0,
    'Meeting creation uses the session owner and normalizes the scheduled time.',
  )
  const path = `${root}/${encodeURIComponent(created.id)}`
  const listed = await read(
    `${root}?status=scheduled&page=1&limit=1`,
    ownerAuth,
    'Owner meeting list',
  )
  assert.ok(
    listed.total === 1 && listed.data?.[0]?.id === created.id,
    'The owner can list the scheduled meeting.',
  )
  const foreign = await read(root, otherAuth, 'Other account meeting list')
  assert.ok(
    foreign.total === 0 && foreign.data?.length === 0,
    'Another account has an isolated meeting list.',
  )
  await check(path, 401, {})
  await check(path, 404, otherAuth)
  await check(path, 404, otherAuth, 'PUT', { title: 'go-forged-title' })
  await check(path, 404, otherAuth, 'DELETE')

  const updated = await responseJSON(
    await check(path, 200, ownerAuth, 'PUT', {
      status: 'completed',
      started_at: '2030-01-02T08:03:00Z',
      ended_at: '2030-01-02T08:04:30Z',
      description: null,
      duration_seconds: 999,
      owner_id: 'go-forged-owner',
    }),
    'Update meeting',
  )
  assert.ok(
    updated.id === created.id &&
      updated.owner_id === ownerID &&
      updated.title === title &&
      updated.status === 'completed' &&
      updated.duration_seconds === 90 &&
      updated.description === null,
    'A partial update preserves ownership and derives duration on the server.',
  )
  const detail = await read(path, ownerAuth, 'Updated meeting detail')
  assert.ok(
    detail.status === 'completed' && detail.duration_seconds === 90,
    'The meeting update is persisted.',
  )

  const actions = `${path}/action-items`
  const actionInput = {
    description: `${title}-follow-up`,
    due_date: '2030-01-03',
    meeting_id: 'go-forged-meeting',
  }
  await check(actions, 404, otherAuth)
  await check(actions, 404, otherAuth, 'POST', actionInput)
  const item = await responseJSON(
    await check(actions, 201, ownerAuth, 'POST', actionInput),
    'Create meeting action item',
  )
  assert.ok(
    item.id &&
      item.meeting_id === created.id &&
      item.due_date === actionInput.due_date &&
      item.is_completed === false,
    'Action items use the parent meeting and default to incomplete.',
  )
  const action = `${actions}/${encodeURIComponent(item.id)}`
  await check(action, 404, otherAuth, 'PUT', { is_completed: true })
  await check(action, 404, otherAuth, 'DELETE')
  const completed = await responseJSON(
    await check(action, 200, ownerAuth, 'PUT', { is_completed: true, due_date: null }),
    'Complete meeting action item',
  )
  assert.ok(
    completed.id === item.id &&
      completed.description === actionInput.description &&
      completed.is_completed === true &&
      completed.due_date === null,
    'The owner can complete the action item and clear its due date.',
  )
  const items = await read(actions, ownerAuth, 'Owner meeting action items')
  assert.ok(
    Array.isArray(items) && items.some(({ id, is_completed: done }) => id === item.id && done),
    'The owner can list the completed action item.',
  )
  await check(action, 204, ownerAuth, 'DELETE')
  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 404, ownerAuth)
  await check(actions, 404, ownerAuth)
}
