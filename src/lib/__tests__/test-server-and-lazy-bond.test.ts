import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { compactScaffoldResult } from '../../../mcp/src/scaffold-args.js'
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
})
