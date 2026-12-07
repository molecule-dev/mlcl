/** HTTP contract for Go booking availability and owner-scoped reservations. */
import assert from 'node:assert/strict'

export async function verifyBookingAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const root = '/bookings'
  const date = '2030-01-02'
  const resourceType = 'go-room'
  const resourceId = `go-booking-${label}`
  const availability = `${root}/availability/${resourceType}/${encodeURIComponent(resourceId)}?date=${date}`
  const input = {
    resourceType,
    resourceId,
    startTime: `${date}T10:00:00+02:00`,
    duration: 30,
    userId: 'go-forged-owner',
    status: 'confirmed',
    notes: 'go-booking-notes',
    metadata: { topic: 'go-booking-topic' },
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} booking probe.`)
    return response
  }
  const checkError = async (response, key) => {
    const error = await responseJSON(response, 'Booking error metadata')
    assert.ok(
      error.errorKey === `booking.error.${key}`,
      'The booking error uses its translation key.',
    )
  }
  const readAvailability = async () => {
    const response = await check(availability, 200, otherAuth)
    assert.ok(
      response.headers.get('cache-control') === 'no-store',
      'Booking availability stays out of shared caches.',
    )
    const slots = await responseJSON(response, 'Authenticated booking availability')
    assert.ok(
      Array.isArray(slots) && slots.length === 12,
      'Availability returns twelve daily slots.',
    )
    return slots
  }

  await checkError(await check(availability, 401, {}), 'unauthorized')
  await check(root, 401, {}, 'POST', input)
  const created = await responseJSON(
    await check(root, 201, ownerAuth, 'POST', input),
    'Create booking',
  )
  assert.ok(
    created.id &&
      created.userId === ownerID &&
      created.status === 'pending' &&
      created.startTime === `${date}T08:00:00.000Z` &&
      created.endTime === `${date}T08:30:00.000Z`,
    'Booking creation uses the session owner, defaults to pending, and normalizes times.',
  )
  const path = `${root}/${encodeURIComponent(created.id)}`
  const blocked = await readAvailability()
  assert.ok(
    blocked[0].available === false && blocked[1].available === true,
    'Other accounts can see which shared slots are occupied.',
  )
  await checkError(await check(root, 409, otherAuth, 'POST', input), 'conflict')
  await checkError(await check(path, 403, otherAuth), 'forbidden')
  const move = { startTime: `${date}T09:00:00Z` }
  await checkError(await check(`${path}/reschedule`, 403, otherAuth, 'PUT', move), 'forbidden')
  await checkError(await check(`${path}/cancel`, 403, otherAuth, 'POST'), 'forbidden')

  const detail = await responseJSON(await check(path, 200), 'Owner booking detail')
  assert.ok(
    detail.id === created.id && detail.notes === input.notes,
    'The owner can read the stored booking.',
  )
  const foreign = await responseJSON(
    await check(root, 200, otherAuth),
    'Other account booking list',
  )
  assert.ok(
    foreign.total === 0 && foreign.data?.length === 0,
    'Another account has an isolated booking list.',
  )
  const confirmed = await responseJSON(
    await check(`${path}/confirm`, 200, ownerAuth, 'POST'),
    'Confirm booking',
  )
  assert.ok(confirmed.status === 'confirmed', 'The owner can confirm a pending booking.')
  const moved = await responseJSON(
    await check(`${path}/reschedule`, 200, ownerAuth, 'PUT', move),
    'Reschedule booking',
  )
  assert.ok(
    moved.status === 'confirmed' &&
      moved.duration === input.duration &&
      moved.endTime === `${date}T09:30:00.000Z`,
    'Rescheduling recomputes the end time and preserves status and duration.',
  )
  const ownerPage = await responseJSON(
    await check(`${root}?status=confirmed&page=1&limit=1`, 200),
    'Owner booking list',
  )
  assert.ok(
    ownerPage.total === 1 && ownerPage.data?.[0]?.id === created.id,
    'The owner can list the confirmed booking.',
  )

  const reason = 'go-booking-changed-plans'
  const cancelled = await responseJSON(
    await check(`${path}/cancel`, 200, ownerAuth, 'POST', { reason }),
    'Cancel booking',
  )
  assert.ok(
    cancelled.status === 'cancelled' &&
      cancelled.metadata?.topic === input.metadata.topic &&
      cancelled.metadata?.cancellationReason === reason,
    'Cancellation preserves existing metadata and persists the reason.',
  )
  await checkError(
    await check(`${path}/reschedule`, 409, ownerAuth, 'PUT', move),
    'cannotReschedule',
  )
  const released = await readAvailability()
  assert.ok(
    released[0].available === true && released[1].available === true,
    'Moving and cancelling release both slots.',
  )
}
