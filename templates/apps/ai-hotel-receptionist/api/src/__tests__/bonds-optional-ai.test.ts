/**
 * The AI key is optional in this template: without it, calls use the scripted
 * receptionist. So the API has to start without a key, and bond a chat provider
 * only when there is one to build it with. Building the OpenAI provider without
 * a key throws, and a provider bonded without one fails every call instead of
 * handing over to the scripted engine.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Every other bond setup from the shared package is a no-op here: they want
// their own keys and services and are not what this suite is about. The OpenAI
// setup stays real, since it is the one that refuses to build without a key.
vi.mock('@molecule/api-bonds-default-express', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [
      name,
      typeof value === 'function' && name !== 'setupAiOpenai' ? vi.fn() : value,
    ]),
  )
})
vi.mock('@molecule/api-secrets', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  resolveAll: vi.fn(),
}))
vi.mock('../handlers/_seed.js', () => ({ seedGlobalPmsIfEmpty: vi.fn() }))
vi.mock('../tiers.js', () => ({ setupEntitlements: vi.fn() }))

import { getProvider } from '@molecule/api-ai'
import { reset } from '@molecule/api-bond'
import { resolveAll } from '@molecule/api-secrets'

import { setupBonds } from '../bonds/index.js'

const ENV = ['OPENAI_API_KEY', 'OPENAI_BASE_URL'] as const
const saved: Partial<Record<(typeof ENV)[number], string | undefined>> = {}

beforeEach(() => {
  reset()
  for (const name of ENV) {
    saved[name] = process.env[name]
    delete process.env[name]
  }
})

afterEach(() => {
  for (const name of ENV) {
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
  }
})

describe('setupBonds', () => {
  it('starts without an AI key and bonds no chat provider, so calls use the scripted engine', async () => {
    await expect(setupBonds()).resolves.toBeUndefined()
    expect(getProvider()).toBeNull()
  })

  it('bonds the chat provider when a key is there', async () => {
    process.env.OPENAI_API_KEY = 'a-key'
    await setupBonds()
    expect(getProvider()).not.toBeNull()
  })

  it('bonds it for a keyless local server too, which the base URL alone configures', async () => {
    process.env.OPENAI_BASE_URL = 'http://localhost:11434/v1'
    await setupBonds()
    expect(getProvider()).not.toBeNull()
  })

  it('resolves the key before the bonds, so a key in the secrets store is seen', async () => {
    await setupBonds()
    expect(vi.mocked(resolveAll)).toHaveBeenCalledWith(expect.arrayContaining(['OPENAI_API_KEY']))
  })
})
