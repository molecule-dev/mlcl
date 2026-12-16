/** Exercise both Go backend selectors through the real create command. */
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Create from '../create.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('create Go backend selectors', () => {
  let scratch: string

  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-create-go-backend-'))
  })

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  async function create(
    name: string,
    ...flags: string[]
  ): Promise<{ root: string; result: unknown }> {
    const root = join(scratch, name)
    const config = await Config.load(MLCL_ROOT)
    const command = new Create([root, '--skip-install', '--no-verify', '--json', ...flags], config)
    const log = vi.spyOn(command, 'log').mockImplementation(() => undefined)
    await command.run()
    return { root, result: JSON.parse(String(log.mock.calls[0]?.[0])) }
  }

  it.each([['--backend'], ['--language']])('creates a standalone API with %s go', async (flag) => {
    const { root, result } = await create('go-api', flag, 'go')
    expect(result).toMatchObject({ ok: true, type: 'api', language: 'go', backend: 'go' })
    expect(await readFile(join(root, 'go.mod'), 'utf8')).toContain(
      'github.com/molecule-dev/molecule/go',
    )
    expect(existsSync(join(root, 'molecule.go.json'))).toBe(true)
  })

  it('creates a Go API with a React app through --backend=go', { timeout: 90_000 }, async () => {
    const { root, result } = await create('go-full-stack', '--type', 'full-stack', '--backend=go')
    expect(result).toMatchObject({
      ok: true,
      type: 'full-stack',
      framework: 'react',
      backend: 'go',
    })
    expect(existsSync(join(root, 'api', 'molecule.go.json'))).toBe(true)
    expect(existsSync(join(root, 'app', 'package.json'))).toBe(true)
    expect(existsSync(join(root, 'app', 'src', 'pages', 'Login.tsx'))).toBe(true)
  })

  it('refuses conflicting selectors before writing files', async () => {
    await expect(
      create('go-conflict', '--backend', 'go', '--language', 'typescript'),
    ).rejects.toThrow('--backend and --language must select the same backend.')
    expect(existsSync(join(scratch, 'go-conflict'))).toBe(false)
  })

  it('uses the same Go API contract validation for the alias', async () => {
    await expect(
      create('go-contract', '--backend', 'go', '--api-contract', 'unknown.json'),
    ).rejects.toThrow('The Go scaffold configures its own API contract.')
    expect(existsSync(join(scratch, 'go-contract'))).toBe(false)
  })
})
