/**
 * `mlcl add` of a bundle only the scaffolds choose (`selection: 'scaffold-only'`, such as the
 * flagship templates' Express bond bundle): it requires every provider it wires (45 packages, from
 * Stripe to S3), so the command refuses it by name before writing anything and names the other
 * packages to add. A core the create menu hides (`@molecule/api-config`) and the PWA defaults,
 * which a custom Vite build uses, stay addable.
 *
 * @module
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as prompts from '@clack/prompts'
import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { npmInstall } from '../../lib/npm-install.js'
import Add from '../add.js'

vi.mock('@clack/prompts', async (original) => ({
  ...(await original<typeof prompts>()),
  cancel: vi.fn(),
}))

vi.mock('../../lib/npm-install.js', () => ({
  npmInstall: vi.fn().mockResolvedValue(undefined),
}))

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const EMPTY = '{"name":"x","dependencies":{}}\n'

describe('mlcl add of a bundle only the scaffolds choose', () => {
  let dir: string
  let prevCwd: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-add-scaffold-only-'))
    prevCwd = process.cwd()
    process.chdir(dir)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'package.json'), EMPTY)
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    vi.clearAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  async function add(argv: string[]): Promise<void> {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add([...argv, '--no-install'], config)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    await cmd.run()
  }

  it('refuses the bundle and writes nothing (OLD MUSTFAIL)', async () => {
    await expect(add(['@molecule/api-bonds-default-express'])).rejects.toThrow()
    expect(prompts.cancel).toHaveBeenCalledWith(
      'Only the scaffolds choose @molecule/api-bonds-default-express: naming one installs every provider it wires. Nothing was added. Add the capability you need instead (`npx mlcl search <words>` finds it).',
    )
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(EMPTY)
  })

  it('refuses a versioned bundle beside another package, and names the add for the other (OLD MUSTFAIL)', async () => {
    await expect(
      add(['@molecule/api-server-default-express@1.0.0', '@molecule/api-config']),
    ).rejects.toThrow()
    expect(prompts.cancel).toHaveBeenCalledWith(
      'Only the scaffolds choose @molecule/api-server-default-express: naming one installs every provider it wires. Nothing was added. Run `npx mlcl add @molecule/api-config` for the others.',
    )
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(EMPTY)
  })

  it('counterexample: adds a core the create menu hides', async () => {
    await add(['@molecule/api-config'])
    expect(prompts.cancel).not.toHaveBeenCalled()
    expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dependencies).toHaveProperty(
      '@molecule/api-config',
    )
  })

  it('counterexample: adds the PWA defaults', async () => {
    await add(['@molecule/app-pwa-default'])
    expect(prompts.cancel).not.toHaveBeenCalled()
    expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dependencies).toHaveProperty(
      '@molecule/app-pwa-default',
    )
  })

  it('bounds refused scaffold-only add stdout strictly within --max-chars 50 without Clack chrome', async () => {
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(
      ['@molecule/api-bonds-default-express', '--no-install', '--max-chars', '50'],
      config,
    )
    const allStdout: string[] = []
    const directStdout: string[] = []
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
        directStdout.push(s)
        allStdout.push(s)
        return true
      })
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      allStdout.push(`${args.map((a) => String(a)).join(' ')}\n`)
    })
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    try {
      await expect(cmd.run()).rejects.toThrow()
    } finally {
      writeSpy.mockRestore()
      consoleSpy.mockRestore()
    }
    expect(prompts.cancel).not.toHaveBeenCalled()
    expect(directStdout.join('')).toBe('')
    const combined = allStdout.join('')
    expect(combined.length).toBeGreaterThan(0)
    expect(combined.length).toBeLessThanOrEqual(50)
    expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(EMPTY)
  })

  it('bounds interactive TTY add --inject --max-chars 50 with zero direct Clack prompt output', async () => {
    const { symlinkSync } = await import('node:fs')
    const { dirname } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const { default: Inject } = await import('../inject.js')
    const workspaceModules = dirname(
      dirname(fileURLToPath(import.meta.resolve('vitest/package.json'))),
    )
    symlinkSync(workspaceModules, join(dir, 'node_modules'))
    mkdirSync(join(dir, 'src'), { recursive: true })
    writeFileSync(
      join(dir, 'package.json'),
      `${JSON.stringify({ name: 'x-api', molecule: { projectType: 'api' }, dependencies: {} })}\n`,
    )
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockImplementation(async (id, argv) => {
      if (id === 'inject') {
        const nested = new Inject(Array.isArray(argv) ? [...argv] : [], config)
        vi.spyOn(nested, 'warn').mockImplementation((input) => input)
        await nested.run()
      }
    })
    const prevIsTTY = process.stdin.isTTY
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true })
    const allStdout: string[] = []
    const directStdout: string[] = []
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
        directStdout.push(s)
        allStdout.push(s)
        return true
      })
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      allStdout.push(`${args.map((a) => String(a)).join(' ')}\n`)
    })
    const cmd = new Add(
      ['@molecule/api-emails-resend', '--no-install', '--inject', '--max-chars', '50'],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    try {
      await cmd.run()
    } finally {
      Object.defineProperty(process.stdin, 'isTTY', { value: prevIsTTY, configurable: true })
      writeSpy.mockRestore()
      consoleSpy.mockRestore()
    }
    expect(prompts.cancel).not.toHaveBeenCalled()
    expect(directStdout.join('')).toBe('')
    const combined = allStdout.join('')
    expect(combined.length).toBeGreaterThan(0)
    expect(combined.length).toBeLessThanOrEqual(50)
  })

  it('keeps stdout strictly <= 50 chars when npm install fails during add --inject --max-chars 50', async () => {
    vi.mocked(npmInstall).mockRejectedValueOnce(new Error('simulated registry failure'))
    const config = await Config.load(MLCL_ROOT)
    const allStdout: string[] = []
    const directStdout: string[] = []
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
        directStdout.push(s)
        allStdout.push(s)
        return true
      })
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      allStdout.push(`${args.map((a) => String(a)).join(' ')}\n`)
    })
    const cmd = new Add(['@molecule/api-emails-resend', '--inject', '--max-chars', '50'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    try {
      await expect(cmd.run()).rejects.toThrow()
    } finally {
      writeSpy.mockRestore()
      consoleSpy.mockRestore()
    }
    expect(directStdout.join('')).toBe('')
    const combined = allStdout.join('')
    expect(combined.length).toBeLessThanOrEqual(50)
  })

  it('shares one cumulative --max-chars 50 budget when a second workspace refuses after the first logs', async () => {
    mkdirSync(join(dir, 'api'), { recursive: true })
    mkdirSync(join(dir, 'app'), { recursive: true })
    writeFileSync(join(dir, 'api', 'package.json'), EMPTY)
    writeFileSync(join(dir, 'app', 'package.json'), EMPTY)
    const config = await Config.load(MLCL_ROOT)
    const allStdout: string[] = []
    const directStdout: string[] = []
    const writeSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: string | Uint8Array) => {
        const s = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
        directStdout.push(s)
        allStdout.push(s)
        return true
      })
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      allStdout.push(`${args.map((a) => String(a)).join(' ')}\n`)
    })
    // Workspace 1 (`api`) adds `@molecule/api-emails-resend` and logs within budget; Workspace 2
    // (`app`) hits a floating-range refusal at `resolveAddVersion` (`cancelOrLog`). Total stdout
    // across both workspaces MUST stay strictly <= 50 chars.
    const cmd = new Add(
      [
        '@molecule/api-emails-resend',
        '@molecule/app-auth@^1.0.0',
        '--no-install',
        '--max-chars',
        '50',
      ],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    try {
      await expect(cmd.run()).rejects.toThrow()
    } finally {
      writeSpy.mockRestore()
      consoleSpy.mockRestore()
    }
    expect(directStdout.join('')).toBe('')
    const combined = allStdout.join('')
    expect(combined.length).toBeGreaterThan(0)
    expect(combined.length).toBeLessThanOrEqual(50)
  })
})
