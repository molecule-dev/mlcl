/** HTTP contract for Go workspaces, member roles and email-bound invitations. */
import assert from 'node:assert/strict'

export async function verifyWorkspaceAccess(
  request,
  responseJSON,
  ownerAuth,
  memberAuth,
  outsiderAuth,
  memberAccount,
  label,
) {
  const root = '/workspaces'
  const accept = `${root}/invites/accept`
  const name = `go-workspace-${label}`
  const maximumName = name.padEnd(255, 'a')
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} workspace probe.`)
    return response
  }
  const read = async (path, auth, description) =>
    responseJSON(await check(path, 200, auth), description)
  const error = async (response, expected) => {
    const result = await responseJSON(response, 'Rejected workspace request')
    assert.ok(
      result.errorKey === expected,
      'Workspace returns the expected access or invite error.',
    )
  }
  const create = async () =>
    responseJSON(
      await check(root, 201, ownerAuth, 'POST', { name: maximumName, ownerId: 'go-forged-owner' }),
      'Create workspace',
    )

  await check(root, 401, {})
  await check(root, 401, {}, 'POST', { name })
  const first = await create()
  const second = await create()
  assert.ok(
    first.id &&
      second.id &&
      first.id !== second.id &&
      first.name === maximumName &&
      second.name === maximumName &&
      first.slug?.startsWith('go-') &&
      second.slug?.startsWith('go-') &&
      first.slug.length <= 255 &&
      second.slug.length <= 255 &&
      first.slug !== second.slug &&
      first.ownerId &&
      first.ownerId === second.ownerId &&
      first.ownerId !== 'go-forged-owner',
    'Equal 255-character workspace names receive distinct, bounded slugs under the session owner.',
  )
  const path = `${root}/${encodeURIComponent(first.id)}`
  const secondPath = `${root}/${encodeURIComponent(second.id)}`
  const invites = `${path}/invites`
  const members = `${path}/members`
  const ownerMember = `${members}/${encodeURIComponent(first.ownerId)}`
  const newMember = `${members}/${encodeURIComponent(memberAccount.id)}`
  const owned = await read(root, ownerAuth, 'Owner workspace list')
  assert.ok(
    owned.data?.some(({ id }) => id === first.id) && owned.data.some(({ id }) => id === second.id),
    'The owner can list both workspaces.',
  )
  const page = await read(`${root}?limit=1&offset=-2`, ownerAuth, 'Workspace pagination')
  assert.ok(
    page.offset === -2 && page.limit === 1 && page.total === owned.total && page.data?.length === 1,
    'Workspace pages preserve the requested offset and read from the first row.',
  )
  await check(path, 200)
  await error(
    await check(root, 409, ownerAuth, 'POST', { name, slug: first.slug }),
    'workspace.error.slugTaken',
  )
  await error(
    await check(secondPath, 409, ownerAuth, 'PATCH', { slug: first.slug }),
    'workspace.error.slugTaken',
  )
  await error(await check(path, 403, outsiderAuth), 'workspace.error.notAMember')
  await error(await check(path, 403, memberAuth), 'workspace.error.notAMember')
  await error(await check(ownerMember, 409, ownerAuth, 'DELETE'), 'workspace.error.lastOwner')

  const invite = async (email = memberAccount.email) => {
    const response = await check(invites, 201, ownerAuth, 'POST', {
      email,
      role: 'member',
    })
    assert.ok(
      response.headers.get('cache-control') === 'no-store',
      'Invite responses stay out of shared caches.',
    )
    const result = await responseJSON(response, 'Workspace invitation')
    assert.ok(
      result.id &&
        result.workspaceId === first.id &&
        result.role === 'member' &&
        typeof result.token === 'string' &&
        result.token.length === 64,
      'An authorized invitation yields a scoped token.',
    )
    return result
  }
  const invitation = await invite(memberAccount.email.toUpperCase())
  const retried = await invite()
  assert.ok(
    invitation.email === memberAccount.email.toUpperCase() &&
      retried.id === invitation.id &&
      retried.email === invitation.email,
    'Invitations preserve the original address and deduplicate across casing.',
  )
  const claim = { token: invitation.token }
  await check(accept, 401, {}, 'POST', claim)
  await error(
    await check(accept, 400, outsiderAuth, 'POST', claim),
    'workspace.error.invalidInvite',
  )
  const accepted = await responseJSON(
    await check(accept, 200, memberAuth, 'POST', claim),
    'Accept workspace invitation',
  )
  assert.ok(
    accepted.workspaceId === first.id &&
      accepted.userId === memberAccount.id &&
      accepted.role === 'member',
    'Only the intended account joins with the invited role.',
  )
  await error(await check(accept, 400, memberAuth, 'POST', claim), 'workspace.error.invalidInvite')
  await check(path, 200, memberAuth)
  const joined = await read(members, memberAuth, 'Workspace members after joining')
  assert.ok(
    joined.data?.some(({ userId, role }) => userId === memberAccount.id && role === 'member'),
    'Members can see their scoped membership.',
  )
  await error(
    await check(path, 403, memberAuth, 'PATCH', { name: `${name}-blocked` }),
    'workspace.error.insufficientRole',
  )
  await error(await check(invites, 403, memberAuth), 'workspace.error.insufficientRole')

  const promotion = await responseJSON(
    await check(newMember, 200, ownerAuth, 'PATCH', { role: 'admin' }),
    'Update workspace role',
  )
  assert.ok(
    promotion.userId === memberAccount.id &&
      promotion.role === 'admin' &&
      promotion.joinedAt === accepted.joinedAt,
    'The owner can promote a member to admin.',
  )
  await error(
    await check(ownerMember, 403, memberAuth, 'PATCH', { role: 'member' }),
    'workspace.error.cannotGrantHigherRole',
  )
  await error(
    await check(invites, 403, memberAuth, 'POST', {
      email: `go-owner-${label}@example.test`,
      role: 'owner',
    }),
    'workspace.error.cannotGrantHigherRole',
  )
  await error(await check(path, 403, memberAuth, 'DELETE'), 'workspace.error.insufficientRole')
  const renamed = await responseJSON(
    await check(path, 200, memberAuth, 'PATCH', {
      name: `${name}-updated`,
      ownerId: 'go-forged-owner',
    }),
    'Update workspace as admin',
  )
  assert.ok(
    renamed.name === `${name}-updated` &&
      renamed.ownerId === first.ownerId &&
      renamed.slug === first.slug,
    'An admin can change the name while ownership and slug stay stable.',
  )

  const pending = await invite()
  assert.ok(pending.id !== invitation.id, 'A used invite does not remain active.')
  await check(`${secondPath}/invites/${encodeURIComponent(pending.id)}`, 204, ownerAuth, 'DELETE')
  const stillPending = await read(invites, ownerAuth, 'Remaining scoped invitation')
  assert.ok(
    stillPending.data?.some(({ id }) => id === pending.id),
    'Revoking in a different workspace cannot remove the invite.',
  )
  await check(path, 204, ownerAuth, 'DELETE')
  await error(await check(path, 403, memberAuth), 'workspace.error.notAMember')
  await error(
    await check(accept, 400, memberAuth, 'POST', { token: pending.token }),
    'workspace.error.invalidInvite',
  )
  const remaining = await read(root, ownerAuth, 'Workspace list after deletion')
  assert.ok(
    remaining.data?.some(({ id }) => id === second.id) &&
      remaining.data.every(({ id }) => id !== first.id),
    'Deleting one workspace preserves the other and removes its own access.',
  )
  await check(secondPath, 204, ownerAuth, 'DELETE')
}
