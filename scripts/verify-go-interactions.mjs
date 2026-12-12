/** Browser contract for Comment and Reaction without custom parent policies. */
import assert from 'node:assert/strict'

export async function verifyInteractionAccess(request, responseJSON, auth, otherAuth, label) {
  const name = `go-interactions-${label}`
  const unknown = `/go-unregistered/${encodeURIComponent(name)}`
  const reaction = { type: 'like', userId: 'go-forged-actor' }
  const comment = { body: ` ${name} `, authorName: 'go-forged-author' }
  const check = async (path, status, headers = auth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} interaction probe.`)
    return response
  }
  const read = async (path, headers) => {
    const response = await check(path, 200, headers)
    assert.ok(
      response.headers.get('cache-control') === 'no-store',
      'Interaction reads are private.',
    )
    return responseJSON(response, 'Interaction read')
  }
  const create = async (path, body) =>
    responseJSON(await check(path, 201, auth, 'POST', body), 'Interaction creation')
  const denied = async (path, headers, method, body) => {
    const response = await check(path, 404, headers, method, body)
    const result = await responseJSON(response, 'Unavailable interaction')
    assert.ok(
      result.errorKey === 'resource.error.notFound',
      'Denied access looks like a missing resource.',
    )
  }

  for (const suffix of ['/comments', '/comments/count', '/reactions']) {
    await denied(unknown + suffix, {})
    await denied(unknown + suffix, auth)
  }
  for (const [suffix, method, body] of [
    ['/comments', 'POST', comment],
    ['/reactions', 'POST', reaction],
    ['/reactions?type=like', 'DELETE'],
  ]) {
    await check(unknown + suffix, 401, {}, method, body)
    await denied(unknown + suffix, auth, method, body)
  }

  const project = await create('/projects', { name, projectType: 'api' })
  assert.ok(project.id && project.userId, 'Project creation returns the owned parent.')
  const id = encodeURIComponent(project.id)
  const parent = `/project/${id}`
  const comments = `${parent}/comments`
  const reactions = `${parent}/reactions`
  for (const path of [comments, `${comments}/count`, reactions]) {
    await denied(path, {})
    await denied(path, otherAuth)
  }
  await denied(`/projects/${id}/comments`, auth)
  await denied(`/projects/${id}/reactions`, auth)
  await denied(comments, otherAuth, 'POST', comment)
  await denied(reactions, otherAuth, 'POST', reaction)
  await denied(`${reactions}?type=like`, otherAuth, 'DELETE')

  const like = await create(reactions, reaction)
  assert.ok(
    like.id && like.userId === project.userId && like.resourceId === project.id,
    'The reaction uses the authenticated owner and registered parent.',
  )
  assert.ok(
    (await create(reactions, reaction)).id === like.id,
    'Repeating a reaction keeps one row.',
  )
  const summary = await read(reactions)
  assert.ok(
    summary.total === 1 && summary.counts?.like === 1 && summary.userReactions?.[0] === 'like',
    'Only the project owner sees the reaction summary.',
  )

  const root = await create(comments, comment)
  assert.ok(
    root.id &&
      root.body === name &&
      root.userId === project.userId &&
      root.author?.id === project.userId &&
      root.authorName === null &&
      Number.isSafeInteger(root.number) &&
      root.number > 0,
    'The comment uses the session author and receives a durable number.',
  )
  const path = `/comments/${encodeURIComponent(root.id)}`
  await denied(path, {})
  await denied(path, otherAuth)
  await denied(`${path}/replies`, otherAuth)
  await denied(path, otherAuth, 'PUT', { body: 'go-cross-account-edit' })
  await denied(path, otherAuth, 'DELETE')
  const reply = await create(comments, { body: `${name}-reply`, parentId: root.id })
  const page = await read(comments)
  const replies = await read(`${path}/replies`)
  assert.ok(
    page.total === 1 &&
      page.data?.[0]?.number === root.number &&
      replies.total === 1 &&
      replies.data?.[0]?.id === reply.id &&
      reply.number > root.number,
    'Top-level comments and numbered replies appear in separate pages.',
  )
  assert.ok((await read(`${comments}/count`)).count === 2, 'The comment count includes replies.')

  await check(path, 401, {}, 'PUT', { body: `${name}-edit` })
  await check(path, 401, {}, 'DELETE')
  await check(path, 200, auth, 'PUT', { body: `${name}-edit` })
  assert.ok((await read(path)).body === `${name}-edit`, 'The owner can edit the comment.')
  await check(path, 204, auth, 'DELETE')
  await denied(`/comments/${encodeURIComponent(reply.id)}`, auth)
  await check(`${reactions}?type=like`, 204, auth, 'DELETE')
  assert.ok((await read(reactions)).total === 0, 'The owner can remove the reaction.')
  await check(`/projects/${id}`, 204, auth, 'DELETE')
}
