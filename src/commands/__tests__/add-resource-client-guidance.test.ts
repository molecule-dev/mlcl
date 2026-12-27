import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearRegistryCache, getRegistryPath } from '../../lib/registry.js'
import Add from '../add.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('mlcl add resource client and supersedes guidance (D7)', () => {
  let dir: string
  let prevCwd: string
  let prevRegistryPath: string | undefined

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-add-d7-'))
    prevCwd = process.cwd()
    prevRegistryPath = process.env.MLCL_REGISTRY_PATH
    process.chdir(dir)
    mkdirSync(join(dir, 'api'), { recursive: true })
    mkdirSync(join(dir, 'app', 'src'), { recursive: true })
    writeFileSync(
      join(dir, 'package.json'),
      `${JSON.stringify({ name: 'demo', workspaces: ['api', 'app'] })}\n`,
    )
    writeFileSync(
      join(dir, 'api', 'package.json'),
      `${JSON.stringify({ name: 'demo-api', dependencies: {} })}\n`,
    )
    writeFileSync(
      join(dir, 'app', 'package.json'),
      `${JSON.stringify({
        name: 'demo-app',
        dependencies: {
          '@molecule/app-http': '1.11.0',
          '@molecule/app-query-react': '1.10.0',
        },
      })}\n`,
    )
  })

  afterEach(async () => {
    process.chdir(prevCwd)
    if (prevRegistryPath === undefined) delete process.env.MLCL_REGISTRY_PATH
    else process.env.MLCL_REGISTRY_PATH = prevRegistryPath
    clearRegistryCache()
    vi.restoreAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  it('logs the generated app resource client path and exported hooks when adding an API resource with --inject', async () => {
    const config = await Config.load(MLCL_ROOT)
    vi.spyOn(config, 'runCommand').mockResolvedValue(undefined)
    const cmd = new Add(['@molecule/api-resource-article', '--no-install', '--inject'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    const logged: string[] = []
    vi.spyOn(cmd, 'log').mockImplementation((line?: string) => {
      if (typeof line === 'string') logged.push(line)
    })

    await cmd.run()

    const clientPath = join(dir, 'app', 'src', 'resources', 'articles.ts')
    expect(existsSync(clientPath)).toBe(true)
    const line = logged.find((entry) => entry.includes('app/src/resources/articles.ts'))
    expect(line).toBeDefined()
    expect(line).toContain('Generated app resource client: app/src/resources/articles.ts')
    expect(line).toContain('useArticles')
    expect(line).toContain('useArticle')
    expect(line).toContain('createArticle')
    expect(line).toContain('http.get')
    expect(line).not.toContain('—')

    // Re-running when the client file already exists still surfaces the path and hooks cleanly.
    const second = new Add(['@molecule/api-resource-article', '--no-install', '--inject'], config)
    vi.spyOn(second, 'warn').mockImplementation((input) => input)
    const secondLogs: string[] = []
    vi.spyOn(second, 'log').mockImplementation((entry?: string) => {
      if (typeof entry === 'string') secondLogs.push(entry)
    })
    await second.run()
    const existingLine = secondLogs.find((entry) => entry.includes('app/src/resources/articles.ts'))
    expect(existingLine).toContain('Existing app resource client: app/src/resources/articles.ts')
    expect(existingLine).toContain('useArticles')
    expect(existingLine).not.toContain('—')
  })

  it('logs a supersedes overlap note with mlcl remove when a registry entry declares supersedes and the old package is installed', async () => {
    const tempRegistryPath = join(dir, 'custom-registry.json')
    const raw = JSON.parse(readFileSync(getRegistryPath(), 'utf8')) as {
      packages: Record<string, Record<string, unknown>>
    }
    raw.packages['@molecule/api-emails-resend'].supersedes = ['@molecule/api-emails-mailgun']
    writeFileSync(tempRegistryPath, `${JSON.stringify(raw, null, 2)}\n`)
    process.env.MLCL_REGISTRY_PATH = tempRegistryPath
    clearRegistryCache()

    writeFileSync(
      join(dir, 'api', 'package.json'),
      `${JSON.stringify({
        name: 'demo-api',
        dependencies: { '@molecule/api-emails-mailgun': '1.0.12' },
      })}\n`,
    )

    const config = await Config.load(MLCL_ROOT)
    const cmd = new Add(['@molecule/api-emails-resend', '--no-install'], config)
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    const logged: string[] = []
    vi.spyOn(cmd, 'log').mockImplementation((entry?: string) => {
      if (typeof entry === 'string') logged.push(entry)
    })
    await cmd.run()

    const overlapLine = logged.find((entry) => entry.includes('supersedes'))
    expect(overlapLine).toBe(
      'Note: @molecule/api-emails-resend supersedes @molecule/api-emails-mailgun (already installed). Remove the overlap with: npx mlcl remove @molecule/api-emails-mailgun',
    )
    expect(overlapLine).not.toContain('—')
  })
})
