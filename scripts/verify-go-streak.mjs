/** HTTP contract for server-owned streak state and freeze allowances. */
import assert from 'node:assert/strict'

export async function verifyStreakAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const activity = `go-streak-${label}`
  const path = `/streaks/${encodeURIComponent(activity)}`
  const freeze = `${path}/freeze`
  for (const [method, route] of [
    ['GET', path],
    ['POST', path],
    ['POST', freeze],
  ]) {
    const response = await request(route, { method })
    assert.equal(response.status, 401, 'Streak reads and writes require an authenticated session.')
  }

  const read = async (headers) => {
    const response = await request(path, { headers })
    assert.equal(response.status, 200, 'Read the authenticated account’s streak.')
    return responseJSON(response, 'Streak read')
  }
  const update = async (route, body) => {
    const response = await request(route, { method: 'POST', headers: ownerAuth, body })
    assert.equal(response.status, 200, 'Update the authenticated account’s streak.')
    return responseJSON(response, 'Streak update')
  }
  const neutral = (state) =>
    state.activity_kind === activity &&
    state.current_streak === 0 &&
    state.longest_streak === 0 &&
    state.last_activity_date === null &&
    state.freezes_used === 0
  const owner = await read(ownerAuth)
  const other = await read(otherAuth)
  assert.ok(owner.user_id === ownerID && neutral(owner), 'A new streak starts neutral.')
  assert.ok(
    other.user_id && other.user_id !== ownerID && neutral(other),
    'The other account has its own neutral streak.',
  )

  const forged = {
    user_id: other.user_id,
    activity_kind: 'go-forged-kind',
    when: '2099-12-07T04:30:00Z',
    current_streak: 99,
    longest_streak: 99,
    reset_after_hours: 1,
    freezes_per_period: 99,
  }
  const started = Date.now()
  const recorded = await update(path, forged)
  const state = recorded.state
  const when = Date.parse(state.last_activity_date)
  assert.ok(
    state.user_id === ownerID &&
      state.activity_kind === activity &&
      state.current_streak === 1 &&
      state.longest_streak === 1 &&
      state.freezes_used === 0 &&
      when >= started - 1_000 &&
      when <= Date.now() + 1_000,
    'Recording uses the session, route, server clock, and server counters.',
  )
  const repeated = await update(path, { ...forged, when: '2100-01-08T04:30:00Z' })
  assert.ok(
    repeated.state.current_streak === 1 &&
      repeated.state.longest_streak === 1 &&
      repeated.reset === false,
    'Repeated activity in one server window does not increase the streak.',
  )
  const frozen = await update(freeze, forged)
  assert.ok(
    frozen.freezeConsumed === false &&
      frozen.state.current_streak === 1 &&
      frozen.state.freezes_used === 0,
    'Client input cannot grant a freeze when the server grants none.',
  )
  const saved = await read(ownerAuth)
  assert.ok(
    saved.user_id === ownerID &&
      saved.current_streak === 1 &&
      saved.last_activity_date === repeated.state.last_activity_date,
    'The authenticated account’s recorded state is saved.',
  )
  const unaffected = await read(otherAuth)
  assert.ok(
    unaffected.user_id === other.user_id && neutral(unaffected),
    'Recording never changes the other account’s state.',
  )
}
