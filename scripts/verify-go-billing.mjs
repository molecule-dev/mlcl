/** Browser contract for the scaffold's optional billing resources with no payment providers. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import semver from 'semver'

const savedCardContractVersion = 'v0.0.0-20261210184501-7a816d0b4115'

export async function verifyBillingAccess(request, responseJSON, auth, otherAuth, label, runtime) {
  const methods = '/me/payment-methods'
  const setup = `${methods}/setup-intent`
  const missing = `${methods}/${randomUUID()}`
  const userUnauthorized = 'resource.error.unauthorized'
  assert.ok(semver.valid(runtime), 'Saved payment-method checks require the Go runtime version.')
  const currentContract = semver.gte(runtime, savedCardContractVersion)
  const methodUnauthorized = currentContract ? userUnauthorized : 'paymentMethod.error.unauthorized'
  const unavailableSetup = currentContract
    ? 'paymentMethod.error.setupIntentFailed'
    : 'config.notConfigured'
  const check = async (path, method, status, headers, body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} billing probe.`)
    return response
  }
  const refused = async (path, method, status, key, headers, body) => {
    const response = await check(path, method, status, headers, body)
    const result = await responseJSON(response, 'Billing error response')
    assert.ok(
      result.errorKey === key &&
        typeof result.error === 'string' &&
        result.error.length > 0 &&
        Object.keys(result).length === 2,
      `Billing returns the two-field error envelope for ${key}.`,
    )
    return response
  }

  for (const [path, method] of [
    [methods, 'GET'],
    [setup, 'POST'],
    [`${missing}/default`, 'PUT'],
    [missing, 'DELETE'],
  ]) {
    const denied = await refused(path, method, 401, methodUnauthorized, {})
    if (currentContract) {
      assert.equal(denied.headers.get('cache-control'), 'no-store')
    }
  }
  const unavailable = await refused(setup, 'POST', 503, unavailableSetup, auth)
  assert.ok(
    unavailable.headers.get('cache-control') === 'no-store' &&
      unavailable.headers.get('referrer-policy') === 'no-referrer',
    'Payment-method setup applies its private response policy even when unconfigured.',
  )
  await refused(`${missing}/default`, 'PUT', 404, 'paymentMethod.error.notFound', auth)
  await refused(missing, 'DELETE', 404, 'paymentMethod.error.notFound', otherAuth)
  for (const headers of [auth, otherAuth]) {
    const response = await check(methods, 'GET', 200, headers)
    const result = await responseJSON(response, 'Saved payment-method list')
    assert.ok(
      Array.isArray(result) && result.length === 0,
      'Each account has an empty saved-method list.',
    )
  }

  const profile = await responseJSON(
    await check('/users/me', 'GET', 200, auth),
    'Billing owner profile',
  )
  assert.ok(
    typeof profile.user?.id === 'string' && profile.user.id.length > 0,
    'Billing uses the signed-in user ID.',
  )
  const owner = `/users/${encodeURIComponent(profile.user.id)}`
  const provider = 'go-unconfigured-provider'
  const unknownPlan = { planKey: `go-billing-${label}` }
  const ownerRoutes = [
    [`${owner}/plan`, 'PATCH', 400, 'user.error.invalidPlan', unknownPlan],
    [`${owner}/verify-payment/${provider}`, 'GET', 503, 'user.payment.verificationNotConfigured'],
    [`${owner}/verify-payment/${provider}`, 'POST', 503, 'user.payment.verificationNotConfigured'],
    [`${owner}/billing-portal/${provider}`, 'POST', 400, 'user.payment.portalNotSupported'],
  ]
  for (const [path, method, status, key, body] of ownerRoutes) {
    await refused(path, method, 401, userUnauthorized, {}, body)
    await refused(path, method, 401, userUnauthorized, otherAuth, body)
    await refused(path, method, status, key, auth, body)
  }
  await refused(
    `/users/payment-notification/${provider}`,
    'POST',
    401,
    'user.payment.verificationNotConfigured',
    {},
  )
}
