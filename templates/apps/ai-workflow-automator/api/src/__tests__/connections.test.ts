/**
 * Integrations catalog tests for GET /connections.
 *
 * The AI entry reflects the bonded chat provider, not a hard-coded vendor:
 * "connected" means a provider is bonded (the bond brings its own key),
 * "available" means none is, and no listed integration is named after a
 * vendor — swapping the AI bond must not require editing this handler.
 *
 * The router runs on a real (ephemeral) Express server; the AI bond accessor
 * and auth are mocked.
 */

import type { Server } from 'node:http'

import express, { type NextFunction, type Request, type Response } from 'express'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const aiMock = vi.hoisted(() => ({
  hasProvider: vi.fn((): boolean => true),
}))

vi.mock('@molecule/api-ai', () => ({
  hasProvider: aiMock.hasProvider,
}))

vi.mock('@molecule/api-resource-user', () => ({
  authorizers: {
    auth: () => (req: Request, res: Response, next: NextFunction) => {
      res.locals.session = { userId: req.header('x-test-user') ?? 'user-1' }
      next()
    },
  },
}))

import connectionsRouter from '../handlers/connections.js'

interface IntegrationView {
  id: string
  name: string
  category: string
  status: string
}

let server: Server
let baseUrl: string

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use('/connections', connectionsRouter)
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      baseUrl = `http://127.0.0.1:${String(port)}`
      resolve()
    })
  })
})

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => resolve())
  })
})

beforeEach(() => {
  aiMock.hasProvider.mockReturnValue(true)
})

async function fetchCatalog(): Promise<{ data: IntegrationView[] }> {
  const res = await fetch(`${baseUrl}/connections/`)
  expect(res.status).toBe(200)
  return (await res.json()) as { data: IntegrationView[] }
}

describe('connections handler', () => {
  it('marks the AI integration connected when a provider is bonded', async () => {
    aiMock.hasProvider.mockReturnValue(true)
    const body = await fetchCatalog()
    const ai = body.data.find((item) => item.id === 'ai')
    expect(ai?.status).toBe('connected')
  })

  it('marks the AI integration available when nothing is bonded', async () => {
    aiMock.hasProvider.mockReturnValue(false)
    const body = await fetchCatalog()
    const ai = body.data.find((item) => item.id === 'ai')
    expect(ai?.status).toBe('available')
  })

  it('lists no vendor-named AI integration', async () => {
    const body = await fetchCatalog()
    const vendorIds = body.data.filter((item) => item.category === 'AI').map((item) => item.id)
    expect(vendorIds).toEqual(['ai'])
  })
})
