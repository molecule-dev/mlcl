import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addPhpPackages,
  createPhpProject,
  detectPhpProject,
  isPhpProject,
  swapPhpProvider,
  validatePhpProject,
} from '../php-project.js'

const sqlite = '@molecule/api-database-sqlite'
const postgres = '@molecule/api-database-postgresql'
const redis = '@molecule/api-cache-redis'
const memcached = '@molecule/api-cache-memcached'
const discord = '@molecule/api-oauth-discord'
const google = '@molecule/api-oauth-google'
const slack = '@molecule/api-oauth-slack'
const openai = '@molecule/api-ai-openai'
const local = '@molecule/api-ai-local'
const github = '@molecule/api-git-provider-github'
const gitlab = '@molecule/api-git-provider-gitlab'
const gitea = '@molecule/api-git-provider-gitea'
const webhook = '@molecule/api-notifications-webhook'
const slackNotifications = '@molecule/api-notifications-slack'
const singletonPairs = [
  ['@molecule/api-ai-embeddings-openai', '@molecule/api-ai-embeddings-molecule'],
  ['@molecule/api-http-fetch', '@molecule/api-http-axios'],
  ['@molecule/api-logger-console', '@molecule/api-logger-loglevel'],
] as const
const defaults = [sqlite, '@molecule/api-resource-user', '@molecule/api-resource-device']

describe('PHP projects', () => {
  let temp: string
  let root: string
  let manifest: string
  let source: string

  beforeEach(async () => {
    temp = await mkdtemp(join(tmpdir(), 'mlcl-php-test-'))
    root = join(temp, 'project', 'api')
    manifest = join(root, 'molecule.php.json')
    source = join(temp, 'source')
    vi.stubEnv('MOLECULE_PHP_PATH', source)
    for (const dir of ['public', 'config', 'vendor', 'database']) {
      await mkdir(join(source, dir), { recursive: true })
    }
    await writeFile(join(source, 'composer.json'), '{}')
    await writeFile(join(source, 'config', 'bonds.php'), '<?php return [];')
    await writeFile(join(source, 'public', 'index.php'), '<?php')
    await writeFile(join(source, 'database', 'old.sqlite'), 'local')
    await writeFile(join(source, '.env'), 'UNRELATED=local')
    await writeFile(
      join(source, 'config', 'packages.json'),
      JSON.stringify([
        ...defaults,
        postgres,
        redis,
        memcached,
        discord,
        google,
        slack,
        openai,
        local,
        github,
        gitlab,
        gitea,
        webhook,
        slackNotifications,
        ...singletonPairs.flat(),
      ]),
    )
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(temp, { recursive: true, force: true })
  })

  it('creates a protected standalone environment, with discovery from the React sibling', async () => {
    expect(await createPhpProject(root, 'test-api', [], false, '127.0.0.1:4000')).toEqual(defaults)
    expect(isPhpProject(root)).toBe(true)
    expect(detectPhpProject(join(temp, 'project', 'app', 'src'))).toBe(root)
    expect(detectPhpProject(join(root, 'public'))).toBe(root)
    const env = await readFile(join(root, '.env'), 'utf8')
    expect(env).toContain('APP_URL=http://127.0.0.1:4000')
    expect(env).toMatch(/^APP_KEY=base64:[A-Za-z0-9+/]{43}=$/m)
    expect(env).toMatch(/^JWT_SECRET=[a-f0-9]{64}$/m)
    expect(env).not.toContain('UNRELATED')
    if (process.platform !== 'win32') expect((await stat(join(root, '.env'))).mode & 0o077).toBe(0)
    expect(existsSync(join(root, 'vendor'))).toBe(false)
    expect(existsSync(join(root, 'database', 'old.sqlite'))).toBe(false)
    await expect(createPhpProject(root, 'test-api', [], false)).rejects.toThrow('overwrite')
    expect(await readFile(join(root, '.env'), 'utf8')).toBe(env)
  })

  it('separates declarations from injection, and switches only the requested contract', async () => {
    await createPhpProject(root, 'test-api', [memcached], false)
    await addPhpPackages(root, [redis], false)
    expect(JSON.parse(await readFile(manifest, 'utf8'))).toMatchObject({
      declared: [...defaults, memcached, redis],
      injected: [...defaults, memcached],
    })
    await swapPhpProvider(root, redis, memcached)
    await swapPhpProvider(root, 'api-database-postgresql', sqlite)
    const active = [postgres, ...defaults.slice(1), redis]
    expect(JSON.parse(await readFile(manifest, 'utf8'))).toMatchObject({
      declared: active,
      injected: active,
      database: postgres,
    })
    await swapPhpProvider(root, sqlite)
    await swapPhpProvider(root, memcached, redis)
    await addPhpPackages(root, [memcached], true)
    await validatePhpProject(root)
    expect(JSON.parse(await readFile(manifest, 'utf8')).injected).toEqual([...defaults, memcached])
  })

  it('keeps named registrations independent across create, inject and targeted swap', async () => {
    await createPhpProject(root, 'test-api', [discord, google, openai], false)
    await addPhpPackages(root, [local, google], true)
    await addPhpPackages(root, [slack], false)
    await swapPhpProvider(root, slack, 'api-oauth-google')
    await validatePhpProject(root)
    const active = [...defaults, discord, slack, openai, local]
    expect(JSON.parse(await readFile(manifest, 'utf8'))).toMatchObject({
      declared: active,
      injected: active,
      database: sqlite,
    })
  })

  it('requires an active named replacement when ambiguous and rejects duplicate targets', async () => {
    await createPhpProject(root, 'test-api', [discord, google, openai], false)
    const before = await readFile(manifest, 'utf8')
    await expect(swapPhpProvider(root, slack)).rejects.toThrow('--replace')
    await expect(swapPhpProvider(root, slack, openai)).rejects.toThrow('No matching')
    await expect(swapPhpProvider(root, slack, slack)).rejects.toThrow('No matching')
    await expect(swapPhpProvider(root, google, discord)).rejects.toThrow('already active')
    expect(await readFile(manifest, 'utf8')).toBe(before)
    await swapPhpProvider(root, local)
    expect(JSON.parse(await readFile(manifest, 'utf8')).injected).toEqual([
      ...defaults,
      discord,
      google,
      local,
    ])
  })

  it('swaps one Git host while preserving other hosts and both notification channels', async () => {
    await createPhpProject(root, 'test-api', [github, webhook], false)
    await addPhpPackages(root, [gitea, slackNotifications], true)
    const before = await readFile(manifest, 'utf8')
    await expect(swapPhpProvider(root, gitlab)).rejects.toThrow('--replace')
    await expect(swapPhpProvider(root, slackNotifications, webhook)).rejects.toThrow(
      'already active',
    )
    await expect(swapPhpProvider(root, gitlab, webhook)).rejects.toThrow('No matching')
    expect(await readFile(manifest, 'utf8')).toBe(before)
    await swapPhpProvider(root, gitlab, github)
    await validatePhpProject(root)
    const active = [...defaults, gitlab, webhook, gitea, slackNotifications]
    expect(JSON.parse(await readFile(manifest, 'utf8'))).toMatchObject({
      declared: active,
      injected: active,
      database: sqlite,
    })
  })

  it('keeps Slack OAuth separate from Slack notifications during channel swaps', async () => {
    await createPhpProject(root, 'test-api', [slack, webhook], false)
    await swapPhpProvider(root, slackNotifications, webhook)
    expect(JSON.parse(await readFile(manifest, 'utf8')).injected).toEqual([
      ...defaults,
      slack,
      slackNotifications,
    ])
    await swapPhpProvider(root, webhook)
    await validatePhpProject(root)
    expect(JSON.parse(await readFile(manifest, 'utf8')).injected).toEqual([
      ...defaults,
      slack,
      webhook,
    ])
  })

  it.each(singletonPairs)(
    'requires a swap for %s and restores the original selection',
    async (first, second) => {
      await createPhpProject(root, 'test-api', [openai, first], false)
      await addPhpPackages(root, [second], false)
      const before = await readFile(manifest, 'utf8')
      await expect(addPhpPackages(root, [second], true)).rejects.toThrow('swap')
      await expect(swapPhpProvider(root, second, openai)).rejects.toThrow('No matching')
      expect(await readFile(manifest, 'utf8')).toBe(before)
      await swapPhpProvider(root, second, first)
      const active = [...defaults, openai, second]
      expect(JSON.parse(await readFile(manifest, 'utf8'))).toMatchObject({
        declared: active,
        injected: active,
        database: sqlite,
      })
      await swapPhpProvider(root, first)
      await validatePhpProject(root)
      expect(JSON.parse(await readFile(manifest, 'utf8')).injected).toEqual([
        ...defaults,
        openai,
        first,
      ])
    },
  )

  it('leaves the manifest intact on unsupported providers, conflicts and mismatched replacements', async () => {
    await createPhpProject(root, 'test-api', [], false)
    await addPhpPackages(root, ['api-cache-memcached'], true)
    const before = await readFile(manifest, 'utf8')
    await expect(addPhpPackages(root, [redis], true)).rejects.toThrow('swap')
    await expect(addPhpPackages(root, ['api-queue-memory'], true)).rejects.toThrow('unavailable')
    await expect(addPhpPackages(root, ['app-ui'], true)).rejects.toThrow('registered API')
    await expect(swapPhpProvider(root, redis, sqlite)).rejects.toThrow('No matching')
    await expect(swapPhpProvider(root, 'api-database')).rejects.toThrow('not a PHP provider')
    expect(await readFile(manifest, 'utf8')).toBe(before)
    await writeFile(manifest, JSON.stringify({ ...JSON.parse(before), database: postgres }))
    await expect(validatePhpProject(root)).rejects.toThrow('database')
  })

  it('rolls back unsuccessful creation without deleting existing user files', async () => {
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'notice.txt'), 'keep')
    await expect(createPhpProject(root, 'test-api', [sqlite, postgres], false)).rejects.toThrow(
      'swap',
    )
    expect(await readdir(root)).toEqual(['notice.txt'])
  })
})
