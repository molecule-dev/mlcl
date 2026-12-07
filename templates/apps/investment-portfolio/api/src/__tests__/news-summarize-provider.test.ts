import type { AddressInfo } from 'node:net'

import express from 'express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { bond, reset } from '@molecule/api-bond'

// The summary comes from the bonded provider and names no vendor, so swapping
// the bond to another vendor changes nothing else.
//
// The provider here is the real `@molecule/api-ai` registry with a provider
// bonded by name, which is how a bond setup registers one. A guard that looked
// only for a default provider never saw that bond, and every summary was the
// article's opening lines while the suite stayed green.
const chat = vi.fn()
const provider = { name: 'bonded-by-name', chat }

const article = { id: 'a1', content: 'A long market-news article. '.repeat(30) }

vi.mock('@molecule/api-database', () => ({
  findById: vi.fn(async () => article),
  findMany: vi.fn(async () => []),
}))

import newsRouter from '../handlers/news.js'

let port = 0
let server: ReturnType<express.Express['listen']>

const summarize = async (): Promise<{ status: number; body: { summary: string } }> => {
  const res = await fetch(
    `http://127.0.0.1:${port}/news/00000000-0000-0000-0000-000000000000/summarize`,
    { method: 'POST' },
  )
  return { status: res.status, body: (await res.json()) as { summary: string } }
}

beforeAll(async () => {
  const app = express()
  // Every request here is signed in; the anonymous case has its own suite.
  app.use('/news', (_req, res, next) => {
    res.locals.session = { userId: 'u1' }
    next()
  })
  app.use('/news', newsRouter)
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      port = (server.address() as AddressInfo).port
      resolve()
    })
  })
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  chat.mockReset()
  chat.mockImplementation(() =>
    (async function* () {
      yield { type: 'text', content: 'Three short bullet points from the model.' }
    })(),
  )
  // One named bond and no default provider.
  reset()
  bond('ai', 'bonded-by-name', provider)
})

afterEach(() => reset())

describe('POST /news/:id/summarize with the bonded provider', () => {
  it('summarizes with a provider bonded by name, the way a bond setup registers one', async () => {
    const { status, body } = await summarize()
    expect(status).toBe(200)
    expect(chat).toHaveBeenCalledTimes(1)
    expect(body.summary).toBe('Three short bullet points from the model.')
  })

  it('returns the opening lines without calling the model when no provider is bonded', async () => {
    reset()
    const { status, body } = await summarize()
    expect(status).toBe(200)
    expect(chat).not.toHaveBeenCalled()
    expect(body.summary).toBe(article.content.slice(0, 277) + '...')
  })
})
