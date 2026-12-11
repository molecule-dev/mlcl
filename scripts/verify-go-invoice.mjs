/** Verify invoice ownership, calculated totals, and payment records in the generated Go API. */
import assert from 'node:assert/strict'
import { URLSearchParams } from 'node:url'

export async function verifyInvoiceAccess(
  request,
  responseJSON,
  owner,
  outsider,
  ownerID,
  otherID,
  label,
) {
  const invoices = '/invoices'
  const input = {
    client_id: `${label}-client`,
    items: [{ description: `${label}-line`, quantity: 3.5, unit_price: 10.11 }],
    tax_rate: 10,
    user_id: otherID,
    amount_paid: 9000,
  }
  const check = async (path, status, headers = owner, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} invoice probe.`)
    return response
  }

  await check(invoices, 401, {})
  await check(invoices, 400, owner, 'POST', { ...input, due_date: '2027-02-30' })
  const invoice = await responseJSON(
    await check(invoices, 201, owner, 'POST', input),
    'Draft invoice',
  )
  assert.ok(invoice.id && invoice.user_id === ownerID)
  assert.match(invoice.number, /^INV-\d{4}-\d{4,}$/)
  assert.equal(invoice.status, 'draft')
  assert.equal(invoice.currency, 'USD')
  assert.equal(invoice.subtotal, 35.39)
  assert.equal(invoice.tax_amount, 3.54)
  assert.equal(invoice.total, 38.93)
  assert.equal(invoice.amount_paid, 0)

  const detail = `${invoices}/${invoice.id}`
  const payments = `${detail}/payment`
  await check(detail, 404, outsider)
  await check(detail, 404, outsider, 'PUT', { status: 'paid' })
  await check(payments, 404, outsider, 'POST', { amount: 5 })
  await check(payments, 400, owner, 'POST', { amount: 0 })
  const partial = await responseJSON(
    await check(payments, 200, owner, 'POST', { amount: 10 }),
    'Partially paid invoice',
  )
  assert.equal(partial.status, 'partial')
  assert.equal(partial.amount_paid, 10)
  assert.equal(partial.paid_at, null)
  const paid = await responseJSON(
    await check(payments, 200, owner, 'POST', { amount: 28.93 }),
    'Paid invoice',
  )
  assert.ok(paid.status === 'paid' && paid.paid_at)
  assert.equal(paid.amount_paid, paid.total)

  const filter = new URLSearchParams({
    client_id: input.client_id,
    status: 'paid',
    page: '1',
    limit: '1',
  })
  const listing = await responseJSON(await check(`${invoices}?${filter}`, 200), 'Owner invoices')
  assert.deepEqual(
    listing.data.map(({ id }) => id),
    [invoice.id],
  )
  assert.equal(listing.total, 1)
  assert.equal(listing.page, 1)
  assert.equal(listing.limit, 1)
  const separate = await responseJSON(
    await check(`${invoices}?${filter}`, 200, outsider),
    'Separate invoice list',
  )
  assert.equal(separate.total, 0)
  assert.deepEqual(separate.data, [])
  await check(detail, 204, owner, 'DELETE')
  await check(detail, 404)
}
