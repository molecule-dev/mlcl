/** Browser contract for commerce and status routes with the scaffold's empty grants. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyCommerceAccess(request, responseJSON, auth, otherAuth, label) {
  const name = `go-commerce-${label}`
  const missing = randomUUID()
  const check = async (path, status, description, options) => {
    const response = await request(path, options)
    assert.equal(response.status, status, description)
    return response
  }
  const read = async (path, description, headers) =>
    responseJSON(await check(path, 200, description, { headers }), description)
  const errorKey = async (response, expected, description) => {
    assert.ok((await responseJSON(response, description)).errorKey === expected, description)
  }
  for (const [path, body, key] of [
    ['/status/services', { name, url: 'https://go-status.example.test' }, 'status.error.forbidden'],
    ['/products', { name, price: 1800, status: 'active' }, 'product.error.forbidden'],
    [
      '/subscribers',
      { channel: 'email', address: `${name}@example.test`, topic: name },
      'subscriber.error.forbidden',
    ],
  ]) {
    await check(path, 401, 'Anonymous management writes require a session.', {
      method: 'POST',
      body,
    })
    const denied = await check(path, 403, 'A signed-in account needs a management grant.', {
      method: 'POST',
      headers: auth,
      body,
    })
    await errorKey(denied, key, 'Management returns its resource-specific forbidden error.')
  }
  await check('/subscribers', 401, 'The subscriber list requires authentication.')
  await check('/subscribers', 403, 'A second account cannot list subscribers without a grant.', {
    headers: otherAuth,
  })
  const invalid = await check(
    `/subscribers/confirm/${name}`,
    404,
    'An invalid confirmation fails without authentication.',
  )
  assert.ok(
    invalid.headers.get('cache-control') === 'no-store' &&
      invalid.headers.get('referrer-policy') === 'no-referrer',
    'Subscriber confirmation responses protect the URL capability.',
  )

  const overview = await read('/status', 'Public status overview')
  assert.ok(
    overview.status === 'operational' &&
      Array.isArray(overview.services) &&
      Number.isFinite(Date.parse(overview.checkedAt)),
    'The default status overview provides its health and check time.',
  )
  const services = await read('/status/services', 'Public status services')
  assert.ok(
    Array.isArray(services) && services.every((service) => service.name !== name),
    'Anonymous readers can list status services, but the denied write did not create one.',
  )
  const products = await read('/products?status=active&page=1&perPage=2', 'Public product catalog')
  assert.ok(
    products.page === 1 &&
      products.perPage === 2 &&
      Array.isArray(products.data) &&
      products.data.every((product) => product.name !== name),
    'Anonymous readers can page the catalog, but the denied write did not create a product.',
  )
  await check(`/status/services/${missing}`, 404, 'An unknown public status service returns 404.')
  await check(`/products/${missing}`, 404, 'An unknown public product returns 404.')

  await check('/cart', 401, 'The cart requires authentication.')
  const forged = { name, price: 0, quantity: 1 }
  const unpriced = await check(
    '/cart/items',
    400,
    'A forged price cannot substitute for a product.',
    { method: 'POST', headers: auth, body: forged },
  )
  await errorKey(
    unpriced,
    'cart.error.itemRequired',
    'A product ID is required regardless of client pricing.',
  )
  const unavailable = await check(
    '/cart/items',
    404,
    'A forged price cannot add an unavailable product.',
    { method: 'POST', headers: auth, body: { ...forged, productId: missing } },
  )
  await errorKey(
    unavailable,
    'cart.error.productNotFound',
    'The cart requires a product from the catalog.',
  )
  const cart = await read('/cart', 'Owner cart', auth)
  const other = await read('/cart', 'Second user cart', otherAuth)
  assert.ok(
    cart.id && other.id && cart.id !== other.id && cart.userId !== other.userId,
    'Both accounts get distinct carts.',
  )
  assert.ok(
    cart.items?.length === 0 && cart.total === 0 && other.items?.length === 0 && other.total === 0,
    'Rejected input leaves both carts empty.',
  )
}
