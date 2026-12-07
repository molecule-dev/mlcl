/** Check default Grade access with sessions from the published client. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyGradeAccess(request, responseJSON, ownerAuth, ownerID, otherID) {
  const endpoint = '/grades'
  const gradeID = randomUUID()
  const enrollmentID = randomUUID()
  const gradePath = `${endpoint}/${gradeID}`
  const input = {
    enrollmentId: enrollmentID,
    assignmentId: randomUUID(),
    userId: ownerID,
    courseId: randomUUID(),
    scorePoints: 90,
    maxPoints: 100,
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} grade probe.`)
    return response
  }

  await check(endpoint, 401, {})
  await check(gradePath, 401, {})
  await check(endpoint, 401, {}, 'POST', input)
  for (const [method, path, body] of [
    ['POST', endpoint, input],
    ['PATCH', gradePath, { scorePoints: 100 }],
    ['DELETE', gradePath, undefined],
  ]) {
    const denied = await responseJSON(
      await check(path, 403, ownerAuth, method, body),
      'Grade management denial',
    )
    assert.ok(denied.errorKey === 'grade.error.forbidden', 'A normal account cannot manage grades.')
  }

  const listing = await responseJSON(
    await check(`${endpoint}?userId=${encodeURIComponent(otherID)}`, 200),
    'Owner grade listing',
  )
  assert.ok(
    Array.isArray(listing.data) && listing.data.length === 0,
    'A new account has an empty list of its own grades.',
  )
  await check(gradePath, 404)
  await check(`/enrollments/${enrollmentID}/grade-average`, 401, {})
  await check(`/enrollments/${enrollmentID}/grade-average`, 404)
  for (const path of ['gpa', 'transcript']) {
    await check(`/users/${encodeURIComponent(ownerID)}/${path}`, 401, {})
    await check(`/users/${encodeURIComponent(ownerID)}/${path}`, 404)
    await check(`/users/${encodeURIComponent(otherID)}/${path}`, 403)
  }
}
