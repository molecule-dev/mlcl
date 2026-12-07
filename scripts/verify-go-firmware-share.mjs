/** Verify default boundaries for device updates and resource grants in a Go scaffold. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyFirmwareAccess(
  request,
  responseJSON,
  owner,
  outsider,
  ownerID,
  otherID,
  label,
) {
  const releases = '/firmware'
  const deviceID = randomUUID()
  const releaseName = `${label}-firmware`
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} firmware probe.`)
    return response
  }

  await check(releases, 401, {})
  const draft = await responseJSON(
    await check(releases, 201, owner, 'POST', {
      version: releaseName,
      owner_id: otherID,
      device_type: `${label}-device`,
      file_size: '256',
      status: 'published',
    }),
    'Firmware draft',
  )
  assert.ok(draft.id && draft.owner_id === ownerID && draft.version === releaseName)
  assert.equal(draft.status, 'draft')
  assert.equal(draft.file_size, 256)
  assert.equal(draft.released_at, null)

  const detail = `${releases}/${draft.id}`
  const rollout = { firmware_id: draft.id, device_ids: [deviceID], strategy: 'canary' }
  await check(detail, 404, outsider)
  await check(`${detail}/publish`, 404, outsider, 'POST')
  const updated = await responseJSON(
    await check(detail, 200, owner, 'PUT', { version: 'go-forged', release_notes: label }),
    'Firmware update',
  )
  assert.equal(updated.version, releaseName)
  assert.equal(updated.release_notes, label)
  await check(`${releases}/rollouts`, 400, owner, 'POST', rollout)
  const published = await responseJSON(
    await check(`${detail}/publish`, 200, owner, 'POST'),
    'Published firmware',
  )
  assert.ok(published.status === 'published' && published.released_at)
  await check(`${releases}/rollouts`, 400, owner, 'POST', rollout)
  await check(`${releases}/rollouts`, 404, outsider, 'POST', rollout)
  assert.deepEqual(
    await responseJSON(await check(`${releases}/rollouts/list`, 200), 'Default rollout list'),
    [],
  )
  const report = `${releases}/rollouts/${randomUUID()}/devices/${deviceID}/status`
  await check(report, 401, {}, 'POST', { status: 'completed' })
  await check(report, 401, owner, 'POST', { status: 'completed' })
}

export async function verifyShareAccess(request, responseJSON, owner, label) {
  const parent = `go-document/${label}`
  const grants = `/resource-shares/${parent}`
  const links = `/resource-share-links/${parent}`
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} share probe.`)
    return response
  }

  await check(grants, 401, {})
  await check(links, 401, {})
  await check(grants, 403)
  await check(links, 403)
  await check(grants, 405, owner, 'POST', {})
  await check(links, 405, owner, 'POST', {})
  const role = await responseJSON(
    await check(`${grants}/role?teamIds=go-forged`, 200),
    'Default share role',
  )
  assert.deepEqual(role, { role: null })

  const missing = await check(`/resource-share-links/resolve/${label}-missing`, 404, {})
  assert.equal(missing.headers.get('cache-control'), 'no-store')
  assert.equal(missing.headers.get('referrer-policy'), 'no-referrer')
}
