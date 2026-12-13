/** Exercise the PHP selectors and command dispatch without downloading the pinned runtime. */
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Add from '../add.js'
import Create from '../create.js'
import Swap from '../swap.js'

const cli = join(import.meta.dirname, '..', '..', '..')
const sqlite = '@molecule/api-database-sqlite'
const postgres = '@molecule/api-database-postgresql'
const redis = '@molecule/api-cache-redis'

describe('PHP API commands', () => {
  let scratch: string
  let root: string
  let config: Config
  const previous = process.cwd()

  beforeEach(async () => {
    config = await Config.load(cli)
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-php-api-'))
    root = join(scratch, 'api')
    const source = join(scratch, 'runtime')
    vi.stubEnv('MOLECULE_PHP_PATH', source)
    await mkdir(join(source, 'public'), { recursive: true })
    await mkdir(join(source, 'config'))
    await writeFile(join(source, 'composer.json'), '{}')
    await writeFile(join(source, 'public', 'index.php'), '<?php')
    await writeFile(join(source, 'config', 'bonds.php'), '<?php')
    await writeFile(
      join(source, 'config', 'packages.json'),
      JSON.stringify([
        sqlite,
        postgres,
        redis,
        '@molecule/api-resource-user',
        '@molecule/api-resource-device',
      ]),
    )
  })

  afterEach(async () => {
    process.chdir(previous)
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    await rm(scratch, { recursive: true, force: true })
  })

  async function create(...flags: string[]): Promise<unknown> {
    const command = new Create([root, '--skip-install', '--no-verify', '--json', ...flags], config)
    const log = vi.spyOn(command, 'log').mockImplementation(() => undefined)
    await command.run()
    return JSON.parse(String(log.mock.calls[0]?.[0]))
  }

  it.each(['--backend', '--language'])('creates a standalone API with %s php', async (flag) => {
    expect(await create(flag, 'php', '--type', 'api', '--packages', postgres)).toMatchObject({
      ok: true,
      type: 'api',
      backend: 'php',
      pendingSetup: ['composer install && npm ci --prefix tests/published --ignore-scripts'],
      packages: expect.arrayContaining([postgres]),
    })
    expect(existsSync(join(root, 'composer.json'))).toBe(true)
    expect(existsSync(join(root, 'package.json'))).toBe(false)
  })

  it('routes inject and replace from the workspace to the PHP manifest', async () => {
    await create('--backend=php')
    process.chdir(scratch)
    const add = new Add([redis, '--inject'], config)
    vi.spyOn(add, 'log').mockImplementation(() => undefined)
    await add.run()
    const swap = new Swap([postgres, '--replace', sqlite], config)
    vi.spyOn(swap, 'log').mockImplementation(() => undefined)
    await swap.run()
    const state = JSON.parse(await readFile(join(root, 'molecule.php.json'), 'utf8'))
    expect(state.database).toBe(postgres)
    expect(state.injected).toEqual(expect.arrayContaining([redis, postgres]))
    expect(state.declared).not.toContain(sqlite)
    expect(existsSync(join(scratch, 'package.json'))).toBe(false)
  })

  it.each([
    ['--language=go', 'same backend'],
    ['--type=app', 'custom API'],
    ['--api-contract=missing.json', 'authentication routes'],
  ])('refuses %s before writing files', async (flag, message) => {
    await expect(create('--backend=php', flag)).rejects.toThrow(message)
    expect(existsSync(root)).toBe(false)
  })
})
