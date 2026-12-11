/** HTTP contract for Go reviews on a private Project parent. */
import assert from 'node:assert/strict'

export async function verifyReviewAccess(request, responseJSON, ownerAuth, otherAuth, label) {
  const name = `go-review-${label}`
  const input = {
    rating: 4,
    title: name,
    body: `${name}-body`,
    userId: 'go-forged-reviewer',
    helpful: 99,
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} review probe.`)
    return response
  }
  const read = async (path, description) => {
    const response = await check(path, 200)
    assert.ok(
      response.headers.get('cache-control') === 'no-store',
      'Review reads use private cache policy.',
    )
    return responseJSON(response, description)
  }
  const denied = async (path, headers, method, body) => {
    const response = await check(path, 404, headers, method, body)
    assert.ok(
      (await responseJSON(response, 'Unavailable review')).errorKey === 'resource.error.notFound',
      'Denied access looks like a missing resource.',
    )
  }

  const unknown = `/go-unregistered/${encodeURIComponent(name)}/reviews`
  await denied(unknown, {})
  await denied(unknown, ownerAuth)
  await denied(`${unknown}/rating`, ownerAuth)
  await denied(unknown, ownerAuth, 'POST', input)

  const project = await responseJSON(
    await check('/projects', 201, ownerAuth, 'POST', { name, projectType: 'api' }),
    'Create review parent',
  )
  assert.ok(project.id && project.userId, 'Project creation returns the owned parent.')
  const projectID = encodeURIComponent(project.id)
  const reviews = `/project/${projectID}/reviews`
  const rating = `${reviews}/rating`
  await check(reviews, 401, {}, 'POST', input)
  await denied(reviews, {})
  await denied(reviews, otherAuth)
  await denied(rating, otherAuth)
  await denied(reviews, otherAuth, 'POST', input)

  const created = await responseJSON(
    await check(reviews, 201, ownerAuth, 'POST', input),
    'Create review',
  )
  assert.ok(
    created.id &&
      created.userId === project.userId &&
      created.resourceType === 'project' &&
      created.resourceId === project.id &&
      created.rating === 4 &&
      created.helpful === 0,
    'Review creation derives reviewer, parent and helpful count from the server.',
  )
  const review = `/reviews/${encodeURIComponent(created.id)}`
  const helpful = `${review}/helpful`
  await denied(review, {})
  await denied(review, otherAuth)
  await denied(review, otherAuth, 'PUT', { rating: 1 })
  await denied(review, otherAuth, 'DELETE')
  await denied(helpful, otherAuth, 'POST')
  await check(helpful, 401, {}, 'POST')

  const page = await read(
    `${reviews}?sortBy=rating&sortDirection=asc&limit=1`,
    'Private review list',
  )
  assert.ok(
    page.total === 1 && page.limit === 1 && page.offset === 0 && page.data?.[0]?.id === created.id,
    'The owner can list the private review with pagination.',
  )
  const summary = await read(rating, 'Private review rating')
  assert.ok(
    summary.count === 1 && summary.average === 4 && summary.distribution?.[4] === 1,
    'Rating aggregation includes the authorized review.',
  )

  await check(helpful, 204, ownerAuth, 'POST')
  await check(helpful, 204, ownerAuth, 'POST')
  const voted = await read(review, 'Read voted review')
  assert.ok(
    voted.id === created.id && voted.helpful === 1,
    'Repeating a helpful vote counts only once.',
  )
  const changed = await responseJSON(
    await check(review, 200, ownerAuth, 'PUT', { rating: 5, title: `${name}-edited`, helpful: 99 }),
    'Partially update review',
  )
  assert.ok(
    changed.id === created.id &&
      changed.rating === 5 &&
      changed.title === `${name}-edited` &&
      changed.body === input.body &&
      changed.userId === project.userId &&
      changed.helpful === 1,
    'A partial update retains the review body, owner and server-managed helpful count.',
  )
  await check(review, 204, ownerAuth, 'DELETE')
  await denied(review, ownerAuth)
  const empty = await read(rating, 'Rating after deletion')
  assert.ok(
    empty.count === 0 && empty.average === 0 && empty.distribution?.[5] === 0,
    'Deleting the review removes it from the rating summary.',
  )
  await check(`/projects/${projectID}`, 204, ownerAuth, 'DELETE')
}
