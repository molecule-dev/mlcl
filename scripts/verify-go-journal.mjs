/** HTTP contract for private Go journal entries and exports. */
import assert from 'node:assert/strict'

export async function verifyJournalAccess(
  request,
  responseJSON,
  ownerAuth,
  otherAuth,
  otherID,
  label,
) {
  const root = '/journal'
  const entries = `${root}/entries`
  const input = {
    title: `${label} journal, "private"`,
    body: 'go first\n\nprivate line',
    mood: 'radiant',
    tags: ['go-review'],
    user_id: otherID,
  }
  const check = async (path, status, headers = ownerAuth, method = 'GET', body) => {
    const response = await request(path, { method, headers, body })
    assert.equal(response.status, status, `Unexpected status for a ${method} journal probe.`)
    return response
  }
  await check(entries, 401, {})
  await check(`${root}/streak`, 401, {})
  await check(`${root}/export/json`, 401, {})
  await check(entries, 400, ownerAuth, 'POST', { ...input, body: '' })

  const created = await responseJSON(
    await check(entries, 201, ownerAuth, 'POST', input),
    'Create owned journal entry',
  )
  assert.ok(
    created.id &&
      Number.isFinite(Date.parse(created.date)) &&
      created.title === input.title &&
      created.body === input.body &&
      created.preview === 'go first private line' &&
      created.mood === input.mood &&
      created.word_count === 4 &&
      created.tags?.[0] === input.tags[0],
    'Journal creation keeps the private body, normalized preview, mood, tags, and word count.',
  )
  const path = `${entries}/${encodeURIComponent(created.id)}`
  await check(path, 404, otherAuth)
  await check(path, 404, otherAuth, 'PUT', { title: 'go foreign edit' })
  await check(path, 404, otherAuth, 'DELETE')
  const detail = await responseJSON(await check(path, 200), 'Owner journal entry')
  assert.ok(detail.id === created.id && detail.body === input.body, 'The owner reads the entry.')
  const list = await responseJSON(await check(`${entries}?limit=1`, 200), 'Owner journal list')
  assert.ok(
    Array.isArray(list) && list.length === 1 && list[0].id === created.id,
    'The owner lists the entry.',
  )
  const otherList = await responseJSON(
    await check(entries, 200, otherAuth),
    'Isolated journal list',
  )
  assert.ok(Array.isArray(otherList) && otherList.length === 0, 'Journal lists stay owner scoped.')

  const updatedBody = 'go updated\n"private" note'
  const patch = { body: updatedBody, mood: 'good', tags: [] }
  const edited = await responseJSON(
    await check(path, 200, ownerAuth, 'PUT', patch),
    'Edit owned journal entry',
  )
  assert.ok(
    edited.body === updatedBody &&
      edited.title === input.title &&
      edited.date === created.date &&
      edited.mood === patch.mood &&
      edited.tags?.length === 0 &&
      edited.word_count === 4,
    'Journal edits preserve the date and title, update mood, and clear tags.',
  )
  const streak = await responseJSON(await check(`${root}/streak`, 200), 'Owner journal streak')
  const otherStreak = await responseJSON(
    await check(`${root}/streak`, 200, otherAuth),
    'Other account journal streak',
  )
  assert.ok(streak.streak === 1 && otherStreak.streak === 0, 'Journal streaks stay owner scoped.')

  await check(`${root}/export/pdf`, 400)
  const exports = {
    json: 'application/json',
    csv: 'text/csv',
    txt: 'text/plain',
  }
  for (const [format, contentType] of Object.entries(exports)) {
    const file = await check(`${root}/export/${format}`, 200)
    const filename = new RegExp(`^attachment; filename="journal-\\d{4}-\\d{2}-\\d{2}\\.${format}"$`)
    assert.ok(
      filename.test(file.headers.get('content-disposition')) &&
        file.headers.get('content-type') === `${contentType}; charset=utf-8` &&
        file.headers.get('cache-control') === 'no-store',
      'Journal downloads specify the private attachment format.',
    )
    if (format === 'json') {
      const data = await responseJSON(file, 'Journal JSON download')
      assert.ok(
        Number.isFinite(Date.parse(data.exported_at)) &&
          data.records?.length === 1 &&
          data.records[0].id === created.id &&
          data.records[0].body === updatedBody,
        'Journal JSON export includes the updated owned entry.',
      )
    } else {
      const contents = await file.text()
      assert.ok(
        format === 'csv'
          ? contents.includes('"go updated\n""private"" note"')
          : contents.includes(updatedBody),
        'Journal text downloads preserve the multiline body.',
      )
    }
  }
  const otherExport = await responseJSON(
    await check(`${root}/export/json`, 200, otherAuth),
    'Other account journal export',
  )
  assert.ok(otherExport.records?.length === 0, 'Journal exports stay owner scoped.')
  await check(path, 204, ownerAuth, 'DELETE')
  await check(path, 404)
}
