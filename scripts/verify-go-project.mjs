/** Browser contract for ownership of generated Go projects and tasks. */
import assert from 'node:assert/strict'

function ownershipProbe(request, responseJSON, ownerAuth, resource) {
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} ${resource} probe.`)
    return response
  }
  const read = async (path, auth) => responseJSON(await check(path, 200, auth), `${resource} read`)
  const create = async (path, body, auth = ownerAuth) =>
    responseJSON(await check(path, 201, auth, 'POST', body), `${resource} creation`)
  return { check, read, create }
}

export async function verifyProjectAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  label,
  ownerID,
) {
  const collection = '/projects'
  const name = `go-project-${label}`
  const nextName = `${name}-updated`
  const { check, read, create } = ownershipProbe(request, responseJSON, ownerAuth, 'Project')

  await check(collection, 401, {})
  const project = await create(collection, { name, projectType: 'api', userId: 'go-forged-owner' })
  assert.ok(
    project.id && project.name === name && project.projectType === 'api',
    'Creation returns project fields.',
  )
  assert.ok(project.userId === ownerID, 'Creation uses the session owner.')
  const owned = await read(collection)
  const foreign = await read(collection, otherAuth)
  assert.ok(
    owned.some(({ id }) => id === project.id),
    'The owner can list the project.',
  )
  assert.ok(
    foreign.every(({ id }) => id !== project.id),
    'Another account cannot list the project.',
  )

  const path = `${collection}/${encodeURIComponent(project.id)}`
  await check(path, 403, otherAuth)
  await check(path, 403, otherAuth, 'PATCH', { name: 'go-foreign-name' })
  await check(path, 403, otherAuth, 'DELETE')
  await check(path, 200, ownerAuth, 'PATCH', { name: nextName })
  const saved = await read(path)
  assert.ok(saved.id === project.id && saved.name === nextName, 'The edit persists on the project.')

  const versions = `${path}/versions`
  const snapshot = { snapshot: { name: nextName } }
  await check(versions, 404, otherAuth)
  await check(versions, 404, otherAuth, 'POST', snapshot)
  const version = await create(versions, snapshot)
  assert.ok(
    version.id && version.resourceId === project.id && version.snapshot?.name === nextName,
    'The built-in project resolver authorizes the owner’s version snapshot.',
  )
  const versionPath = `/versions/${encodeURIComponent(version.id)}`
  await check(versionPath, 200)
  await check(versionPath, 404, otherAuth)

  await check(`${path}/trash`, 404, otherAuth, 'POST', snapshot)
  const item = await create(`${path}/trash`, snapshot)
  assert.ok(
    item.id && item.resourceId === project.id && item.userId === project.userId,
    'The built-in project resolver authorizes the owner’s trash snapshot.',
  )
  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 403)
  await check(versionPath, 404)

  const trashPath = `/trash/${encodeURIComponent(item.id)}`
  await check(trashPath, 404, otherAuth)
  await check(`${trashPath}/restore`, 404, otherAuth, 'POST')
  const restore = await check(`${trashPath}/restore`, 501, ownerAuth, 'POST')
  assert.ok(
    (await responseJSON(restore, 'Project trash restore')).errorKey ===
      'trash.error.noRestoreHandler',
    'Project restoration requires an explicit application callback.',
  )
  const active = await read(trashPath)
  assert.ok(
    active.restoredAt === null && active.purgedAt === null,
    'The trash snapshot stays active.',
  )
}

export async function verifyTaskAccess(request, responseJSON, ownerAuth, otherAuth, label) {
  const collection = '/tasks'
  const title = `go-task-${label}`
  const { check, read, create } = ownershipProbe(request, responseJSON, ownerAuth, 'Task')
  await check(collection, 401, {})
  const first = await create(collection, { title, position: 10.25, owner_id: 'go-forged-owner' })
  const second = await create(collection, { title: `${title}-second`, position: 2.5 })
  const foreign = await create(collection, { title: `${title}-other`, position: -10 }, otherAuth)
  assert.ok(
    first.id && first.title === title && first.position === 10.25,
    'Task creation returns its fields.',
  )
  const before = await read(collection)
  assert.ok(
    before.length === 2 && before[0].id === second.id && before[1].id === first.id,
    'Task lists sort the caller’s rows by position.',
  )

  const path = `${collection}/${encodeURIComponent(first.id)}`
  await check(path, 404, otherAuth)
  await check(path, 404, otherAuth, 'PUT', { title: 'go-foreign-edit' })
  await check(path, 404, otherAuth, 'DELETE')
  const nextTitle = `${title}-updated`
  await check(path, 200, ownerAuth, 'PUT', { title: nextTitle })
  assert.ok((await read(path)).title === nextTitle, 'The owner’s task update persists.')

  const tasks = [
    { id: first.id, position: -5.5 },
    { id: second.id, position: 1.125 },
    { id: foreign.id, position: -8 },
  ]
  const result = await check(`${collection}/reorder`, 200, ownerAuth, 'POST', { tasks })
  assert.ok(
    (await responseJSON(result, 'Task reorder')).updated === 2,
    'Reorder updates only the caller’s tasks.',
  )
  const after = await read(collection)
  assert.ok(
    after[0]?.id === first.id && after[0].position === -5.5 && after[1]?.position === 1.125,
    'Reorder preserves fractional positions.',
  )
  const other = await read(collection, otherAuth)
  assert.ok(
    other.length === 1 && other[0].id === foreign.id && other[0].position === -10,
    'The other account’s task is unchanged.',
  )
  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 404)
}
