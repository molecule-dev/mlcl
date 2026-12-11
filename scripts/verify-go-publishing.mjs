/** Browser contract for Go articles and the authenticated activity feed. */
import assert from 'node:assert/strict'

import semver from 'semver'

const activityReadPositionVersion = 'v0.0.0-20261210145009-64d0f387a7f1'

export async function verifyPublishingAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
  runtimeVersion,
) {
  const name = `go-publishing-${label}`
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} publishing probe.`)
    return response
  }
  const read = async (path, auth, description) =>
    responseJSON(await check(path, 200, auth), description)

  const articles = '/articles'
  const draftInput = {
    title: name,
    body: `${name}-body`,
    status: 'draft',
    tagList: [name],
    authorId: 'go-forged-author',
  }
  await check(articles, 401, {}, 'POST', draftInput)
  const draft = await responseJSON(
    await check(articles, 201, ownerAuth, 'POST', draftInput),
    'Create draft article',
  )
  assert.ok(
    draft.id &&
      draft.slug &&
      draft.authorId === ownerID &&
      draft.status === 'draft' &&
      draft.publishedAt === null,
    'Draft creation records the session author and keeps the article unpublished.',
  )
  const article = `${articles}/${encodeURIComponent(draft.slug)}`
  await check(article, 404, {})
  await check(article, 404, otherAuth)
  await check(article, 404, otherAuth, 'PUT', { body: 'go-foreign-edit' })
  const draftQuery = `${articles}?status=draft&authorId=${encodeURIComponent(ownerID)}&q=${encodeURIComponent(name)}`
  const owned = await read(draftQuery, ownerAuth, 'Author draft list')
  const foreign = await read(draftQuery, otherAuth, 'Foreign draft list')
  assert.ok(
    owned.total === 1 && owned.data?.[0]?.id === draft.id && foreign.total === 0,
    'Draft listings expose the article only to its author.',
  )

  const published = await responseJSON(
    await check(article, 200, ownerAuth, 'PUT', { status: 'published' }),
    'Publish article',
  )
  const publicArticle = await read(article, {}, 'Read published article')
  assert.ok(
    published.id === draft.id &&
      publicArticle.id === draft.id &&
      publicArticle.status === 'published' &&
      publicArticle.publishedAt &&
      publicArticle.author?.id === ownerID &&
      !Object.hasOwn(publicArticle.author, 'email'),
    'Publishing exposes the article and its public author profile.',
  )
  await check(article, 403, otherAuth, 'PUT', { body: 'go-foreign-edit' })
  await check(article, 403, otherAuth, 'DELETE')

  const follow = `/follow/user/${encodeURIComponent(ownerID)}`
  await check(`${articles}/feed`, 401, {})
  await check(follow, 201, otherAuth, 'POST')
  const feed = await read(`${articles}/feed`, otherAuth, 'Followed author feed')
  assert.ok(
    feed.data?.some(({ id }) => id === draft.id),
    'The feed includes articles by a followed author.',
  )
  await check(follow, 204, otherAuth, 'DELETE')
  const favoritePath = `${article}/favorite`
  const favorite = await responseJSON(
    await check(favoritePath, 200, otherAuth, 'POST'),
    'Favorite article',
  )
  const anonymous = await read(article, {}, 'Public favorite count')
  assert.ok(
    favorite.favorited &&
      favorite.favoritesCount === 1 &&
      !anonymous.favorited &&
      anonymous.favoritesCount === 1,
    'Favorite count is public while favorite state belongs to the viewer.',
  )
  await check(favoritePath, 200, otherAuth, 'DELETE')
  await check(article, 204, ownerAuth, 'DELETE')

  const activities = '/activities'
  const unseenPath = `${activities}/unseen`
  const unseen = async (auth) => (await read(unseenPath, auth, 'Unseen activity count')).count
  const timeline = `${activities}/go-article/${encodeURIComponent(name)}`
  const event = {
    actorId: 'go-forged-actor',
    action: 'go-published',
    resourceType: 'go-article',
    resourceId: name,
    metadata: { name },
  }
  const denied = await responseJSON(await check(timeline, 401, {}), 'Anonymous activity timeline')
  assert.ok(denied.errorKey === 'auth.unauthorized', 'Activity timelines require authentication.')
  await check(`${activities}/feed`, 401, {})
  await check(activities, 401, {}, 'POST', event)
  const ownerBefore = await unseen(ownerAuth)
  const otherBefore = await unseen(otherAuth)
  const first = await responseJSON(
    await check(activities, 201, ownerAuth, 'POST', event),
    'Log first activity',
  )
  const second = await responseJSON(
    await check(activities, 201, otherAuth, 'POST', {
      ...event,
      action: 'go-edited',
      resourceId: `${name}-other`,
    }),
    'Log second activity',
  )
  assert.ok(
    first.id &&
      first.actorId === ownerID &&
      first.metadata?.name === name &&
      second.id &&
      second.actorId &&
      second.actorId !== ownerID &&
      second.actorId !== event.actorId,
    'Both activities use their session actor and retain safe fixture metadata.',
  )
  const timelinePage = await read(timeline, otherAuth, 'Filtered shared activity timeline')
  assert.ok(
    timelinePage.total === 1 && timelinePage.data?.[0]?.id === first.id,
    'The authenticated timeline shares only the requested resource’s event.',
  )
  assert.ok(
    (await unseen(ownerAuth)) === ownerBefore + 2 && (await unseen(otherAuth)) === otherBefore + 2,
    'Both accounts see two new activities.',
  )

  const seen = `${activities}/seen`
  await check(seen, 204, otherAuth, 'POST', { upToId: second.id, userId: ownerID })
  assert.ok(
    (await unseen(otherAuth)) === 0 && (await unseen(ownerAuth)) === ownerBefore + 2,
    'Marking the latest activity seen updates only the caller’s cursor.',
  )
  await check(seen, 204, otherAuth, 'POST', { upToId: first.id })
  const expectedUnseen = semver.gte(runtimeVersion, activityReadPositionVersion) ? 1 : 0
  assert.ok(
    (await unseen(otherAuth)) === expectedUnseen && (await unseen(ownerAuth)) === ownerBefore + 2,
    'Marking an earlier activity follows the runtime’s read-position contract for the caller.',
  )
}
