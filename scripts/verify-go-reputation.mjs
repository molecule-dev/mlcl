/** HTTP contract for public, read-only reputation and badges. */
import assert from 'node:assert/strict'

export async function verifyReputationAccess(request, responseJSON, primaryAuth, userID) {
  const user = `/users/${encodeURIComponent(userID)}`
  const reputation = `${user}/reputation`
  const badges = `${user}/badges`

  for (const [path, body] of [
    [reputation, { kind: 'go-score-probe', delta: 1 }],
    [badges, { kind: 'go-badge-probe' }],
  ]) {
    for (const headers of [{}, primaryAuth]) {
      const response = await request(path, { method: 'POST', headers, body })
      assert.equal(response.status, 405, 'Public reputation routes expose no write handler.')
    }
  }

  const publicScore = await request(reputation)
  assert.equal(publicScore.status, 200, 'Reputation is readable without a session.')
  const score = await responseJSON(publicScore, 'Public reputation')
  assert.ok(
    score?.userId === userID &&
      score.score === 0 &&
      score.level === 0 &&
      score.updatedAt === '1970-01-01T00:00:00.000Z' &&
      Object.keys(score).length === 4,
    'A fresh account has the neutral public reputation snapshot.',
  )

  const publicBadges = await request(badges)
  assert.equal(publicBadges.status, 200, 'Badges are readable without a session.')
  const list = await responseJSON(publicBadges, 'Public badges')
  assert.ok(Array.isArray(list) && list.length === 0, 'A fresh account has no badges.')
}
