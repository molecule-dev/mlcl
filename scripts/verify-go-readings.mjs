/** HTTP contract for owner-scoped Go readings and UTC aggregates. */
import assert from 'node:assert/strict'
import { URLSearchParams } from 'node:url'

export async function verifyReadingsAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  ownerID,
  label,
) {
  const root = '/readings'
  const metric = 'go-temperature'
  const sensor = `${label}-sensor`
  const input = {
    sensor_id: sensor,
    metric,
    value: 11,
    unit: 'go-degrees',
    recorded_at: '2025-03-30T03:29:59.25+03:00',
    metadata: { source: 'go-synthetic' },
    owner_id: 'go-forged-owner',
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} readings probe.`)
    return response
  }
  const filter = new URLSearchParams({
    sensor_id: sensor,
    metric,
    from: '2025-03-30T03:27:00+03:00',
    to: '2025-03-30T00:30:00Z',
  })
  const rawPath = `${root}?${filter}`
  const point = (value, recordedAt, sensorID = sensor) => ({
    sensor_id: sensorID,
    metric,
    value,
    recorded_at: recordedAt,
  })
  await check(root, 401, {})
  await check(root, 401, {}, 'POST', input)
  await check(`${root}/bulk`, 401, {}, 'POST', { readings: [input] })
  await check(`${root}/bulk`, 400, ownerAuth, 'POST', {
    readings: [input, { ...input, metric: '' }],
  })
  const unchanged = await responseJSON(await check(rawPath, 200), 'Readings after failed bulk')
  assert.ok(
    Array.isArray(unchanged) && unchanged.length === 0,
    'A rejected reading batch did not persist its valid prefix.',
  )
  const created = await responseJSON(
    await check(root, 201, ownerAuth, 'POST', input),
    'Create owner reading',
  )
  assert.ok(
    created.id &&
      created.owner_id === ownerID &&
      created.sensor_id === sensor &&
      created.metric === metric &&
      created.value === input.value &&
      created.unit === input.unit &&
      created.recorded_at === '2025-03-30T00:29:59.250Z' &&
      created.metadata?.source === input.metadata.source,
    'The reading keeps submitted data and uses the authenticated owner.',
  )
  const boundary = '2025-03-30T00:27:00Z'
  const nextBucket = '2025-03-30T00:30:00Z'
  const secondSensor = `${label}-secondary`
  const inserted = await responseJSON(
    await check(`${root}/bulk`, 201, ownerAuth, 'POST', {
      readings: [
        point(-3, boundary),
        point(21, nextBucket),
        point(2, '2025-03-30T00:28:00Z', secondSensor),
      ],
    }),
    'Bulk readings insert',
  )
  assert.ok(inserted.inserted === 3, 'Bulk insertion reports the committed entries.')
  await check(root, 201, otherAuth, 'POST', point(1000, boundary))

  const raw = await responseJSON(await check(rawPath, 200), 'Owner raw readings')
  assert.ok(
    Array.isArray(raw) &&
      raw.length === 3 &&
      raw[0].value === -3 &&
      raw[1].value === 11 &&
      raw[2].value === 21 &&
      raw.every((reading) => !('owner_id' in reading) && !('metadata' in reading)),
    'Inclusive raw filters retain chronological order and return point fields only.',
  )
  const otherRaw = await responseJSON(await check(rawPath, 200, otherAuth), 'Other raw readings')
  assert.ok(
    otherRaw.length === 1 && otherRaw[0].value === 1000,
    'Other accounts read their own measurements for the same sensor and metric.',
  )

  filter.set('granularity', '5min')
  const binned = await responseJSON(
    await check(`${root}?${filter}`, 200),
    'Five-minute owner aggregates',
  )
  assert.ok(
    binned.length === 2 &&
      binned[0].bucket_at === '2025-03-30T00:25:00.000Z' &&
      binned[0].count === 2 &&
      binned[0].min === -3 &&
      binned[0].max === 11 &&
      binned[0].sum === 8 &&
      binned[0].avg === 4 &&
      binned[1].bucket_at === '2025-03-30T00:30:00.000Z' &&
      binned[1].count === 1 &&
      binned[1].avg === 21,
    'UTC bucket boundaries, statistics, and account scope match the persisted series.',
  )
  const daily = new URLSearchParams({
    sensor_id: secondSensor,
    metric,
    granularity: 'day',
    limit: '1',
  })
  const byDay = await responseJSON(await check(`${root}?${daily}`, 200), 'Owner daily aggregate')
  assert.ok(
    byDay.length === 1 &&
      byDay[0].bucket_at === '2025-03-30T00:00:00.000Z' &&
      byDay[0].sensor_id === secondSensor &&
      byDay[0].sum === 2,
    'Daily aggregates group by sensor.',
  )
  await check(`${root}?granularity=year`, 400)
  await check(`${root}?limit=1.25`, 400)
}
