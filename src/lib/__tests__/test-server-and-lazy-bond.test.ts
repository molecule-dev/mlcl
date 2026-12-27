import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { compactScaffoldResult } from '../../../mcp/src/scaffold-args.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { createApiProject } from '../scaffold.js'
import { RegistryEntry } from '../schema.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('API scaffold testServer helper and lazy component bond metadata', () => {
  it('scaffolds api/src/test-utils/testServer.ts with @molecule/api-testing for Node Express APIs', async () => {
    const dir = makeTempDir('mlcl-api-test-utils-')
    await createApiProject(dir, 'blog-api')

    const helperPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    expect(existsSync(helperPath)).toBe(true)
    const helperSource = readFileSync(helperPath, 'utf8')
    expect(helperSource).toContain("from '@molecule/api-testing'")
    expect(helperSource).toContain('export async function startTestApi')
    expect(helperSource).toContain('closeDefaultPool')

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>
    }
    expect(pkg.devDependencies?.['@molecule/api-testing']).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('exposes api/src/test-utils/testServer.ts in compactScaffoldResult editMap and guidance', async () => {
    const root = makeTempDir('mlcl-fullstack-editmap-')
    await createApiProject(join(root, 'api'), 'blog-api')

    const out = JSON.parse(
      compactScaffoldResult(
        JSON.stringify({
          ok: true,
          path: root,
          packages: ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
        }),
      ),
    ) as {
      editMap?: { api?: string[] }
      editPoints?: { api?: string }
    }

    expect(out.editMap?.api).toContain('api/src/test-utils/testServer.ts')
    expect(out.editPoints?.api).toContain('startTestApi')
    expect(out.editPoints?.api).toContain('../test-utils/testServer.js')
  })

  it('does not scaffold Node Express testServer.ts on non-Node runtimes like cloudflare', async () => {
    const dir = makeTempDir('mlcl-cf-api-')
    await createApiProject(dir, 'cf-api', 'express', {}, [], 'cloudflare')

    expect(existsSync(join(dir, 'src', 'test-utils', 'testServer.ts'))).toBe(false)
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>
    }
    expect(pkg.devDependencies?.['@molecule/api-testing']).toBeUndefined()
  })

  it('validates appBondSetup.reExportSubpath and componentOnly in the registry schema', () => {
    const parsed = RegistryEntry.parse({
      type: 'provider',
      category: 'markdown',
      label: 'react-markdown',
      description: 'Lazy markdown provider',
      stack: 'app',
      path: 'packages/app/bonds/markdown/react-markdown',
      implements: '@molecule/app-markdown',
      appBondSetup: {
        exportName: 'MarkdownContent',
        reExport: true,
        reExportSubpath: '/lazy',
        componentOnly: true,
      },
    })
    expect(parsed.appBondSetup).toEqual({
      exportName: 'MarkdownContent',
      reExport: true,
      reExportSubpath: '/lazy',
      componentOnly: true,
    })
  })

  it('prevents starter testServer.ts from vacuously satisfying DELETE, PATCH, and restart gates', async () => {
    const root = makeTempDir('mlcl-check-quality-starter-')
    const apiDir = join(root, 'api')
    await createApiProject(apiDir, 'notes-api')
    writeFileSync(
      join(apiDir, 'package.json'),
      JSON.stringify({
        name: 'notes-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
        devDependencies: { vitest: '4.0.0' },
      }),
    )
    mkdirSync(join(apiDir, 'src', 'handlers'), { recursive: true })
    mkdirSync(join(apiDir, 'src', 'types'), { recursive: true })
    mkdirSync(join(apiDir, 'src', '__tests__'), { recursive: true })
    writeFileSync(
      join(apiDir, 'src', 'types', 'contracts.ts'),
      'export interface Note { id: string }\n',
    )
    writeFileSync(
      join(apiDir, 'src', 'handlers', 'notes.ts'),
      "import { Router } from 'express'\nconst r = Router()\nr.get('/', (_req, res) => res.json([]))\nr.patch('/:id', (_req, res) => res.json({}))\nr.delete('/:id', (_req, res) => res.status(204).end())\nexport default r\n",
    )

    const testPath = join(apiDir, 'src', '__tests__', 'notes.test.ts')
    writeFileSync(
      testPath,
      [
        "import { describe, it, expect, beforeEach, afterEach } from 'vitest'",
        "import type { Note } from '../types/contracts.js'",
        "import { startTestApi } from '../test-utils/testServer.js'",
        "describe('notes', () => {",
        '  let api: Awaited<ReturnType<typeof startTestApi>>',
        '  beforeEach(async () => { api = await startTestApi() })',
        '  afterEach(async () => { await api.cleanup() })',
        "  it('lists', async () => {",
        "    const x: Note = { id: '1' }; void x",
        "    await api.post('/api/users/log-in', {})",
        '    expect(400).toBe(400); expect(401).toBe(401); expect(403).toBe(403)',
        '  })',
        "  it('a', () => expect(1).toBe(1))",
        "  it('b', () => expect(1).toBe(1))",
        "  it('c', () => expect(1).toBe(1))",
        '})',
      ].join('\n'),
    )
    const bad = runStaticQualityChecks(root, apiDir)
    expect(bad.errors.some((e) => e.includes('DELETE endpoints'))).toBe(true)
    expect(bad.errors.some((e) => e.includes('PUT/PATCH update endpoints'))).toBe(true)
    expect(bad.errors.some((e) => e.includes('without verifying restart persistence'))).toBe(true)

    writeFileSync(
      testPath,
      [
        "import { describe, it, expect, beforeEach, afterEach } from 'vitest'",
        "import type { Note } from '../types/contracts.js'",
        "import { startTestApi } from '../test-utils/testServer.js'",
        "describe('notes', () => {",
        '  let api: Awaited<ReturnType<typeof startTestApi>>',
        '  beforeEach(async () => { api = await startTestApi() })',
        '  afterEach(async () => { await api.cleanup() })',
        "  it('mutates and restarts', async () => {",
        "    const x: Note = { id: '1' }; void x",
        "    await api.post('/api/users/log-in', {})",
        "    await api.patch('/api/notes/1', {})",
        "    await api.delete('/api/notes/1')",
        '    await api.restart()',
        '    expect(400).toBe(400); expect(401).toBe(401); expect(403).toBe(403)',
        '  })',
        "  it('a', () => expect(1).toBe(1))",
        "  it('b', () => expect(1).toBe(1))",
        "  it('c', () => expect(1).toBe(1))",
        '})',
      ].join('\n'),
    )
    const good = runStaticQualityChecks(root, apiDir)
    expect(good.errors.some((e) => e.includes('DELETE endpoints'))).toBe(false)
    expect(good.errors.some((e) => e.includes('PUT/PATCH update endpoints'))).toBe(false)
    expect(good.errors.some((e) => e.includes('restart persistence'))).toBe(false)
    expect(good.errors.some((e) => e.includes('closeDefaultPool'))).toBe(false)
  })
})
