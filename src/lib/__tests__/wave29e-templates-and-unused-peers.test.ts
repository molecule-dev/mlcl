// @vitest-environment node
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Page, TestType } from '@playwright/test'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { withConsoleGuard } from '@molecule/app-e2e-fixtures-default'

import { extractStepErrors, formatCheckReport, formatManifest, runCheckLocal } from '../check.js'
import { analyzeAppCssPolicy } from '../check-css-policy.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { getRawRegistry } from '../registry.js'
import { findUnusedMoleculePackages } from '../remove-package.js'
import {
  createApiProject,
  createAppProject,
  createStaticNodeProject,
  ensureE2EFiles,
} from '../scaffold.js'
import { installStaticNodeTestDeps } from './static-node-test-deps.js'

const MLCL_ROOT = resolve(import.meta.dirname, '..', '..', '..')
const WORKSPACE_NODE_MODULES = resolve(MLCL_ROOT, '..', 'node_modules')
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

function extractFencedBlock(source: string, lang: string): string {
  const re = new RegExp(`\`\`\`${lang}\\n([\\s\\S]*?)\`\`\``)
  const match = re.exec(source)
  if (!match?.[1]) throw new Error(`Missing fenced ${lang} block`)
  return match[1]
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''))
    .join('\n')
}

interface FakePage extends EventEmitter {
  url: () => string
  emitResponse: (method: string, url: string, status: number) => void
  emitConsoleError: (text: string, locationUrl?: string, lineNumber?: number) => void
}

function createFakeGuardedPage(currentUrl: string): FakePage {
  const emitter = new EventEmitter() as FakePage
  emitter.url = () => currentUrl
  emitter.emitResponse = (method, url, status) => {
    emitter.emit('response', {
      request: () => ({ method: () => method }),
      url: () => url,
      status: () => status,
    })
  }
  emitter.emitConsoleError = (text, locationUrl = '', lineNumber = 0) => {
    emitter.emit('console', {
      type: () => 'error',
      text: () => text,
      location: () => ({ url: locationUrl, lineNumber }),
    })
  }
  return emitter
}

async function runWithConsoleGuardHarness(
  page: FakePage,
  body: (fixtures: {
    page: FakePage
    expectHttpResponse: (
      options: {
        method: string
        path: string
        status: number
        phase: string
        count?: number | { min: number; max: number }
      },
      run: () => Promise<void>,
    ) => Promise<{ count: number; correlatedConsoleErrors: number }>
  }) => Promise<void>,
): Promise<void> {
  type FixtureFn = (
    deps: Record<string, unknown>,
    use: (value: unknown) => Promise<void>,
    testInfo: {
      annotations: Array<{ type: string; description?: string }>
      project: { use: { baseURL: string } }
    },
  ) => Promise<void>
  let capturedFixtures: Record<string, FixtureFn> = {}
  const fakeBase = {
    extend(fixtures: Record<string, FixtureFn>) {
      capturedFixtures = fixtures
      return fakeBase
    },
  } as unknown as TestType<never, never>

  withConsoleGuard(fakeBase as unknown as Parameters<typeof withConsoleGuard>[0])

  const testInfo = {
    annotations: [] as Array<{ type: string; description?: string }>,
    project: { use: { baseURL: 'http://127.0.0.1:4173' } },
  }
  await capturedFixtures.page!(
    { page: page as unknown as Page },
    async (guardedPage) => {
      await capturedFixtures.expectHttpResponse!(
        { page: guardedPage },
        async (expectHttpResponse) => {
          await body({
            page: guardedPage as FakePage,
            expectHttpResponse: expectHttpResponse as Parameters<
              typeof body
            >[0]['expectHttpResponse'],
          })
        },
        testInfo,
      )
    },
    testInfo,
  )
}

describe('Wave 29e Stream E4: full-stack templates', () => {
  it('replaces speculative anonymous-load 401 in smoke.spec.ts and verifies clean guest load, deliberate unauthorized action, and unexpected 401 failure', async () => {
    const dir = makeTempDir('mlcl-w29e-smoke-')
    await ensureE2EFiles(dir)
    const smokeSrc = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')

    expect(smokeSrc).not.toContain('\u2014')
    expect(smokeSrc).not.toContain('signed-out-load')
    expect(smokeSrc).toContain('zero 401 responses')
    expect(smokeSrc).toContain('deliberate unauthorized action')
    expect(smokeSrc).toContain('expectHttpResponse')
    // Ensure page.goto('./') in the example stays outside expectHttpResponse.
    const exampleTs = extractFencedBlock(smokeSrc, 'ts')
    expect(exampleTs.indexOf("await page.goto('./')")).toBeGreaterThan(-1)
    expect(exampleTs.indexOf("await page.goto('./')")).toBeLessThan(
      exampleTs.indexOf('await expectHttpResponse('),
    )

    // 1. Clean guest load with zero 401s passes without expectHttpResponse.
    const cleanPage = createFakeGuardedPage('http://127.0.0.1:4173/')
    await expect(
      runWithConsoleGuardHarness(cleanPage, async ({ page }) => {
        page.emitResponse('GET', 'http://127.0.0.1:4173/', 200)
        page.emitResponse('GET', 'http://127.0.0.1:4173/api/articles', 200)
      }),
    ).resolves.toBeUndefined()

    // 2. Deliberate unauthorized action wrapped in expectHttpResponse passes with exact correlation.
    const deliberatePage = createFakeGuardedPage('http://127.0.0.1:4173/')
    await runWithConsoleGuardHarness(deliberatePage, async ({ page, expectHttpResponse }) => {
      page.emitResponse('GET', 'http://127.0.0.1:4173/', 200)
      const observed = await expectHttpResponse(
        {
          method: 'GET',
          path: '/api/users/me',
          status: 401,
          phase: 'deliberate-unauth-probe',
          count: 1,
        },
        async () => {
          page.emitResponse('GET', 'http://127.0.0.1:4173/api/users/me', 401)
          page.emitConsoleError(
            'Failed to load resource: the server responded with a status of 401 (Unauthorized)',
            'http://127.0.0.1:4173/api/users/me',
            0,
          )
        },
      )
      expect(observed.count).toBe(1)
      expect(observed.correlatedConsoleErrors).toBe(1)
    })

    // 3. Unexpected 401 outside expectHttpResponse fails the console guard.
    const unexpected401Page = createFakeGuardedPage('http://127.0.0.1:4173/')
    await expect(
      runWithConsoleGuardHarness(unexpected401Page, async ({ page }) => {
        page.emitResponse('GET', 'http://127.0.0.1:4173/api/users/me', 401)
        page.emitConsoleError(
          'Failed to load resource: the server responded with a status of 401 (Unauthorized)',
          'http://127.0.0.1:4173/api/users/me',
          0,
        )
      }),
    ).rejects.toThrow(/Browser console error\(s\) during test/)

    // 4. Speculatively wrapping a clean zero-401 guest load in expectHttpResponse fails (B220 class).
    const speculativePage = createFakeGuardedPage('http://127.0.0.1:4173/')
    await expect(
      runWithConsoleGuardHarness(speculativePage, async ({ page, expectHttpResponse }) => {
        await expectHttpResponse(
          { method: 'GET', path: '/api/users/me', status: 401, phase: 'signed-out-load', count: 1 },
          async () => {
            page.emitResponse('GET', 'http://127.0.0.1:4173/', 200)
          },
        )
      }),
    ).rejects.toThrow(/expected 1, observed 0/)
  })

  it('ships a runnable typed custom @utility + AppStyles example that passes CSS policy and compiles while rejecting undeclared keys', async () => {
    const dir = makeTempDir('mlcl-w29e-app-styles-')
    await createAppProject(dir, 'styled-app', 'react')
    const appStylesPath = join(dir, 'src', 'app-styles.d.ts')
    const appStylesSrc = readFileSync(appStylesPath, 'utf8')

    expect(appStylesSrc).not.toContain('\u2014')
    const cssSnippet = extractFencedBlock(appStylesSrc, 'css')
    const augmentSnippet = extractFencedBlock(appStylesSrc, 'ts')
    const usageMatches = [...appStylesSrc.matchAll(/```ts\n([\s\S]*?)```/g)]
    expect(usageMatches.length).toBeGreaterThanOrEqual(2)
    const usageSnippet = usageMatches[1]![1]!
      .split('\n')
      .map((line) => line.replace(/^\s*\* ?/, ''))
      .join('\n')

    // 1. Flat @utility passes CSS policy; nested selector inside @utility fails.
    const flatResult = analyzeAppCssPolicy({
      hasTailwind: true,
      uiKit: '@molecule/app-ui-react',
      files: [{ relPath: 'src/index.css', content: cssSnippet }],
    })
    expect(flatResult.diagnostics).toEqual([])

    const nestedResult = analyzeAppCssPolicy({
      hasTailwind: true,
      uiKit: '@molecule/app-ui-react',
      files: [
        {
          relPath: 'src/index.css',
          content: '@utility hero-glow {\n  & [data-card] { color: red; }\n}\n',
        },
      ],
    })
    expect(nestedResult.diagnostics.length).toBeGreaterThan(0)

    // 2. Real TypeScript check against @molecule/app-ui accepts declared 'hero-glow' and rejects undeclared key.
    const appUiTypesCandidates = [
      join(MLCL_ROOT, 'node_modules', '@molecule', 'app-ui', 'dist', 'index.d.ts'),
      join(WORKSPACE_NODE_MODULES, '@molecule', 'app-ui', 'dist', 'index.d.ts'),
    ]
    const appUiTypes = appUiTypesCandidates.find((p) => existsSync(p)) ?? appUiTypesCandidates[0]!
    expect(existsSync(appUiTypes)).toBe(true)

    const augFile = join(dir, 'src', 'app-styles-check.d.ts')
    const validFile = join(dir, 'src', 'valid-style-usage.ts')
    const invalidFile = join(dir, 'src', 'invalid-style-usage.ts')
    writeFileSync(augFile, `${augmentSnippet}\nexport {}\n`)
    writeFileSync(validFile, `${usageSnippet}\nexport { panelClass }\n`)
    writeFileSync(
      invalidFile,
      [
        "import { getClassMap } from '@molecule/app-ui'",
        'const cm = getClassMap()',
        "export const bad = cm.appStyle('undeclared-utility')",
      ].join('\n'),
    )

    const compilerOptions: ts.CompilerOptions = {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      baseUrl: dir,
      paths: {
        '@molecule/app-ui': [appUiTypes],
      },
    }
    const program = ts.createProgram([augFile, validFile, invalidFile], compilerOptions)
    const validDiags = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === validFile)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    const invalidDiags = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === invalidFile)
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)

    expect(validDiags).toEqual([])
    expect(invalidDiags.some((d) => d.includes('TS2345') && d.includes('undeclared-utility'))).toBe(
      true,
    )
  })

  it('types TestSignedUpUser as exact AuthUser in testServer.ts and rejects invalid partial user fixtures at compile time', async () => {
    const dir = makeTempDir('mlcl-w29e-test-server-types-')
    await createApiProject(dir, 'typed-api')
    const testServerPath = join(dir, 'src', 'test-utils', 'testServer.ts')
    const testServerSrc = readFileSync(testServerPath, 'utf8')

    expect(testServerSrc).not.toContain('\u2014')
    expect(testServerSrc).toContain('export type TestSignedUpUser = AuthUser')
    expect(testServerSrc).not.toContain('Partial<AuthUser>')

    mkdirSync(join(dir, 'src', '__tests__'), { recursive: true })
    const validActorFile = join(dir, 'src', '__tests__', 'valid-actor.ts')
    const invalidPartialFile = join(dir, 'src', '__tests__', 'invalid-partial-user.ts')
    writeFileSync(
      validActorFile,
      [
        "import type { TestApiHandle, TestSignedUpUser } from '../test-utils/testServer.js'",
        "import type { AuthUser } from '../types/contracts.js'",
        'export async function signupActor(api: TestApiHandle): Promise<AuthUser> {',
        "  const { user } = await api.signupUser({ email: 'a@b.test', password: 'Password123!' })",
        "  if (!user) throw new Error('missing user')",
        '  const typedUser: AuthUser = user',
        '  const exactAlias: TestSignedUpUser = typedUser',
        '  return exactAlias',
        '}',
      ].join('\n'),
    )
    writeFileSync(
      invalidPartialFile,
      [
        "import type { TestSignedUpUser } from '../test-utils/testServer.js'",
        "export const brokenUser: TestSignedUpUser = { id: 'u1', email: 'partial@example.test' }",
      ].join('\n'),
    )

    const apiTestingTypes = join(
      WORKSPACE_NODE_MODULES,
      '@molecule',
      'api-testing',
      'dist',
      'index.d.ts',
    )
    const program = ts.createProgram(
      [
        join(dir, 'src', 'types', 'contracts.ts'),
        testServerPath,
        validActorFile,
        invalidPartialFile,
      ],
      {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        baseUrl: dir,
        paths: existsSync(apiTestingTypes)
          ? { '@molecule/api-testing': [apiTestingTypes] }
          : undefined,
      },
    )
    const validDiags = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === validActorFile)
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
    const invalidDiags = ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === invalidPartialFile)
      .map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)

    expect(validDiags).toEqual([])
    expect(invalidDiags.some((d) => d.includes('TS2739') && d.includes('username'))).toBe(true)
  })
})

describe('Wave 29e Stream E4: static templates and static-annotated-docs example', () => {
  it('enforces mandatory E2E assertions in static-annotated-docs, avoids hardcoded dsk- literals, and validates static content/composite hooks offline', async () => {
    const exampleDir = join(
      MLCL_ROOT,
      'templates',
      '.agents',
      'skills',
      'examples',
      'content',
      'static-annotated-docs',
    )
    const e2eSpec = readFileSync(join(exampleDir, 'app', 'e2e', 'annotated-docs.spec.ts'), 'utf8')
    const exampleHooks = readFileSync(join(exampleDir, 'api', 'lib', 'site-hooks.ts'), 'utf8')
    const exampleTest = readFileSync(
      join(exampleDir, 'api', '__tests__', 'document-pipeline.test.ts'),
      'utf8',
    )
    const exampleReadme = readFileSync(join(exampleDir, 'README.md'), 'utf8')

    // Mandatory E2E assertions: never conditionally skip when [data-mn-root] is missing.
    expect(e2eSpec).not.toMatch(/if\s*\(\s*\(?\s*await\s+\w+\.count\(\)\s*\)?\s*>\s*0\s*\)/)
    expect(e2eSpec).toContain(
      "await expect(page.locator('[data-mn-root][data-mn-has-notes]')).toHaveCount(1)",
    )
    expect(e2eSpec).toContain("await expect(page.locator('[data-mn-root]')).toHaveCount(1)")
    for (const fn of [
      'assertMarginNotesDesktopGeometry',
      'assertMarginNotesSwitchToggle',
      'assertMarginNotesPhonePanel',
      'assertMarginNotesTapTargets',
      'assertMarginNotesPlainDocument',
    ]) {
      expect(e2eSpec).toContain(fn)
    }

    // Composite hooks + runtime-generated secrets + zero em-dashes across example and static templates.
    expect(exampleHooks).toContain('composeAnnotatedSiteHooks')
    expect(exampleHooks).toContain('mergeBuildSiteHooks')
    expect(exampleTest).toContain('randomBytes')
    for (const content of [e2eSpec, exampleHooks, exampleTest, exampleReadme]) {
      expect(content).not.toContain('\u2014')
      expect(content).not.toMatch(/\bdsk-[A-Za-z0-9_-]{8,}/)
    }

    // Scaffolded static-node project validates declared fields, invalid tags, empty bodies,
    // composite seeded-cache hooks offline, localhost prose vs deployment URLs, and runtime secrets.
    const dir = makeTempDir('mlcl-w29e-static-')
    await createStaticNodeProject(dir, 'static-w29e')
    const buildTestSrc = readFileSync(join(dir, 'src', '__tests__', 'build.test.ts'), 'utf8')
    expect(buildTestSrc).not.toMatch(/\bdsk-[A-Za-z0-9_-]{8,}/)
    expect(buildTestSrc).toContain('randomBytes')
    expect(buildTestSrc).not.toContain('\u2014')

    const mode = installStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const contentMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'content.ts')).href}?t=${Date.now()}`
    )) as {
      loadPosts: (
        postsDir: string,
        opt?: { strict?: boolean; requiredFields?: readonly string[]; requireBody?: boolean },
      ) => Promise<Array<{ slug: string }>>
    }
    const hooksMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
    )) as {
      composeSiteHooks: (...layers: Array<Record<string, unknown>>) => Record<string, unknown>
      defineSiteHooks: (h: Record<string, unknown>) => Record<string, unknown>
    }
    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ postCount: number }>
    }

    const writeCase = (name: string, filename: string, md: string): string => {
      const p = join(dir, name)
      mkdirSync(p, { recursive: true })
      writeFileSync(join(p, filename), md)
      return p
    }

    const missingMeta = writeCase(
      'case-missing-meta',
      'a.md',
      '---\ntitle: A\ndate: 2026-05-01\ndescription: Desc\ntags: [ok]\n---\n\nBody.\n',
    )
    await expect(
      contentMod.loadPosts(missingMeta, { strict: true, requiredFields: ['author'] }),
    ).rejects.toThrow(/author/i)

    const badTags = writeCase(
      'case-bad-tags',
      'b.md',
      '---\ntitle: B\ndate: 2026-05-01\ndescription: Desc\ntags: not-array\n---\n\nBody.\n',
    )
    await expect(contentMod.loadPosts(badTags)).rejects.toThrow(/invalid "tags"/i)

    const emptyBody = writeCase(
      'case-empty-body',
      'c.md',
      '---\ntitle: C\ndate: 2026-05-01\ndescription: Desc\ntags: [ok]\n---\n\n   \n',
    )
    await expect(contentMod.loadPosts(emptyBody)).rejects.toThrow(/empty body/i)
    await expect(contentMod.loadPosts(emptyBody, { requireBody: false })).resolves.toHaveLength(1)

    // Prose mentioning localhost passes; invalid deployment URL fails; composite hooks run offline.
    const localUrl = ['http:', '//localhost:3000'].join('')
    const okPosts = writeCase(
      'case-local-prose',
      'local-guide.md',
      `---\ntitle: Local Guide\ndate: 2026-05-01\ndescription: Local dev.\ntags: [dev]\n---\n\nRun at \`${localUrl}\`.\n`,
    )
    const composed = hooksMod.composeSiteHooks(
      hooksMod.defineSiteHooks({
        extraFiles: () => ({ 'cache-marker.json': '{"seeded":true}\n' }),
      }),
      {
        validateDist: (distDir: string) => {
          if (!existsSync(join(distDir, 'cache-marker.json'))) {
            throw new Error('Missing cache-marker.json')
          }
        },
      },
    )
    const okOut = join(dir, 'dist-ok')
    await buildMod.buildSite(
      {
        rootDir: dir,
        postsDir: okPosts,
        publicDir: join(dir, 'public'),
        outDir: okOut,
        siteUrl: 'https://docs.example.com',
        basePath: '/',
      },
      composed,
    )
    expect(readFileSync(join(okOut, 'posts', 'local-guide', 'index.html'), 'utf8')).toContain(
      localUrl,
    )

    await expect(
      buildMod.buildSite(
        {
          rootDir: dir,
          postsDir: okPosts,
          publicDir: join(dir, 'public'),
          outDir: join(dir, 'dist-bad-deploy-url'),
          siteUrl: 'https://docs.example.com',
          basePath: '/',
        },
        {
          renderPost: async ({ defaultRender }: { defaultRender: () => Promise<string> }) =>
            (await defaultRender()).replace('</body>', `<a href="${localUrl}/bad">Bad</a></body>`),
        },
      ),
    ).rejects.toThrow(/Local deployment URL/i)
  })
})

describe('Wave 29e Stream E4: lazy optional peer retention, zero em-dashes, and compact check diagnostics', () => {
  it('retains installed lazy optional peers declared in node_modules/<pkg>/package.json while flagging genuinely unused packages (I48)', () => {
    const dir = makeTempDir('mlcl-w29e-lazy-peers-')
    mkdirSync(join(dir, 'src'), { recursive: true })
    mkdirSync(join(dir, 'node_modules', '@molecule', 'api-static-site'), { recursive: true })

    // Simulate @molecule/api-static-site declaring its lazy ./annotated optional peers in package.json.
    writeFileSync(
      join(dir, 'node_modules', '@molecule', 'api-static-site', 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        version: '1.0.4',
        dependencies: {
          '@molecule/api-sitemap-xml': '1.1.1',
          '@molecule/api-static-verify': '1.1.2',
        },
        peerDependencies: {
          '@molecule/api-sitemap': '^1.1.0',
          '@molecule/api-ai-summarization-llm': '^1.0.0',
          '@molecule/api-agent-transcript-autodetect': '^1.0.0',
          '@molecule/api-text-provenance': '^1.0.0',
          '@molecule/app-margin-notes-html': '^1.0.0',
          '@molecule/app-markdown-marked': '^1.0.0',
        },
        peerDependenciesMeta: {
          '@molecule/api-ai-summarization-llm': { optional: true },
          '@molecule/api-agent-transcript-autodetect': { optional: true },
          '@molecule/api-text-provenance': { optional: true },
          '@molecule/app-margin-notes-html': { optional: true },
          '@molecule/app-markdown-marked': { optional: true },
        },
      }),
    )

    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'annotated-docs-site',
        molecule: { projectType: 'static' },
        dependencies: {
          '@molecule/api-static-site': '1.0.4',
          '@molecule/api-ai-summarization': '1.0.0',
          '@molecule/api-ai-summarization-llm': '1.0.0',
          '@molecule/api-agent-transcript': '1.0.0',
          '@molecule/api-agent-transcript-autodetect': '1.0.0',
          '@molecule/api-text-provenance': '1.0.0',
          '@molecule/app-margin-notes-html': '1.0.0',
          '@molecule/app-markdown-marked': '1.0.0',
          // Genuinely unused package not imported and not a dep/peer of any used package:
          '@molecule/api-emails-resend': '1.0.0',
        },
      }),
    )

    // Source only imports @molecule/api-static-site/annotated (never imports the lazy adapters directly).
    writeFileSync(
      join(dir, 'src', 'site-hooks.ts'),
      "import { createAnnotatedSiteHooks } from '@molecule/api-static-site/annotated'\nexport const hooks = createAnnotatedSiteHooks()\n",
    )

    const unused = findUnusedMoleculePackages(dir, getRawRegistry())
    expect(unused).not.toContain('@molecule/api-static-site')
    expect(unused).not.toContain('@molecule/api-ai-summarization-llm')
    expect(unused).not.toContain('@molecule/api-ai-summarization')
    expect(unused).not.toContain('@molecule/api-agent-transcript-autodetect')
    expect(unused).not.toContain('@molecule/api-agent-transcript')
    expect(unused).not.toContain('@molecule/api-text-provenance')
    expect(unused).not.toContain('@molecule/app-margin-notes-html')
    expect(unused).not.toContain('@molecule/app-markdown-marked')
    expect(unused).toContain('@molecule/api-emails-resend')

    // Quality check warning mirrors findUnusedMoleculePackages accurately.
    const qc = runStaticQualityChecks(dir, dir)
    const unusedWarning = qc.warnings.find((w) => w.includes('never imported in this workspace'))
    expect(unusedWarning).toContain('@molecule/api-emails-resend')
    expect(unusedWarning).not.toContain('@molecule/app-margin-notes-html')
    expect(unusedWarning).not.toContain('@molecule/api-agent-transcript-autodetect')
    expect(unusedWarning).not.toContain('\u2014')

    // Negative control: an UNINSTALLED optional peer must NOT transitively exempt its own peers.
    const negDir = makeTempDir('mlcl-w29e-uninstalled-opt-peer-')
    mkdirSync(join(negDir, 'src'), { recursive: true })
    mkdirSync(join(negDir, 'node_modules', '@molecule', 'api-static-site'), { recursive: true })
    writeFileSync(
      join(negDir, 'node_modules', '@molecule', 'api-static-site', 'package.json'),
      JSON.stringify({
        name: '@molecule/api-static-site',
        peerDependencies: {
          '@molecule/api-ai-summarization-llm': '^1.0.0',
        },
        peerDependenciesMeta: {
          '@molecule/api-ai-summarization-llm': { optional: true },
        },
      }),
    )
    writeFileSync(
      join(negDir, 'package.json'),
      JSON.stringify({
        name: 'plain-static-site',
        dependencies: {
          '@molecule/api-static-site': '1.0.4',
          // Installed without @molecule/api-ai-summarization-llm and never imported -> must stay flagged!
          '@molecule/api-ai-summarization': '1.0.0',
        },
      }),
    )
    writeFileSync(
      join(negDir, 'src', 'build.ts'),
      "import { buildSite } from '@molecule/api-static-site'\nexport { buildSite }\n",
    )
    const negUnused = findUnusedMoleculePackages(negDir, getRawRegistry())
    expect(negUnused).toContain('@molecule/api-ai-summarization')
  })

  it('emits zero em-dashes in check.ts, check-quality.ts, remove-package.ts, and formatted check reports while keeping compact grouped diagnostics (B139/B220/B254) and fingerprint reuse', async () => {
    for (const rel of [
      'src/lib/check.ts',
      'src/lib/check-quality.ts',
      'src/lib/remove-package.ts',
    ]) {
      expect(readFileSync(join(MLCL_ROOT, rel), 'utf8'), rel).not.toContain('\u2014')
    }

    // Empty and non-empty manifests contain zero em-dashes.
    expect(formatManifest({ dir: 'dist', count: 0, paths: [] })).not.toContain('\u2014')
    expect(
      formatManifest({ dir: 'dist', count: 2, paths: ['dist/index.html', 'dist/app.js'] }),
    ).not.toContain('\u2014')

    // B139 replay: 120 raw-class-names errors + 1 unused-vars error stay compact and grouped.
    const b139Lines = ['/proj/app/src/pages/Feed.tsx']
    for (let i = 1; i <= 120; i++) {
      b139Lines.push(
        `  ${i}:5  error  Avoid raw Tailwind class name "px-4"  molecule-local/no-raw-class-names`,
      )
    }
    b139Lines.push(
      '  121:7  error  "staleVar" is assigned a value but never used  @typescript-eslint/no-unused-vars',
    )
    const b139Extracted = extractStepErrors(
      'lint',
      b139Lines.join('\n'),
      '/proj',
      '/proj/app',
      true,
    )
    expect(b139Extracted.total).toBe(121)
    expect(b139Extracted.errors.length).toBeLessThanOrEqual(12)
    expect(b139Extracted.errors.some((e) => e.includes('molecule-local/no-raw-class-names'))).toBe(
      true,
    )
    expect(b139Extracted.errors.some((e) => e.includes('@typescript-eslint/no-unused-vars'))).toBe(
      true,
    )

    // B220 + B254 replay: compact report surfaces distinct unit/e2e/lint failures with zero em-dashes.
    const combinedReport = formatCheckReport(
      [
        {
          kind: 'lint',
          name: 'lint (api)',
          status: 'failed',
          durationMs: 900,
          errors: [
            'api/src/handlers/seed.ts:14: Direct write to package-owned table "users" (molecule-local/no-direct-resource-table-writes)',
          ],
          errorTotal: 1,
          logPath: '/tmp/lint-api.log',
        },
        {
          kind: 'lint',
          name: 'lint (app)',
          status: 'failed',
          durationMs: 1100,
          errors: b139Extracted.errors,
          errorTotal: b139Extracted.total,
          logPath: '/tmp/lint-app.log',
        },
        {
          kind: 'unit',
          name: 'unit (app)',
          status: 'failed',
          durationMs: 5100,
          errors: ['FAIL app/src/components/Header.test.tsx: Test timed out in 5000ms.'],
          errorTotal: 1,
          logPath: '/tmp/unit-app.log',
        },
        {
          kind: 'e2e',
          name: 'e2e (app)',
          status: 'failed',
          durationMs: 3200,
          errors: [
            'app/e2e/blog.spec.ts:15: Expected HTTP response count mismatch in phase "signed-out-load" for GET /api/users/me (401): expected 1, observed 0.',
          ],
          errorTotal: 1,
          logPath: '/tmp/e2e-app.log',
        },
        {
          kind: 'build',
          name: 'build (api)',
          status: 'passed',
          durationMs: 400,
          errors: [],
          errorTotal: 0,
          logPath: '/tmp/build-api.log',
          reused: true,
          reuseReason: 'unchanged workspace inputs',
        },
        {
          kind: 'serve',
          name: 'serve',
          status: 'skipped',
          durationMs: 0,
          errors: [],
          errorTotal: 0,
          logPath: '',
          reason: 'deferred: fix lint first',
        },
      ],
      10_700,
    )
    expect(combinedReport).not.toContain('\u2014')
    expect(combinedReport.length).toBeLessThan(4_000)
    expect(combinedReport).toContain('more in the full log: /tmp/lint-app.log')
    expect(combinedReport).toContain('no-direct-resource-table-writes')
    expect(combinedReport).toContain('Header.test.tsx')
    expect(combinedReport).toContain('reused (unchanged workspace inputs)')
    expect(combinedReport).toContain(
      'Rerun after fixing: npx mlcl check --steps lint,unit,e2e,serve',
    )

    // Fingerprint reuse works end-to-end and report stays em-dash-free.
    const reuseDir = makeTempDir('mlcl-w29e-reuse-')
    writeFileSync(
      join(reuseDir, 'package.json'),
      JSON.stringify({
        name: 'reuse-check-demo',
        scripts: { typecheck: 'true', lint: 'true' },
      }),
    )
    const first = await runCheckLocal(
      reuseDir,
      { steps: ['typecheck', 'lint'] },
      { budgetMs: 30_000 },
    )
    if ('error' in first) throw new Error(first.error)
    expect(first.ok).toBe(true)
    expect(first.report).not.toContain('\u2014')

    const second = await runCheckLocal(
      reuseDir,
      { steps: ['typecheck', 'lint'] },
      { budgetMs: 30_000 },
    )
    if ('error' in second) throw new Error(second.error)
    expect(second.ok).toBe(true)
    expect(second.results.every((r) => r.reused === true)).toBe(true)
    expect(second.report).toContain('reused (unchanged workspace inputs)')
    expect(second.report).not.toContain('\u2014')
  })
})
