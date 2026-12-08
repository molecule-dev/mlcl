/** Verify the authenticated AI model catalog from the generated Go application. */
import assert from 'node:assert/strict'

export async function verifyAIModelCatalogAccess(request, responseJSON, auth) {
  const path = '/ai/models'
  for (const headers of [{}, { authorization: 'Bearer go-invalid-catalog-session' }]) {
    const denied = await request(path, { headers })
    assert.equal(denied.status, 401, 'The model catalog requires a valid session.')
    const result = await responseJSON(denied, 'Unauthenticated AI model catalog')
    assert.ok(
      result.errorKey === 'resource.error.unauthorized' && !Object.hasOwn(result, 'models'),
      'Unauthenticated responses disclose no models.',
    )
  }

  const response = await request(path, { headers: auth })
  assert.equal(response.status, 200, 'A signed-in user can read the model catalog.')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await responseJSON(response, 'AI model catalog'), { models: [] })
}
