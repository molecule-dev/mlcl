/** Browser contract for orders with scaffold-default pricing and merchant authorization. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyOrderAccess(request, responseJSON, auth, otherAuth, label) {
  const collection = '/orders'
  const missing = `${collection}/${randomUUID()}`
  const refused = async (path, method, status, key, headers, body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} order probe.`)
    const result = await responseJSON(response, 'Order error response')
    assert.ok(result.errorKey === key, `Order returns ${key}.`)
  }
  const missingOrderRoutes = [
    [missing, 'GET'],
    [`${missing}/history`, 'GET'],
    [`${missing}/status`, 'PUT', { status: 'confirmed' }],
    [`${missing}/cancel`, 'POST'],
    [`${missing}/refund`, 'POST'],
  ]
  for (const [path, method, body] of [
    [collection, 'GET'],
    [collection, 'POST', {}],
    ...missingOrderRoutes,
  ]) {
    await refused(path, method, 401, 'order.error.unauthorized', {}, body)
  }

  await refused(collection, 'POST', 400, 'order.error.itemsRequired', auth, {})
  await refused(collection, 'POST', 400, 'order.error.unknownProduct', auth, {
    items: [{ productId: randomUUID(), name: `go-order-${label}`, price: 0, quantity: 1 }],
  })
  for (const [path, method, body] of missingOrderRoutes) {
    await refused(path, method, 404, 'order.error.notFound', auth, body)
  }

  for (const [path, headers, page, limit] of [
    [collection, auth, 1, 20],
    [`${collection}?page=2&limit=3`, otherAuth, 2, 3],
  ]) {
    const response = await request(path, { headers })
    assert.equal(response.status, 200, 'A signed-in account can list its orders.')
    const result = await responseJSON(response, 'Order list')
    assert.ok(
      Array.isArray(result.data) &&
        result.data.length === 0 &&
        result.total === 0 &&
        result.page === page &&
        result.limit === limit,
      'Rejected writes leave each account with an empty order page.',
    )
  }
}
