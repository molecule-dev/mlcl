import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { scaffoldNodePinMetadata } from '../scaffold-node-metadata.js'
import { Registry } from '../schema.js'

const registry = Registry.parse({
  version: 1,
  packages: {},
  toolchain: { shared: { 'rust-fixture': '1.0.0' } },
})

describe('scaffold Node metadata refresh', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'rust-node-metadata-'))
  })

  afterEach(async () => {
    vi.unstubAllGlobals()
    await rm(root, { recursive: true, force: true })
  })

  it('retries registry gateway errors and records the exact pin metadata', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ name: 'rust-fixture', version: '1.0.0', engines: { node: '>=24' } }),
      )
    vi.stubGlobal('fetch', fetch)
    await expect(scaffoldNodePinMetadata(registry, root)).resolves.toEqual({
      'rust-fixture@1.0.0': '>=24',
    })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('reports a permanent registry refusal on the first attempt', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('Forbidden', { status: 403 }))
    vi.stubGlobal('fetch', fetch)
    await expect(scaffoldNodePinMetadata(registry, root)).rejects.toThrow('npm HTTP 403')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
