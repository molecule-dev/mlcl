// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  createStaticNodeProject,
  ensureAgentsMd,
  ensureE2EManifest,
  ensureMoleculePeerClosure,
  ensureReadmeMd,
  ensureStaticNodeE2EFiles,
  STATIC_NODE_PACKAGES,
} from '../scaffold.js'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-static-node-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('createStaticNodeProject (--type static --framework none)', () => {
  it('writes a lean 1-workspace Node static generator built on @molecule/* packages', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'my-notes')
    await ensureMoleculePeerClosure(dir)
    await ensureReadmeMd(dir, 'my-notes', 'static', 'none', [], { hasJwtKeys: false })
    await ensureAgentsMd(dir)

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      name: string
      type: string
      molecule: { projectType: string; framework: string }
      scripts: Record<string, string>
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }

    expect(pkg.name).toBe('my-notes')
    expect(pkg.type).toBe('module')
    expect(pkg.molecule).toEqual({ projectType: 'static', framework: 'none' })
    expect(pkg.scripts).toMatchObject({
      dev: 'tsx src/dev.ts',
      build: 'tsx src/build.ts',
      typecheck: 'tsc --noEmit',
      lint: 'eslint . --max-warnings 0',
      test: 'vitest run',
    })

    // Exact pins (no ^ or ~) for every Molecule dependency.
    for (const name of STATIC_NODE_PACKAGES) {
      expect(pkg.dependencies[name]).toBeDefined()
      expect(pkg.dependencies[name]).not.toMatch(/^[\^~]/)
    }
    expect(pkg.devDependencies['@molecule/eslint-config']).toBeDefined()

    // Single root layout: no nested app/ or api/ workspaces, no Vite/React bloat.
    expect(existsSync(join(dir, 'app'))).toBe(false)
    expect(existsSync(join(dir, 'api'))).toBe(false)
    expect(existsSync(join(dir, 'src', 'site.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'content.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'render.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'site-hooks.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'build.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', 'dev.ts'))).toBe(true)
    expect(existsSync(join(dir, 'public', 'site.css'))).toBe(true)
    expect(existsSync(join(dir, 'posts', 'welcome.md'))).toBe(true)
    expect(existsSync(join(dir, 'vitest.config.ts'))).toBe(true)
    expect(existsSync(join(dir, 'src', '__tests__', 'build.test.ts'))).toBe(true)
    const vitestConfig = readFileSync(join(dir, 'vitest.config.ts'), 'utf8')
    expect(vitestConfig).toContain('**/dist/**')
    expect(vitestConfig).toContain('**/e2e/**')

    const buildTs = readFileSync(join(dir, 'src', 'build.ts'), 'utf8')
    expect(buildTs).toContain('routes?: Partial<SiteRoutePolicy>')
    expect(buildTs).toContain('renderPost?:')
    expect(buildTs).toContain('validateDist?:')
    expect(buildTs).toContain('.dist-backup-')
    expect(buildTs).toContain('{ cause: rollbackError }')
    expect(buildTs).toContain('resolveMountedDir')
    expect(buildTs).toContain('site.mountBasePath')
    const devTs = readFileSync(join(dir, 'src', 'dev.ts'), 'utf8')
    expect(devTs).toContain('runSerializedRebuild')
    expect(devTs).toContain('siteHooks.watchDirs')
    expect(devTs).toContain('resolveMountedDir')
    const envExample = readFileSync(join(dir, '.env.example'), 'utf8')
    expect(envExample).toContain('MOUNT_BASE_PATH=false')
    const siteTs = readFileSync(join(dir, 'src', 'site.ts'), 'utf8')
    expect(siteTs).toContain('resolveMountedDir')
    expect(siteTs).toContain('Invalid BASE_PATH')
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as {
      compilerOptions: { lib: string[] }
    }
    expect(tsconfig.compilerOptions.lib).toEqual(expect.arrayContaining(['ES2022', 'DOM']))

    // Compact static-node AGENTS.md and README.md.
    const agentsMd = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(agentsMd).toContain('--type static --framework none')
    expect(agentsMd).not.toContain('prerender.mjs')
    const readmeMd = readFileSync(join(dir, 'README.md'), 'utf8')
    expect(readmeMd).toContain('http://127.0.0.1:4173')
  })

  it('includes extra --packages in root dependencies alongside defaults', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'ai-notes', ['@molecule/api-ai-openai'])
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(pkg.dependencies['@molecule/api-ai-openai']).toBeDefined()
    expect(pkg.dependencies['@molecule/api-ai']).toBeDefined()
    expect(pkg.dependencies['@molecule/api-content-markdown']).toBeDefined()
  })

  it('exposes typed Post.blocks/sourcePath and scaffolds runnable Playwright E2E files when enabled', async () => {
    const dir = makeTempDir()
    await createStaticNodeProject(dir, 'e2e-notes')
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)

    const contentTs = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    expect(contentTs).toContain('parseMarkdownBlocks')
    expect(contentTs).toContain('blocks: MarkdownBlock[]')
    expect(contentTs).toContain('sourcePath: string')

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(pkg.scripts['test:e2e']).toBe('playwright test')
    expect(pkg.devDependencies['@playwright/test']).toBeDefined()
    expect(pkg.devDependencies['@molecule/app-e2e']).toBeDefined()
    expect(existsSync(join(dir, 'playwright.config.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'bonds.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'global-setup.ts'))).toBe(true)
    expect(existsSync(join(dir, 'e2e', 'smoke.spec.ts'))).toBe(true)
    const pwConfig = readFileSync(join(dir, 'playwright.config.ts'), 'utf8')
    expect(pwConfig).toContain('npm run build && npx tsx src/dev.ts --no-watch')
  })
})
