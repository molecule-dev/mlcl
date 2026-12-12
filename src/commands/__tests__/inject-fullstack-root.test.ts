/**
 * Running `mlcl inject` from a full-stack project root (`workspaces: ["api", "app"]`,
 * where root `package.json` declares no `@molecule/*` dependencies directly) must
 * route injection into `api/` and `app/` rather than exiting with "Found 0 molecule(s)".
 *
 * @module
 */

import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Inject from '../inject.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

let dir: string | null = null
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true })
  dir = null
})

async function makeFullStackFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mlcl-inject-fullstack-'))
  dir = root
  await mkdir(join(root, 'api', 'src', 'bonds'), { recursive: true })
  await mkdir(join(root, 'app', 'src', 'bonds'), { recursive: true })
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ name: 'fullstack-demo', private: true, workspaces: ['api', 'app'] }, null, 2),
  )
  await writeFile(
    join(root, 'api', 'package.json'),
    JSON.stringify(
      {
        name: 'fullstack-demo-api',
        type: 'module',
        molecule: { projectType: 'api' },
        dependencies: {
          '@molecule/api-emails': '1.0.0',
          '@molecule/api-emails-mailgun': '1.0.0',
        },
      },
      null,
      2,
    ),
  )
  await writeFile(
    join(root, 'app', 'package.json'),
    JSON.stringify(
      {
        name: 'fullstack-demo-app',
        type: 'module',
        molecule: { projectType: 'app', framework: 'react' },
        dependencies: {
          '@molecule/app-local-database': '1.0.0',
          '@molecule/app-local-database-sqlite-wasm': '1.0.0',
          '@molecule/app-local-blob-store': '1.0.0',
          '@molecule/app-local-blob-store-web': '1.0.0',
        },
      },
      null,
      2,
    ),
  )
  await writeFile(
    join(root, 'api', 'src', 'bonds', 'index.ts'),
    'export async function setupBonds(): Promise<void> {}\n',
  )
  await writeFile(
    join(root, 'app', 'src', 'bonds', 'index.ts'),
    'export function setupProviders(): void {}\n',
  )
  return root
}

describe('mlcl inject from a full-stack project root', () => {
  it('routes bare `mlcl inject --dry-run` into both api/ and app/ workspaces', async () => {
    const root = await makeFullStackFixture()
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Inject(
      ['-p', root, '--dry-run', '--no-install', '--no-test', '--no-format', '--no-ai'],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    const logSpy = vi.spyOn(cmd, 'log').mockImplementation(() => undefined)

    await cmd.run()

    const output = logSpy.mock.calls.map((args) => args.map(String).join(' ')).join('\n')
    expect(output).toContain('[api]')
    expect(output).toContain('[app]')
    expect(output).not.toContain('Add a molecule with:')
    expect(existsSync(join(root, 'src'))).toBe(false)
  })

  it('routes `-m` app local-storage bonds from the root directly into app/src/bonds/', async () => {
    const root = await makeFullStackFixture()
    const config = await Config.load(MLCL_ROOT)
    const cmd = new Inject(
      [
        '-p',
        root,
        '-m',
        '@molecule/app-local-database-sqlite-wasm',
        '-m',
        '@molecule/app-local-blob-store-web',
        '--force',
        '--no-install',
        '--no-test',
        '--no-format',
        '--no-ai',
      ],
      config,
    )
    vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)

    await cmd.run()

    const dbBondPath = join(root, 'app', 'src', 'bonds', 'app-local-database-sqlite-wasm.ts')
    const blobBondPath = join(root, 'app', 'src', 'bonds', 'app-local-blob-store-web.ts')
    expect(existsSync(dbBondPath)).toBe(true)
    expect(existsSync(blobBondPath)).toBe(true)
    expect(await readFile(dbBondPath, 'utf8')).toContain('setProvider(createProvider())')
    expect(await readFile(blobBondPath, 'utf8')).toContain('setProvider(createProvider())')
    expect(existsSync(join(root, 'src'))).toBe(false)
  })
})
