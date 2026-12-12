/** Browser contract for inventory without a preconfigured stock-management grant. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyInventoryAccess(request, responseJSON, auth, otherAuth, label) {
  const inventory = '/inventory'
  const productId = `go-inventory-${label}`
  const stock = `${inventory}/${encodeURIComponent(productId)}`
  const reservation = `${inventory}/reservations/${randomUUID()}`
  const reserve = { orderId: `go-order-${label}`, quantity: 1 }
  const adjust = { type: 'set', quantity: 12, reason: 'go-scaffold-stocktake' }
  const bulk = { adjustments: [{ productId, ...adjust }] }
  const check = async (path, method, status, headers, body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} inventory probe.`)
    return response
  }
  const error = async (response, expected) => {
    const result = await responseJSON(response, 'Inventory error response')
    assert.ok(result.errorKey === expected, 'Inventory reports the expected resource error key.')
  }
  for (const [path, method, body] of [
    [stock, 'GET'],
    [stock, 'PUT', adjust],
    [`${stock}/reserve`, 'POST', reserve],
    [reservation, 'DELETE'],
    [`${reservation}/confirm`, 'POST'],
    [`${inventory}/alerts`, 'GET'],
    [`${stock}/movements`, 'GET'],
    [`${inventory}/bulk`, 'POST', bulk],
  ]) {
    await check(path, method, 401, {}, body)
  }

  await error(await check(stock, 'PUT', 403, auth, adjust), 'inventory.error.forbidden')
  await error(
    await check(`${inventory}/bulk`, 'POST', 403, otherAuth, bulk),
    'inventory.error.forbidden',
  )
  await error(await check(stock, 'GET', 404, auth), 'inventory.error.stockNotFound')
  await error(
    await check(`${stock}/reserve`, 'POST', 404, auth, reserve),
    'inventory.error.stockNotFound',
  )
  await error(
    await check(`${stock}/reserve`, 'POST', 400, auth, { quantity: 1 }),
    'inventory.error.orderIdRequired',
  )
  await error(
    await check(reservation, 'DELETE', 404, otherAuth),
    'inventory.error.reservationNotFound',
  )
  await error(
    await check(`${reservation}/confirm`, 'POST', 404, auth),
    'inventory.error.reservationNotFound',
  )

  const alerts = await responseJSON(
    await check(`${inventory}/alerts`, 'GET', 200, otherAuth),
    'Inventory alert list',
  )
  assert.ok(
    Array.isArray(alerts) && alerts.every((entry) => entry.productId !== productId),
    'The alert list contains no stock from denied adjustments.',
  )
  const movements = await responseJSON(
    await check(`${stock}/movements`, 'GET', 200, auth),
    'Inventory movement page',
  )
  assert.ok(
    Array.isArray(movements.data) &&
      movements.data.length === 0 &&
      movements.total === 0 &&
      movements.page === 1 &&
      movements.limit === 20,
    'Denied adjustments leave the product movement page empty with default pagination.',
  )
}
