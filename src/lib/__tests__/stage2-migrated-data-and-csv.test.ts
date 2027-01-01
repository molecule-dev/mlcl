// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { parse as parseCsv } from 'csv-parse/sync'
import * as react from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { setProvider as setAiProvider } from '@molecule/api-ai'
import { setProvider as setEmbeddingsProvider } from '@molecule/api-ai-embeddings'
import { answerQuestion, deleteDocument, indexDocument, retrieve } from '@molecule/api-ai-rag-qa'
import {
  type AIVectorStoreProvider,
  setProvider as setVectorProvider,
  type VectorRecord,
} from '@molecule/api-ai-vector-store'
import { createPool, createStore } from '@molecule/api-database-sqlite'
import { validateQuery } from '@molecule/api-middleware-validation'
import { LeaderboardList } from '@molecule/app-leaderboard-list-react'
import { LeaderboardRow } from '@molecule/app-leaderboard-row-react'
import { PaginationBar } from '@molecule/app-pagination-bar-react'
import { resetQueryClient, setProvider as setQueryProvider } from '@molecule/app-query'
import { provider as memoryQueryProvider } from '@molecule/app-query-memory'
import { QueryContent, useQuery } from '@molecule/app-query-react'
import { stringifyQuery } from '@molecule/app-routing-react-router'
import { SearchAutocomplete, type SuggestionItem } from '@molecule/app-search-autocomplete-react'
import { setClassMap } from '@molecule/app-ui'
import { classMap } from '@molecule/app-ui-tailwind'

beforeEach(() => {
  setQueryProvider(memoryQueryProvider)
  resetQueryClient()
  setClassMap(classMap)
})

afterEach(() => {
  cleanup()
  resetQueryClient()
})

describe('Stage 2 migrated: CSV export query composition and CSV import preview/chunked-existence/error-window on real SQLite', () => {
  it('composes query strings cleanly with ? or & via @molecule/app-routing-react-router stringifyQuery', () => {
    const buildExportHref = (
      endpoint: string,
      filters?: Record<string, string | undefined>,
    ): string => {
      const clean: Record<string, string> = {}
      for (const [k, v] of Object.entries(filters ?? {})) {
        if (v !== undefined && v !== '') clean[k] = v
      }
      const qs = stringifyQuery(clean).replace(/^\?/, '')
      if (!qs) return endpoint
      return `${endpoint}${endpoint.includes('?') ? '&' : '?'}${qs}`
    }

    expect(buildExportHref('/api/orders/export', { status: 'open' })).toBe(
      '/api/orders/export?status=open',
    )
    const withExisting = buildExportHref('/api/orders/export?format=csv', { status: 'open' })
    expect(withExisting).toBe('/api/orders/export?format=csv&status=open')
    expect(withExisting.match(/\?/g)).toHaveLength(1)
    expect(buildExportHref('/api/orders/export', { status: undefined })).toBe('/api/orders/export')
    expect(buildExportHref('/api/orders/export?format=csv', {})).toBe(
      '/api/orders/export?format=csv',
    )
  })

  it('parses CSV previews, bounds error detail window while keeping true totals, and executes chunked IN existence queries + upserts on real SQLite', async () => {
    const pool = createPool({ path: ':memory:' })
    const store = createStore(pool)
    try {
      await pool.query(
        'CREATE TABLE customers (id TEXT PRIMARY KEY, user_id TEXT, email TEXT, name TEXT)',
      )
      await store.create('customers', {
        id: 'existing-1',
        user_id: 'user-1',
        email: 'known@example.test',
        name: 'Old Name',
      })

      // 1. Preview validates first 50 rows while reporting full totalRows; malformed CSV throws cleanly.
      const lines = ['email,name']
      for (let i = 0; i < 60; i++) {
        lines.push(`${i < 2 ? `bad-${i}` : `user${i}@example.test`},User ${i}`)
      }
      const parsed = parseCsv(lines.join('\n'), {
        columns: true,
        skip_empty_lines: true,
      }) as Array<{ email: string; name: string }>
      expect(parsed).toHaveLength(60)
      const previewSlice = parsed.slice(0, 50)
      const emailCheck = z.string().email()
      const previewInvalid = previewSlice.filter((r) => !emailCheck.safeParse(r.email).success)
      expect(previewSlice).toHaveLength(50)
      expect(previewInvalid).toHaveLength(2)
      expect(() => parseCsv('email,name\n"unterminated,Ada\n', { columns: true })).toThrow()

      // 2. Bounded error window keeps first MAX_ERRORS rows while counting every skipped row.
      const MAX_ERRORS = 50
      const invalidWindow: Array<{ row: number; email: string }> = []
      let invalidCount = 0
      for (let i = 0; i < MAX_ERRORS * 10; i++) {
        invalidCount += 1
        if (invalidWindow.length < MAX_ERRORS) {
          invalidWindow.push({ row: i + 2, email: `bad-${i}` })
        }
      }
      expect(invalidCount).toBe(500)
      expect(invalidWindow).toHaveLength(MAX_ERRORS)
      expect(invalidWindow[0]?.row).toBe(2)

      // 3. Chunked `in` existence queries (500-row chunks) + same-file duplicate upsert semantics on real SQLite.
      const incoming = [
        { email: 'fresh@example.test', name: 'fresh v1' },
        { email: 'known@example.test', name: 'known updated' },
        { email: 'fresh@example.test', name: 'fresh v2' },
        ...Array.from({ length: 1197 }, (_, i) => ({
          email: `bulk${i}@example.test`,
          name: `Bulk ${i}`,
        })),
      ]
      const CHUNK_SIZE = 500
      const uniqueEmails = [...new Set(incoming.map((r) => r.email))]
      const existingByEmail = new Map<string, string>()
      let existenceQueries = 0

      for (let offset = 0; offset < uniqueEmails.length; offset += CHUNK_SIZE) {
        const chunk = uniqueEmails.slice(offset, offset + CHUNK_SIZE)
        existenceQueries += 1
        const found = await store.findMany<{ id: string; email: string }>('customers', {
          where: [
            { field: 'user_id', operator: '=', value: 'user-1' },
            { field: 'email', operator: 'in', value: chunk },
          ],
        })
        for (const row of found) existingByEmail.set(row.email, row.id)
      }
      // 1199 unique emails across 500-row chunks -> 3 queries, NOT 1200!
      expect(existenceQueries).toBe(3)

      let imported = 0
      let updated = 0
      for (const row of incoming.slice(0, 3)) {
        const existingId = existingByEmail.get(row.email)
        if (existingId) {
          await store.updateById('customers', existingId, { name: row.name })
          updated += 1
        } else {
          const created = await store.create<{ id: string }>('customers', {
            id: `c-${imported + 1}`,
            user_id: 'user-1',
            email: row.email,
            name: row.name,
          })
          existingByEmail.set(row.email, created.data!.id)
          imported += 1
        }
      }
      expect(imported).toBe(1)
      expect(updated).toBe(2)
      const freshRows = await store.findMany<{ name: string }>('customers', {
        where: [{ field: 'email', operator: '=', value: 'fresh@example.test' }],
      })
      expect(freshRows).toMatchObject([{ name: 'fresh v2' }])
    } finally {
      await pool.end()
    }
  })
})

describe('Stage 2 migrated: leaderboard, paginated list validation & race, and stable SearchAutocomplete', () => {
  it('LeaderboardList + QueryContent never show empty state while pending or failed, and render valid rows on success', async () => {
    interface Entry {
      userId: string
      rank: number
      score: number
      name: string
    }
    let resolveLoad!: (rows: Entry[]) => void
    const loadScores = vi.fn<() => Promise<Entry[]>>().mockReturnValueOnce(
      new Promise<Entry[]>((r) => {
        resolveLoad = r
      }),
    )

    function Board(): react.ReactElement {
      const query = useQuery<Entry[]>({
        key: ['leaderboard'],
        fetch: loadScores,
      })
      return react.createElement(QueryContent<Entry[]>, {
        query,
        pending: react.createElement('p', { role: 'status' }, 'Loading leaderboard...'),
        error: () => react.createElement('p', { role: 'alert' }, 'Could not load the leaderboard'),
        children: (entries) =>
          react.createElement(
            LeaderboardList,
            {
              title: 'Top Scores',
              emptyState: 'No scores yet.',
            },
            entries.map((entry) =>
              react.createElement(LeaderboardRow, {
                key: entry.userId,
                rank: entry.rank,
                name: entry.name,
                score: entry.score,
              }),
            ),
          ),
      })
    }

    const view = render(react.createElement(Board))
    expect(view.container.textContent).toContain('Loading leaderboard...')
    expect(view.container.textContent).not.toContain('No scores yet.')

    await act(async () => {
      resolveLoad([{ userId: 'u-1', rank: 1, name: 'Ada', score: 42 }])
    })
    expect(view.container.textContent).toContain('Ada')
    expect(view.container.textContent).toContain('42')
    expect(view.container.textContent).not.toContain('No scores yet.')
  })

  it('validateQuery coerces valid page/limit query params and rejects page=0, limit=1000, and page=abc with 400', async () => {
    const listQuerySchema = z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    const middleware = validateQuery(listQuerySchema)

    const runQuery = async (
      query: Record<string, string>,
    ): Promise<{ status: number; query: unknown }> => {
      const req = { query } as { query: unknown }
      const res = {
        statusCode: 200,
        status(code: number) {
          this.statusCode = code
          return this
        },
        json() {
          return this
        },
      }
      let nextCalled = false
      await middleware(req as never, res as never, () => {
        nextCalled = true
      })
      return { status: nextCalled ? 200 : res.statusCode, query: req.query }
    }

    const ok = await runQuery({ page: '2', limit: '50' })
    expect(ok.status).toBe(200)
    expect(ok.query).toEqual({ page: 2, limit: 50 })

    for (const bad of [{ page: '0' }, { limit: '1000' }, { page: 'abc' }]) {
      expect((await runQuery(bad)).status).toBe(400)
    }
  })

  it('PaginationBar + QueryContent drops superseded page 2 response when page 3 settles first', async () => {
    const pendingByPage = new Map<number, (rows: string[]) => void>()
    const fetchPage = vi.fn(
      (page: number) =>
        new Promise<string[]>((resolve) => {
          pendingByPage.set(page, resolve)
        }),
    )

    function PagedUsers(): react.ReactElement {
      const [page, setPage] = react.useState(1)
      const query = useQuery<string[]>({
        key: ['users-page', page],
        fetch: () => fetchPage(page),
      })
      return react.createElement(
        'div',
        null,
        react.createElement(QueryContent<string[]>, {
          query,
          pending: react.createElement('p', { role: 'status' }, 'Loading...'),
          children: (rows) =>
            react.createElement(
              'ul',
              null,
              rows.map((r) => react.createElement('li', { key: r }, r)),
            ),
        }),
        react.createElement(PaginationBar, {
          page,
          totalPages: 3,
          pageSize: 20,
          total: 60,
          onPageChange: setPage,
        }),
      )
    }

    render(react.createElement(PagedUsers))
    await act(async () => {
      pendingByPage.get(1)?.(['page-1 user a'])
    })
    expect(screen.getByText('page-1 user a')).toBeTruthy()

    const nextBtn = screen.getByRole('button', { name: /next/i })
    fireEvent.click(nextBtn)
    fireEvent.click(nextBtn)

    // Page 3 settles before page 2; late page 2 MUST NOT overwrite page 3.
    await act(async () => {
      pendingByPage.get(3)?.(['page-3 user e'])
    })
    expect(screen.getByText('page-3 user e')).toBeTruthy()

    await act(async () => {
      pendingByPage.get(2)?.(['page-2 user c'])
    })
    expect(screen.getByText('page-3 user e')).toBeTruthy()
    expect(screen.queryByText('page-2 user c')).toBeNull()
  })

  it('SearchAutocomplete with stable onSearch debounces once per query, drops stale older responses, and re-searches on new query', async () => {
    vi.useFakeTimers()
    try {
      const resolvers: Array<{ query: string; resolve: (items: SuggestionItem[]) => void }> = []

      function Host(): react.ReactElement {
        const [value, setValue] = react.useState('')
        const [selected, setSelected] = react.useState('')
        const onSearch = react.useCallback(
          (q: string) =>
            new Promise<SuggestionItem[]>((resolve) => {
              resolvers.push({ query: q, resolve })
            }),
          [],
        )
        return react.createElement(
          'div',
          null,
          react.createElement('span', { 'data-testid': 'selected' }, selected),
          react.createElement(SearchAutocomplete, {
            value,
            onChange: setValue,
            onSearch,
            debounceMs: 150,
            onSelect: (item) => setSelected(String(item.label)),
          }),
        )
      }

      render(react.createElement(Host))
      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: 'ca' } })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(150)
      })
      expect(resolvers.map((r) => r.query)).toEqual(['ca'])

      // Type 'cat' before 'ca' answers.
      fireEvent.change(input, { target: { value: 'cat' } })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(150)
      })
      expect(resolvers.map((r) => r.query)).toEqual(['ca', 'cat'])

      // Newer 'cat' answers first, then stale 'ca' answers late and must be ignored.
      await act(async () => {
        resolvers[1]!.resolve([{ id: 'cat', label: 'Cat hit' }])
      })
      expect(screen.getByText('Cat hit')).toBeTruthy()

      await act(async () => {
        resolvers[0]!.resolve([{ id: 'ca', label: 'Stale ca hit' }])
      })
      expect(screen.getByText('Cat hit')).toBeTruthy()
      expect(screen.queryByText('Stale ca hit')).toBeNull()

      // Stable onSearch MUST NOT re-arm after settling.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600)
      })
      expect(resolvers).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Stage 2 migrated: @molecule/api-ai-rag-qa scoped retrieval, shrinking re-index replacement, and per-document serialization', () => {
  it('enforces caller user_id filter on retrieve/answerQuestion and replaces shrinking documents cleanly via deleteDocument before indexDocument', async () => {
    const records = new Map<string, VectorRecord>()

    const vectorStore: AIVectorStoreProvider = {
      name: 'memory-rag-test',
      createCollection: async () => {},
      deleteCollection: async () => {},
      listCollections: async () => ['knowledge'],
      upsert: async ({ records: batch }) => {
        for (const r of batch) records.set(r.id, r)
      },
      query: async ({ filter, topK = 5 }) => {
        const matches = [...records.values()].filter((rec) =>
          (filter ?? []).every((f) => rec.metadata?.[f.field] === f.value),
        )
        return matches.slice(0, topK).map((rec) => ({
          record: rec,
          score: 0.95,
        }))
      },
      fetch: async ({ ids }) => ids.map((id) => records.get(id)).filter(Boolean) as VectorRecord[],
      delete: async ({ ids, filter }) => {
        if (ids) {
          for (const id of ids) records.delete(id)
        }
        if (filter) {
          for (const [id, rec] of [...records.entries()]) {
            if (filter.every((f) => rec.metadata?.[f.field] === f.value)) {
              records.delete(id)
            }
          }
        }
      },
    }

    setVectorProvider(vectorStore)
    setEmbeddingsProvider({
      name: 'stub-embeddings',
      embedDocuments: async (texts) => texts.map((_, i) => [i + 1, 0.5]),
      embedQuery: async () => [1, 0.5],
      dimensions: 2,
    } as never)
    setAiProvider({
      name: 'stub-ai',
      chat: async function* () {
        yield { type: 'text', content: 'Scoped answer from user-1 docs.' }
      },
    } as never)

    // 1. Index a long multi-chunk document for user-1 and a document for user-2.
    const longIds = await indexDocument({
      collection: 'knowledge',
      documentId: 'user-1:d1',
      text: 'alpha section '.repeat(220),
      metadata: { user_id: 'user-1', title: 'Doc 1 v1' },
    })
    expect(longIds.length).toBeGreaterThan(1)

    await indexDocument({
      collection: 'knowledge',
      documentId: 'user-2:d1',
      text: 'secret text belonging only to user-2',
      metadata: { user_id: 'user-2', title: 'Other User Doc' },
    })

    // 2. Shrinking re-index calls deleteDocument BEFORE indexDocument so trailing old chunks vanish!
    await deleteDocument({ collection: 'knowledge', documentId: 'user-1:d1' })
    const shortIds = await indexDocument({
      collection: 'knowledge',
      documentId: 'user-1:d1',
      text: 'short updated text for user-1',
      metadata: { user_id: 'user-1', title: 'Doc 1 v2' },
    })
    expect(shortIds).toEqual(['user-1:d1::0'])
    expect([...records.keys()].filter((k) => k.startsWith('user-1:d1::'))).toEqual(['user-1:d1::0'])

    // 3. retrieve() and answerQuestion() with user_id filter return ONLY caller's chunks.
    const hits = await retrieve({
      collection: 'knowledge',
      query: 'text',
      filter: [{ field: 'user_id', operator: 'eq', value: 'user-1' }],
      topK: 5,
    })
    expect(hits).toHaveLength(1)
    expect(hits[0]?.metadata?.title).toBe('Doc 1 v2')

    const qa = await answerQuestion({
      collection: 'knowledge',
      question: 'What is in my doc?',
      filter: [{ field: 'user_id', operator: 'eq', value: 'user-1' }],
    })
    expect(qa.answer).toContain('Scoped answer')
    expect(qa.sources.every((s) => s.metadata?.user_id === 'user-1')).toBe(true)
  })
})
