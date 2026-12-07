/** Verify owner-gated AI conversation history and the default SSE response. */
import assert from 'node:assert/strict'

export async function verifyAIConversationAccess(request, responseJSON, owner, outsider, label) {
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(
      response.status,
      status,
      `Unexpected status for a ${method} AI conversation probe.`,
    )
    return response
  }
  const project = await responseJSON(
    await check('/projects', 201, owner, 'POST', { name: `${label}-chat`, projectType: 'api' }),
    'AI conversation project',
  )
  assert.ok(project.id)
  const path = `/projects/${project.id}/chat`
  const message = `${label}-prompt`
  for (const method of ['GET', 'POST', 'DELETE']) {
    const body = method === 'POST' ? { message } : undefined
    await check(path, 401, {}, method, body)
    await check(path, 403, outsider, method, body)
  }

  assert.deepEqual(await responseJSON(await check(path, 200), 'Initial conversation'), {
    messages: [],
  })
  const invalid = await responseJSON(
    await check(path, 400, owner, 'POST', {}),
    'Missing conversation message',
  )
  assert.equal(invalid.errorKey, 'conversation.error.messageRequired')
  const stream = await check(path, 200, owner, 'POST', { message })
  assert.match(stream.headers.get('content-type') ?? '', /^text\/event-stream\b/)
  const events = (await stream.text()).split('\n').filter((line) => line.startsWith('data: '))
  let frames
  try {
    frames = events.map((line) => JSON.parse(line.slice(6)))
  } catch (error) {
    throw new Error('The Go conversation did not stream valid SSE JSON.', { cause: error })
  }
  assert.deepEqual(
    frames.map(({ type }) => type),
    ['conversation', 'error', 'done'],
  )
  assert.ok(frames[0].id && frames[1].message)
  assert.equal(frames[1].errorKey, 'conversation.error.aiNotConfigured')
  const history = await responseJSON(await check(path, 200), 'Conversation history')
  assert.deepEqual(
    history.messages.map(({ role, content }) => ({ role, content })),
    [{ role: 'user', content: message }],
  )
  await check(path, 204, owner, 'DELETE')
  assert.deepEqual(await responseJSON(await check(path, 200), 'Cleared conversation'), {
    messages: [],
  })
  await check(`/projects/${project.id}`, 204, owner, 'DELETE')
}
