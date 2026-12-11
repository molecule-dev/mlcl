/** Verify owner-scoped medication records and template instantiation in a Go scaffold. */
import assert from 'node:assert/strict'
import { URLSearchParams } from 'node:url'

export async function verifyMedicationAccess(
  request,
  responseJSON,
  owner,
  outsider,
  ownerID,
  otherID,
  label,
) {
  const schedules = '/medications'
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} medication probe.`)
    return response
  }

  await check(schedules, 401, {})
  await check(schedules, 400, owner, 'POST', { name: label })
  const schedule = await responseJSON(
    await check(schedules, 201, owner, 'POST', {
      owner_id: otherID,
      name: `${label}-schedule`,
      dosage: 'go-synthetic',
      is_active: false,
      times_of_day: ['09:00'],
    }),
    'Owner medication schedule',
  )
  assert.ok(schedule.id && schedule.owner_id === ownerID && schedule.is_active)
  assert.equal(schedule.frequency, 'daily')
  assert.deepEqual(schedule.times_of_day, ['09:00'])

  const detail = `${schedules}/${schedule.id}`
  const doses = `${detail}/logs`
  await check(detail, 404, outsider)
  await check(detail, 404, outsider, 'PUT', { is_active: false })
  await check(doses, 404, outsider, 'POST', {})
  const updated = await responseJSON(
    await check(detail, 200, owner, 'PUT', { is_active: false, notes: null, times_of_day: [] }),
    'Updated medication schedule',
  )
  assert.equal(updated.is_active, false)
  assert.equal(updated.dosage, 'go-synthetic')
  assert.deepEqual(updated.times_of_day, [])

  const recordedAt = '2026-01-02T09:00:00+02:00'
  const nextAt = '2026-01-02T16:00:00Z'
  const firstDose = await responseJSON(
    await check(doses, 201, owner, 'POST', {
      taken_at: recordedAt,
      medication_id: 'go-forged',
      owner_id: otherID,
    }),
    'Medication dose log',
  )
  assert.equal(firstDose.owner_id, ownerID)
  assert.equal(firstDose.medication_id, schedule.id)
  assert.equal(firstDose.status, 'taken')
  assert.equal(firstDose.taken_at, '2026-01-02T07:00:00.000Z')
  await check(doses, 201, owner, 'POST', { taken_at: nextAt, status: 'late' })
  const range = new URLSearchParams({ from: recordedAt, to: nextAt })
  const logged = await responseJSON(await check(`${doses}?${range}`, 200), 'Inclusive dose logs')
  assert.deepEqual(
    logged.map(({ status }) => status),
    ['late', 'taken'],
  )
  assert.equal(logged[1].id, firstDose.id)
  const adherence = `${schedules}/adherence?${range}`
  assert.deepEqual(await responseJSON(await check(adherence, 200), 'Medication adherence'), {
    taken: 1,
    total: 2,
    rate: 0.5,
  })
  assert.deepEqual(
    await responseJSON(await check(adherence, 200, outsider), 'Separate medication adherence'),
    { taken: 0, total: 0, rate: 0 },
  )
  await check(detail, 204, owner, 'DELETE')
  await check(doses, 404)
  assert.deepEqual(
    await responseJSON(await check(adherence, 200), 'Adherence after schedule deletion'),
    { taken: 0, total: 0, rate: 0 },
  )
}

export async function verifyTemplateAccess(
  request,
  responseJSON,
  owner,
  outsider,
  ownerID,
  otherID,
  label,
) {
  const templates = '/resource-templates'
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} template probe.`)
    return response
  }

  const input = {
    resourceType: 'go-document',
    slug: label,
    name: `${label}-template`,
    createdBy: otherID,
    snapshot: { title: 'Hello {{name}}: {{count}} / {{unknown}}' },
    tags: [`${label}-tag`],
    variables: [{ name: 'name', defaultValue: 'go-default' }],
  }
  await check(templates, 401, {})
  const created = await responseJSON(
    await check(templates, 201, owner, 'POST', input),
    'Owner template',
  )
  assert.ok(created.id && created.createdBy === ownerID && created.version === 1)
  assert.equal(created.isPublic, false)
  const detail = `${templates}/${created.id}`
  const instantiate = `${detail}/instantiate`
  await check(templates, 409, outsider, 'POST', input)
  await check(detail, 404, outsider)
  await check(instantiate, 404, outsider, 'POST', {})
  await check(detail, 403, outsider, 'PATCH', { isPublic: true })

  const resolved = await responseJSON(
    await check(instantiate, 200, owner, 'POST', { variables: { count: 0 } }),
    'Instantiated template',
  )
  assert.deepEqual(resolved.payload, { title: 'Hello go-default: 0 / {{unknown}}' })
  assert.deepEqual(resolved.resolvedVariables, { name: 'go-default', count: 0 })
  assert.deepEqual(resolved.missingVariables, ['unknown'])
  await check(instantiate, 400, owner, 'POST', { variables: { count: [] } })

  const published = await responseJSON(
    await check(detail, 200, owner, 'PATCH', { isPublic: true }),
    'Shared template',
  )
  assert.ok(published.isPublic && published.version === 2)
  await check(detail, 401, {})
  await check(detail, 200, outsider)
  await check(instantiate, 200, outsider, 'POST', {})
  await check(detail, 403, outsider, 'DELETE')
  await check(detail, 204, owner, 'DELETE')
  await check(detail, 404)
}
