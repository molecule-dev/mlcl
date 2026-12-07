/** HTTP contract for Go event types and owner-scoped availability rules. */
import assert from 'node:assert/strict'

export async function verifyEventTypeAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const root = '/event-types'
  const rules = `${root}/availability/rules`
  const slug = `go-event-type-${label}`
  const publicEvent = `${root}/by-slug/${encodeURIComponent(slug)}`
  const availability = `${publicEvent}/availability?date=2026-12-07`
  const input = {
    name: slug,
    slug,
    owner_id: 'go-forged-owner',
    location_value: { room: 'go-event-room' },
    buffer_before_minutes: 5,
    buffer_after_minutes: 5,
    max_per_day: 4,
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} event type probe.`)
    return response
  }

  await check(root, 401, {})
  await check(root, 401, {}, 'POST', input)
  await check(rules, 401, {})
  await check(rules, 401, {}, 'PUT', [])
  await check(root, 400, ownerAuth, 'POST', { ...input, slug: 'go-invalid_underscore' })
  const created = await responseJSON(
    await check(root, 201, ownerAuth, 'POST', input),
    'Create event type',
  )
  assert.ok(
    created.id &&
      created.owner_id === ownerID &&
      created.slug === slug &&
      created.duration_minutes === 30 &&
      created.location_kind === 'video' &&
      created.location_value?.room === input.location_value.room &&
      created.min_notice_minutes === 240 &&
      created.max_per_day === input.max_per_day &&
      created.is_active === true,
    'Event type creation applies defaults and derives the owner from the session.',
  )
  const conflict = await responseJSON(
    await check(root, 409, otherAuth, 'POST', input),
    'Reject duplicate event type slug',
  )
  assert.ok(
    conflict.errorKey === 'eventType.slugTaken',
    'Event type slugs are unique across owners.',
  )

  const path = `${root}/${encodeURIComponent(created.id)}`
  const ownerRead = await check(path, 200)
  assert.ok(ownerRead.headers.get('cache-control') === 'no-store', 'Owner reads are not cached.')
  const read = await responseJSON(ownerRead, 'Read owned event type')
  assert.ok(
    read.id === created.id && read.owner_id === ownerID,
    'The owner can read their event type by ID.',
  )
  await check(path, 401, {})
  await check(path, 404, otherAuth)
  await check(path, 404, otherAuth, 'PUT', { name: `${slug}-blocked` })
  await check(path, 404, otherAuth, 'DELETE')
  const otherCatalog = await responseJSON(
    await check(root, 200, otherAuth),
    'Other event type catalog',
  )
  assert.ok(
    Array.isArray(otherCatalog) && otherCatalog.length === 0,
    'Another account has an empty catalog.',
  )

  const published = await responseJSON(await check(publicEvent, 200, {}), 'Public event type')
  assert.ok(published.eventType?.id === created.id, 'Active event types are public by slug.')
  const updated = await responseJSON(
    await check(path, 200, ownerAuth, 'PUT', {
      description: `${slug}-description`,
      location_value: { room: 'go-event-room-updated' },
      max_per_day: null,
    }),
    'Update owned event type',
  )
  assert.ok(
    updated.owner_id === ownerID &&
      updated.name === input.name &&
      updated.slug === slug &&
      updated.description === `${slug}-description` &&
      updated.location_value?.room === 'go-event-room-updated' &&
      updated.max_per_day === null,
    'An owner can update JSON fields and clear nullable fields while omitted fields persist.',
  )

  const monday = { day_of_week: 1, start_minute: 600, end_minute: 720, timezone: 'UTC' }
  await check(rules, 200, ownerAuth, 'PUT', [monday])
  await check(rules, 400, ownerAuth, 'PUT', [{ ...monday, end_minute: 599 }])
  const savedRules = await responseJSON(await check(rules, 200), 'Read owned availability rules')
  assert.ok(
    Array.isArray(savedRules) &&
      savedRules.length === 1 &&
      savedRules[0].user_id === ownerID &&
      savedRules[0].end_minute === monday.end_minute,
    'Invalid replacement preserves the existing owner availability rules.',
  )
  const otherRules = await responseJSON(
    await check(rules, 200, otherAuth),
    'Other availability rules',
  )
  assert.ok(
    Array.isArray(otherRules) && otherRules.length === 0,
    'Availability rules stay within the owner account.',
  )
  const slots = await responseJSON(await check(availability, 200, {}), 'Public availability')
  assert.ok(
    slots.duration_minutes === 30 &&
      slots.slots?.length === 3 &&
      slots.slots[0].start === '2026-12-07T10:00:00.000Z' &&
      slots.slots[0].end === '2026-12-07T10:30:00.000Z' &&
      slots.slots[0].available === true &&
      slots.slots[1].start === '2026-12-07T10:40:00.000Z',
    'Public availability applies the duration and both event type buffers.',
  )
  await check(rules, 200, ownerAuth, 'PUT', [])
  const cleared = await responseJSON(
    await check(availability, 200, {}),
    'Cleared public availability',
  )
  assert.ok(
    Array.isArray(cleared.slots) && cleared.slots.length === 0,
    'Clearing rules removes all slots.',
  )

  await check(path, 200, ownerAuth, 'PUT', { is_active: false })
  await check(publicEvent, 404, {})
  await check(availability, 404, {})
  const catalog = await responseJSON(await check(root, 200), 'Owner event type catalog')
  assert.ok(
    Array.isArray(catalog) &&
      catalog.some((event) => event.id === created.id && event.is_active === false),
    'Deactivation hides public routes while the owner can still list the event type.',
  )
  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 404)
}
