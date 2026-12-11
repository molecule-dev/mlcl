/** Verify the Go property catalog and its default room-type permission boundary. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { URLSearchParams } from 'node:url'

export async function verifyRoomTypeAccess(request, responseJSON, ownerAuth, label) {
  const root = '/room-types'
  const missing = `${root}/${randomUUID()}`
  const input = {
    propertyId: `go-room-property-${label}`,
    name: 'Go family room',
    capacity: 4,
    baseRateCents: 15200,
    totalUnits: 3,
    currency: 'EUR',
  }
  const query = new URLSearchParams({
    propertyId: input.propertyId,
    activeOnly: 'true',
    limit: '1',
  })
  const catalog = async () => {
    const response = await request(`${root}?${query}`)
    assert.equal(response.status, 200, 'Room types are publicly listed.')
    const result = await responseJSON(response, 'Public room-type catalog')
    assert.ok(
      Array.isArray(result.data) &&
        result.data.length === 0 &&
        result.total === 0 &&
        result.page === 1 &&
        result.limit === 1,
      'The isolated property filter returns an empty, paginated catalog.',
    )
  }
  const write = async (path, method, headers, body, status, errorKey) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, 'Room-type writes require the management permission.')
    const error = await responseJSON(response, 'Room-type permission error')
    assert.ok(error.errorKey === errorKey, 'The permission error uses its translation key.')
  }

  await catalog()
  const detail = await request(missing)
  assert.equal(detail.status, 404, 'The public detail route can report an absent room type.')
  const error = await responseJSON(detail, 'Missing public room type')
  assert.ok(
    error.errorKey === 'roomType.error.notFound',
    'The mounted detail route reports absence.',
  )
  await write(root, 'POST', {}, input, 401, 'roomType.error.unauthorized')
  await write(root, 'POST', ownerAuth, input, 403, 'roomType.error.forbidden')
  await write(missing, 'PATCH', ownerAuth, { baseRateCents: 0 }, 403, 'roomType.error.forbidden')
  await write(missing, 'DELETE', ownerAuth, undefined, 403, 'roomType.error.forbidden')
  await catalog()
}

export async function verifyPropertyAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const root = '/properties'
  const input = {
    name: `go-property-${label}`,
    ownerId: 'go-forged-owner',
    addressLine1: ' Go Example Street ',
    city: ' Go Test City ',
    countryCode: ' ee ',
    latitude: 59.4,
    coverImageUrl: '/go-property-cover.jpg',
    unitCount: 99,
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} property probe.`)
    return response
  }

  await check(root, 401, {}, 'POST', input)
  const property = await responseJSON(
    await check(root, 201, ownerAuth, 'POST', input),
    'Create property',
  )
  assert.ok(
    property.id &&
      property.ownerId === ownerID &&
      property.status === 'draft' &&
      property.type === 'apartment' &&
      property.slug === input.name &&
      property.addressLine1 === input.addressLine1.trim() &&
      property.countryCode === 'EE' &&
      property.unitCount === 0 &&
      property.latitude === input.latitude,
    'Property creation applies defaults and derives ownership from the session.',
  )
  const path = `${root}/${encodeURIComponent(property.id)}`
  const drafts = `${root}?status=draft&city=${encodeURIComponent(property.city)}&perPage=1`
  const privatePage = await check(drafts, 200)
  assert.ok(privatePage.headers.get('cache-control') === 'no-store', 'Draft lists are private.')
  const ownerList = await responseJSON(privatePage, 'Owner property drafts')
  const otherList = await responseJSON(await check(drafts, 200, otherAuth), 'Other property drafts')
  assert.ok(
    ownerList.data?.length === 1 &&
      ownerList.data[0].id === property.id &&
      otherList.data?.length === 0,
    'Draft lists show only the signed-in owner’s properties.',
  )
  await check(path, 404, {})
  await check(path, 404, otherAuth)
  await check(path, 403, otherAuth, 'PATCH', { status: 'active' })
  await check(path, 403, otherAuth, 'DELETE')

  const details = [
    ['units', { name: 'Go unit', bedrooms: 0, floor: -1, isAvailable: false }],
    ['photos', { url: '/go-property-photo.jpg', position: -1 }],
    ['amenities', { code: 'go-wifi', label: 'Go WiFi' }],
  ]
  const children = []
  for (const [relation, body] of details) {
    const endpoint = `${path}/${relation}`
    await check(endpoint, 404, {})
    await check(endpoint, 403, otherAuth, 'POST', body)
    const child = await responseJSON(
      await check(endpoint, 201, ownerAuth, 'POST', body),
      'Create property detail',
    )
    assert.ok(child.id && child.propertyId === property.id, 'The detail belongs to the property.')
    assert.ok(
      Object.entries(body).every(([key, value]) => child[key] === value),
      'The response preserves explicitly supplied detail fields.',
    )
    children.push(child)
  }
  const duplicate = await responseJSON(
    await check(`${path}/amenities`, 409, ownerAuth, 'POST', details[2][1]),
    'Duplicate property amenity',
  )
  assert.ok(duplicate.errorKey === 'property.error.amenityExists', 'Amenity codes are unique.')

  const listing = await responseJSON(
    await check(path, 200, ownerAuth, 'PATCH', {
      status: 'active',
      latitude: null,
      slug: 'go-forged-slug',
    }),
    'Publish owned property',
  )
  assert.ok(
    listing.id === property.id &&
      listing.status === 'active' &&
      listing.unitCount === 1 &&
      listing.latitude === null &&
      listing.ownerId === ownerID &&
      listing.slug === property.slug,
    'Publication preserves identity and ownership, clears nullable fields, and counts units.',
  )
  const published = await responseJSON(await check(path, 200, {}), 'Public property detail')
  assert.ok(published.id === property.id, 'An active property is readable without a session.')
  for (const [index, [relation]] of details.entries()) {
    const rows = await responseJSON(
      await check(`${path}/${relation}`, 200, {}),
      'Read public property details',
    )
    assert.ok(
      rows.length === 1 && rows[0].id === children[index].id,
      'Publication exposes the stored details.',
    )
  }

  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 404, {})
  for (const [relation] of details) await check(`${path}/${relation}`, 404, {})
}
