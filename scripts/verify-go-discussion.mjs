/** HTTP contracts for private threads, public forums and direct messages. */
import assert from 'node:assert/strict'

import semver from 'semver'

const localizedForumDenialVersion = 'v0.0.0-20261209101524-f44b7fab5c5e'

export async function verifyDiscussionAccess(
  request,
  responseJSON,
  ownerAuth,
  participantAuth,
  outsiderAuth,
  participantID,
  label,
  runtimeVersion,
) {
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} discussion probe.`)
    return response
  }
  const json = async (path, status, headers, method, body) =>
    responseJSON(await check(path, status, headers, method, body), 'Discussion response')
  const rejected = async (path, status, key, headers, method, body) => {
    const result = await json(path, status, headers, method, body)
    assert.ok(result.errorKey === key, 'Discussion denial returns the expected resource key.')
  }
  const profile = await json('/users/me', 200)
  const ownerID = profile.user?.id
  assert.ok(
    ownerID && participantID && ownerID !== participantID,
    'Discussion fixture uses distinct accounts.',
  )

  const unauthorized = 'resource.error.unauthorized'
  const unavailable = 'resource.error.notFound'
  assert.ok(
    semver.valid(runtimeVersion),
    'The discussion fixture requires a valid Go runtime version.',
  )
  const forumUsesLocalizedDenial = semver.gte(runtimeVersion, localizedForumDenialVersion)
  const rejectAnonymousForumWrite = async (path, body) => {
    if (!forumUsesLocalizedDenial) {
      await rejected(path, 401, unauthorized, {}, 'POST', body)
      return
    }
    const result = await json(path, 401, {}, 'POST', body)
    assert.ok(
      Object.keys(result).length === 1 && result.error === 'Unauthorized.',
      'Anonymous forum writes return the canonical localized denial.',
    )
  }
  const threadTitle = `go-thread-${label}`
  await rejected('/threads', 401, unauthorized, {})
  await rejected('/threads', 401, unauthorized, {}, 'POST', { title: threadTitle })
  const thread = await json('/threads', 201, ownerAuth, 'POST', {
    title: threadTitle,
    resourceType: 'go-discussion',
    resourceId: threadTitle,
    creatorId: participantID,
    closed: true,
  })
  assert.ok(
    thread.id &&
      thread.creatorId === ownerID &&
      thread.closed === false &&
      thread.title === threadTitle,
    'Private thread creation uses the session owner and starts open.',
  )
  const threadPath = `/threads/${encodeURIComponent(thread.id)}`
  const threadQuery = `/threads?resourceId=${encodeURIComponent(threadTitle)}`
  const owned = await json(threadQuery, 200)
  const notOwned = await json(threadQuery, 200, participantAuth)
  assert.ok(
    owned.total === 1 &&
      owned.data?.[0]?.id === thread.id &&
      notOwned.total === 0 &&
      notOwned.data?.length === 0,
    'Private thread listing scopes the resource filter to its creator.',
  )
  await rejected(threadPath, 404, unavailable, participantAuth)
  await rejected(`${threadPath}/messages`, 404, unavailable, outsiderAuth)
  const privateMessage = await json(`${threadPath}/messages`, 201, ownerAuth, 'POST', {
    body: `${threadTitle}-message`,
    userId: participantID,
  })
  assert.ok(
    privateMessage.id && privateMessage.threadId === thread.id && privateMessage.userId === ownerID,
    'Private messages use the authenticated creator.',
  )
  assert.ok(
    (await json('/threads/unread', 200)).count === 1,
    'A new private message advances unread state.',
  )
  const markRead = { lastReadMessageId: privateMessage.id }
  await rejected(`${threadPath}/read`, 404, unavailable, participantAuth, 'POST', markRead)
  await check(`${threadPath}/read`, 204, ownerAuth, 'POST', markRead)
  assert.ok(
    (await json('/threads/unread', 200)).count === 0,
    'Reading the private message clears unread state.',
  )
  const editPath = `/threads/messages/${encodeURIComponent(privateMessage.id)}`
  const edit = { body: `${threadTitle}-edited` }
  await rejected(editPath, 404, unavailable, outsiderAuth, 'PUT', edit)
  assert.ok(
    (await json(editPath, 200, ownerAuth, 'PUT', edit)).body === edit.body,
    'The creator can edit a private message.',
  )
  await check(threadPath, 200, ownerAuth, 'PATCH', { closed: true })
  await rejected(
    `${threadPath}/messages`,
    404,
    'thread.error.closedOrNotFound',
    ownerAuth,
    'POST',
    edit,
  )
  await check(threadPath, 204, ownerAuth, 'DELETE')

  const forum = '/forum/threads'
  const forumTitle = `go-forum-${label}`
  assert.ok(
    Array.isArray((await json(forum, 200, {})).data),
    'Forum collection is publicly readable.',
  )
  const forumInput = {
    title: forumTitle,
    body: forumTitle,
    author_id: participantID,
    is_pinned: true,
    status: 'locked',
  }
  await rejectAnonymousForumWrite(forum, forumInput)
  const publicThread = await json(forum, 201, ownerAuth, 'POST', forumInput)
  assert.ok(
    publicThread.id &&
      publicThread.author_id === ownerID &&
      publicThread.is_pinned === false &&
      publicThread.status === 'open',
    'Forum creation binds its author without granting moderation.',
  )
  const publicPath = `${forum}/${encodeURIComponent(publicThread.id)}`
  assert.ok(
    (await json(publicPath, 200, {})).title === forumTitle,
    'Anonymous readers can open a forum thread.',
  )
  await check(publicPath, 404, ownerAuth, 'PUT', { status: 'locked', is_pinned: true })
  await check(publicPath, 404, outsiderAuth, 'DELETE')
  const newReply = { body: `${forumTitle}-reply`, author_id: ownerID }
  await rejectAnonymousForumWrite(`${publicPath}/replies`, newReply)
  const reply = await json(`${publicPath}/replies`, 201, participantAuth, 'POST', newReply)
  const replies = await json(`${publicPath}/replies`, 200, {})
  assert.ok(
    reply.id &&
      reply.author_id === participantID &&
      reply.thread_id === publicThread.id &&
      replies[0]?.id === reply.id,
    'Signed-in users can reply with their session identity and replies are public.',
  )
  for (let attempt = 0; attempt < 2; attempt++) {
    const vote = await json(`${publicPath}/vote`, 200, participantAuth, 'POST', { value: 1 })
    assert.ok(vote.score === 1, 'Submitting the same forum vote keeps one vote.')
  }
  const replyPath = `${forum}/replies/${encodeURIComponent(reply.id)}`
  await check(replyPath, 404, ownerAuth, 'DELETE')
  await check(replyPath, 204, participantAuth, 'DELETE')
  await check(publicPath, 204, ownerAuth, 'DELETE')

  const messages = '/message-threads'
  await rejected(messages, 401, unauthorized, {})
  await rejected(messages, 400, 'message.error.selfThread', ownerAuth, 'POST', {
    participantId: ownerID,
  })
  const direct = await json(messages, 201, ownerAuth, 'POST', { participantId: participantID })
  const reverse = await json(messages, 201, participantAuth, 'POST', { participantId: ownerID })
  const [first, second] = [ownerID, participantID].sort()
  assert.ok(
    direct.id &&
      reverse.id === direct.id &&
      direct.participantAId === first &&
      direct.participantBId === second,
    'Both participants find the same canonical conversation.',
  )
  const directPath = `${messages}/${encodeURIComponent(direct.id)}`
  const inbox = `${directPath}/messages`
  await rejected(directPath, 403, 'message.error.notParticipant', outsiderAuth)
  await rejected(inbox, 403, 'message.error.notParticipant', outsiderAuth, 'POST', {
    body: 'go-forbidden',
  })
  const messageBody = `go-direct-${label}`
  const sent = await json(inbox, 201, ownerAuth, 'POST', {
    body: messageBody,
    senderId: participantID,
  })
  assert.ok(
    sent.id && sent.senderId === ownerID && sent.threadId === direct.id,
    'Direct messages bind the session sender.',
  )
  const listed = await check(inbox, 200, participantAuth)
  const inboxPage = await responseJSON(listed, 'Participant message list')
  assert.ok(
    listed.headers.get('cache-control') === 'no-store' && inboxPage.data?.[0]?.body === messageBody,
    'Participants can read the message through a private response.',
  )
  const unread = `${messages}/unread-count`
  assert.ok(
    (await json(unread, 200, participantAuth)).unreadCount === 1,
    'The recipient has one new direct message.',
  )
  await check(`${directPath}/read`, 204, participantAuth, 'POST')
  assert.ok(
    (await json(unread, 200, participantAuth)).unreadCount === 0,
    'Reading the conversation clears the recipient count.',
  )
  const directEdit = `${messages}/messages/${encodeURIComponent(sent.id)}`
  await rejected(directEdit, 404, 'message.error.messageNotFound', participantAuth, 'PATCH', edit)
  await check(directEdit, 200, ownerAuth, 'PATCH', edit)
  await check(directEdit, 204, ownerAuth, 'DELETE')
  const redacted = (await json(inbox, 200, participantAuth)).data?.[0]
  assert.ok(
    redacted?.id === sent.id &&
      redacted.deletedAt &&
      redacted.body === '' &&
      redacted.attachments?.length === 0,
    'A removed direct message keeps only its redacted placeholder.',
  )
}
