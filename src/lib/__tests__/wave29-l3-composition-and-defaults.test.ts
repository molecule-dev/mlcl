// @vitest-environment node
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import type { AISummarizationProvider } from '@molecule/api-ai-summarization'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { ProvenancePublicationError } from '@molecule/api-text-provenance'

import { processAnnotatedDocument } from '../../../templates/.agents/skills/examples/content/static-annotated-docs/api/lib/document-pipeline.js'
import { runStaticQualityChecks } from '../check-quality.js'
import { parseExampleFrontmatter, rankExamples } from '../example-search.js'
import {
  createFullStackProject,
  createStaticNodeProject,
  ensureE2EFiles,
  ensureE2EManifest,
  ensureReadmeMd,
  ensureStaticNodeE2EFiles,
  scaffoldSecurityWorkflow,
} from '../scaffold.js'
import { installStaticNodeTestDeps } from './static-node-test-deps.js'

const MLCL_ROOT = resolve(import.meta.dirname, '../../..')
const EXAMPLES_ROOT = join(MLCL_ROOT, 'templates', '.agents', 'skills', 'examples')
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

describe('Wave 29 L3: runnable composition examples (M1-M3 + authenticated HTTP/E2E)', () => {
  it('executes the static-annotated-docs example end-to-end against real M1, M2, and M3 packages', async () => {
    const dir = makeTempDir('mlcl-l3-docs-')
    const cacheFilePath = join(dir, '.cache', 'summaries.json')

    const sampleHandbook = [
      'Operational runbook for our distributed job scheduler and worker fleet.',
      '',
      '## Queue Partitioning',
      '',
      'Worker pools shard incoming jobs across deterministic hash buckets so retries land on the same hot cache shard while keeping lease expiration bounded during rolling deployments and unplanned node restarts.',
      '',
      '- Verify lease heartbeat before reclaiming work.',
      '- Verify lease heartbeat before reclaiming work.',
    ].join('\n')

    const stubSummarizer: AISummarizationProvider = {
      name: 'handbook-stub',
      async summarize() {
        return {
          summary: 'Hash-bucketed worker pools preserve cache locality and bound lease retries.',
          model: 'summary-model-v2',
          withinCap: true,
        }
      },
    }

    // 1. Cold build populates .cache/summaries.json.
    const populated = await processAnnotatedDocument({
      markdown: sampleHandbook,
      cacheFilePath,
      summarizers: [stubSummarizer],
      minSummaryWords: 20,
      saveCache: true,
    })
    expect(populated.summaries).toHaveLength(1)
    expect(populated.summaries[0]?.available).toBe(true)
    expect(populated.summaries[0]?.cached).toBe(false)

    // 2. Offline keyless rebuild passes summarizers: [] straight through and reuses the cache.
    const offline = await processAnnotatedDocument({
      markdown: sampleHandbook,
      cache: createFileSummaryCache(cacheFilePath),
      summarizers: [],
      minSummaryWords: 20,
      saveCache: false,
    })
    const cachedRow = offline.summaries[0]!
    expect(cachedRow.available).toBe(true)
    if (cachedRow.available) {
      expect(cachedRow.cached).toBe(true)
      expect(cachedRow.model).toBe('summary-model-v2')
      expect(cachedRow.summary).toContain('Hash-bucketed worker pools')
    }

    // M2: Zero sessions preserve real original word counts and isolate auxiliary summary models.
    expect(offline.provenance.words).toBeGreaterThan(25)
    expect(offline.provenance.aiWords).toBe(0)
    expect(offline.provenance.aiShare).toBe(0)
    expect(offline.provenance.models).toEqual([])
    expect(offline.provenance.auxiliary).toHaveLength(1)
    expect(offline.provenance.auxiliary[0]?.sectionId).toBe('queue-partitioning')
    expect(offline.provenance.auxiliary[0]?.contentHash).toBe(cachedRow.contentKey)
    expect(offline.provenance.auxiliary[0]?.sectionId).not.toBe(
      offline.provenance.auxiliary[0]?.contentHash,
    )

    // M3: Strict-CSP external assets emitted cleanly.
    expect(offline.layout.hasNotes).toBe(true)
    expect(offline.assets['margin-notes.css']).toContain('[data-mn-root]')
    expect(offline.assets['margin-notes.js']).toBeTruthy()

    // 3. Cold miss with summarizers: [] degrades cleanly to provider-missing with zero prose fallback.
    const coldMiss = await processAnnotatedDocument({
      markdown: sampleHandbook,
      cacheFilePath: join(dir, 'cold.json'),
      summarizers: [],
      minSummaryWords: 20,
      saveCache: false,
    })
    expect(coldMiss.summaries[0]?.available).toBe(false)
    if (!coldMiss.summaries[0]!.available) {
      expect(coldMiss.summaries[0]!.reason).toBe('provider-missing')
    }
    expect(coldMiss.layout.hasNotes).toBe(false)
    expect(coldMiss.assets['margin-notes.js']).toBeUndefined()

    // 4. AI-attributed prose separates authoring models from auxiliary models and annotates pieces via AST.
    const authoredSessions: AgentSession[] = [
      {
        format: 'codex',
        harness: 'Codex',
        model: 'author-model-v3',
        turns: [
          { role: 'user', text: 'Document how queue partitioning handles retries.', files: [] },
          {
            role: 'assistant',
            model: 'author-model-v3',
            text: 'Worker pools shard incoming jobs across deterministic hash buckets so retries land on the same hot cache shard while keeping lease expiration bounded during rolling deployments and unplanned node restarts.',
            files: [],
          },
        ],
      },
    ]
    const attributed = await processAnnotatedDocument({
      markdown: sampleHandbook,
      sessions: authoredSessions,
      cache: createFileSummaryCache(cacheFilePath),
      summarizers: [],
      minSummaryWords: 20,
      saveCache: false,
    })
    expect(attributed.provenance.models).toEqual(['author-model-v3'])
    expect(attributed.provenance.aiWords).toBeGreaterThan(0)
    expect(attributed.layout.html).toContain('data-mn-marked')
    expect(attributed.provenance.auxiliary[0]?.available).toBe(true)

    // 5. Unresolved AI session metadata fails loudly with ProvenancePublicationError in strict mode.
    const unresolvedSessions: AgentSession[] = [
      {
        format: 'codex',
        harness: 'Codex',
        turns: [
          { role: 'user', text: 'Document how queue partitioning handles retries.', files: [] },
          {
            role: 'assistant',
            text: 'Worker pools shard incoming jobs across deterministic hash buckets so retries land on the same hot cache shard while keeping lease expiration bounded during rolling deployments and unplanned node restarts.',
            files: [],
          },
        ],
      },
    ]
    await expect(
      processAnnotatedDocument({
        markdown: sampleHandbook,
        sessions: unresolvedSessions,
        summarizers: [],
        minSummaryWords: 20,
      }),
    ).rejects.toThrow(ProvenancePublicationError)
  })

  it('indexes both new examples for find_example discovery with zero em-dashes', () => {
    const slicePairs = [
      ['content', 'static-annotated-docs'],
      ['auth', 'authenticated-api-e2e-tests'],
    ] as const

    const entries = slicePairs.map(([category, feature]) => {
      const readmePath = join(EXAMPLES_ROOT, category, feature, 'README.md')
      const md = readFileSync(readmePath, 'utf8')
      expect(md, readmePath).not.toContain('\u2014')
      const fm = parseExampleFrontmatter(md)
      return {
        category,
        feature,
        path: `.agents/skills/examples/${category}/${feature}`,
        name: fm.name ?? feature,
        intent: fm.intent ?? '',
        keywords: fm.keywords ?? [],
        planPhrases: fm.planPhrases,
      }
    })

    const docsMatch = rankExamples(entries, 'static site margin notes summaries provenance')
    expect(docsMatch[0]?.feature).toBe('static-annotated-docs')

    const authTestMatch = rankExamples(
      entries,
      'authenticated API integration test logout token revocation Playwright role locators',
    )
    expect(authTestMatch[0]?.feature).toBe('authenticated-api-e2e-tests')

    // Verify zero em-dashes across every file in both examples.
    for (const rel of [
      'content/static-annotated-docs/README.md',
      'content/static-annotated-docs/api/lib/document-pipeline.ts',
      'content/static-annotated-docs/api/__tests__/document-pipeline.test.ts',
      'content/static-annotated-docs/app/e2e/annotated-docs.spec.ts',
      'auth/authenticated-api-e2e-tests/README.md',
      'auth/authenticated-api-e2e-tests/api/__tests__/auth-and-notes.test.ts',
      'auth/authenticated-api-e2e-tests/app/e2e/auth-and-navigation.spec.ts',
    ]) {
      const src = readFileSync(join(EXAMPLES_ROOT, rel), 'utf8')
      expect(src, rel).not.toContain('\u2014')
    }
  })
})

describe('Wave 29 L3: static-node template cleanup, trust guarantees, and hostile-content safety', () => {
  it('runs the scaffolded build.test.ts suite cleanly against real @molecule packages (dates, localhost prose vs deployment URLs, XSS/XML sanitization)', async () => {
    const dir = makeTempDir('mlcl-l3-static-suite-')
    await createStaticNodeProject(dir, 'runbook-docs')
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)
    await scaffoldSecurityWorkflow(dir, 'project')
    await ensureReadmeMd(dir, 'runbook-docs', 'static', 'none', [], { hasJwtKeys: false })

    // 1. Static SECURITY.md omits DataStore / full-stack API debris, and generic "project" never produces "for project.".
    const securityMd = readFileSync(join(dir, 'SECURITY.md'), 'utf8')
    expect(securityMd).not.toContain('DataStore')
    expect(securityMd).not.toContain('full-stack APIs')
    expect(securityMd).toContain('@molecule/api-static-verify')
    expect(securityMd).toContain('npm audit --audit-level=moderate')
    expect(securityMd).toContain('eslint-plugin-security')
    expect(securityMd).toMatch(/zricethezav\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/)
    expect(securityMd).not.toContain('\u2014')
    expect(securityMd).not.toMatch(/^project ships/m)

    const gitleaksToml = readFileSync(join(dir, '.gitleaks.toml'), 'utf8')
    expect(gitleaksToml).not.toContain('for project.')
    expect(gitleaksToml).not.toContain('title = "project secret-scan config"')

    // 2. Static e2e/smoke.spec.ts uses accessible role locators and has zero full-stack AuthGuard/API noise.
    const smokeSpec = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(smokeSpec).toContain("getByRole('navigation', { name: 'Primary' })")
    expect(smokeSpec).toContain("getByRole('link', { name: 'Posts' })")
    expect(smokeSpec).not.toContain('AuthGuard')
    expect(smokeSpec).not.toContain('/api/users/me')
    expect(smokeSpec).not.toContain('Acme Corp')
    expect(smokeSpec).not.toContain('\u2014')

    // 3. content.ts delegates date validation to @molecule/api-content-markdown (no redundant checkDate).
    const contentTs = readFileSync(join(dir, 'src', 'content.ts'), 'utf8')
    expect(contentTs).not.toContain('function checkDate')
    expect(contentTs).not.toContain('checkDate(')

    // 4. Execute the generated src/__tests__/build.test.ts directly using Vitest against real packages!
    const mode = installStaticNodeTestDeps(dir)
    if (mode !== 'stubs') {
      const vitestBin = resolve(MLCL_ROOT, '../node_modules/.bin/vitest')
      const localVitest = existsSync(vitestBin)
        ? vitestBin
        : resolve(MLCL_ROOT, 'node_modules/.bin/vitest')
      const out = execFileSync(localVitest, ['run', 'src/__tests__/build.test.ts'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      expect(out).toContain('8 passed')
    }
  })

  it('preserves prior dist output on rollback when a subsequent build fails validation', async () => {
    const dir = makeTempDir('mlcl-l3-rollback-')
    await createStaticNodeProject(dir, 'research-notes')
    const mode = installStaticNodeTestDeps(dir)
    if (mode === 'stubs') return

    const buildMod = (await import(
      `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
    )) as {
      buildSite: (
        overrides?: Record<string, unknown>,
        hooks?: Record<string, unknown>,
      ) => Promise<{ outDir: string; postCount: number }>
    }

    const postsDir = join(dir, 'posts')
    const publicDir = join(dir, 'public')
    const outDir = join(dir, 'dist')
    writeFileSync(
      join(postsDir, 'note-one.md'),
      '---\ntitle: Lab Note 1\ndate: 2026-06-01\n---\n\nInitial verified note.\n',
    )
    await buildMod.buildSite({
      rootDir: dir,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://lab.example.com',
    })
    const priorIndex = readFileSync(join(outDir, 'index.html'), 'utf8')
    expect(priorIndex).toContain('Lab Note 1')

    // Introduce an invalid front-matter date and verify failed build preserves prior dist/.
    writeFileSync(
      join(postsDir, 'broken-note.md'),
      '---\ntitle: Broken\ndate: next week\n---\n\nShould abort.\n',
    )
    await expect(
      buildMod.buildSite({
        rootDir: dir,
        postsDir,
        publicDir,
        outDir,
        siteUrl: 'https://lab.example.com',
      }),
    ).rejects.toThrow(/broken-note\.md.*not a date/i)

    expect(readFileSync(join(outDir, 'index.html'), 'utf8')).toBe(priorIndex)
  })
})

describe('Wave 29 L3: full-stack template defaults (non-blog domain, DTOs, logout revocation, role locators, local ports)', () => {
  it('scaffolds starter auth.test.ts with shared DTOs + assertLogoutRevokes, clean README ports, and accessible E2E role-locator defaults on a non-blog domain', async () => {
    const dir = makeTempDir('mlcl-l3-inventory-')
    await createFullStackProject(
      dir,
      'lab-inventory',
      'react',
      '',
      {},
      ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
      undefined,
      'express',
      {},
      'copy',
      ['en'],
      ['auth'],
      undefined,
      true,
    )
    await ensureE2EFiles(join(dir, 'app'))
    await scaffoldSecurityWorkflow(dir, 'project')
    await ensureReadmeMd(dir, 'lab-inventory', 'full-stack', 'react', [], { hasJwtKeys: true })

    // 1. Starter api/src/__tests__/auth.test.ts imports shared DTOs and exercises assertLogoutRevokes.
    const authTestPath = join(dir, 'api', 'src', '__tests__', 'auth.test.ts')
    expect(existsSync(authTestPath)).toBe(true)
    const authTestSrc = readFileSync(authTestPath, 'utf8')
    expect(authTestSrc).toContain("from '../types/contracts.js'")
    expect(authTestSrc).toContain("from '../test-utils/testServer.js'")
    expect(authTestSrc).toContain('assertLogoutRevokes')
    expect(authTestSrc).toContain('/api/users/log-in')
    expect(authTestSrc).not.toContain('\u2014')

    // 2. api/src/test-utils/testServer.ts imports shared AuthResponse/AuthUser from ../types/contracts.js.
    const testServerSrc = readFileSync(
      join(dir, 'api', 'src', 'test-utils', 'testServer.ts'),
      'utf8',
    )
    expect(testServerSrc).toContain("from '../types/contracts.js'")
    expect(testServerSrc).not.toContain('\u2014')

    // 3. Generated app/e2e/smoke.spec.ts documents accessible getByRole locators avoiding header a[href="/"] collisions.
    const smokeSpec = readFileSync(join(dir, 'app', 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(smokeSpec).toContain('getByRole')
    expect(smokeSpec).toContain('header a[href="/"]')
    expect(smokeSpec).not.toContain('\u2014')

    // 4. Generated README.md documents local Vite :3000 and API :4000, never sandbox-only :5173.
    const readme = readFileSync(join(dir, 'README.md'), 'utf8')
    expect(readme).toContain('http://localhost:3000')
    expect(readme).toContain('http://localhost:4000')
    expect(readme).not.toContain(':5173')
    expect(readme).not.toContain('\u2014')

    // 5. Starter auth.test.ts does NOT vacuously bypass custom domain handler 400/403/DELETE/PATCH/restart quality gates.
    const apiDir = join(dir, 'api')
    const apiPkg = JSON.parse(readFileSync(join(apiDir, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
    }
    apiPkg.dependencies = {
      ...(apiPkg.dependencies ?? {}),
      '@molecule/api-database-sqlite': '1.0.0',
      '@molecule/api-resource-user': '1.0.0',
    }
    writeFileSync(join(apiDir, 'package.json'), JSON.stringify(apiPkg, null, 2))
    mkdirSync(join(apiDir, 'src', 'handlers'), { recursive: true })
    writeFileSync(
      join(apiDir, 'src', 'handlers', 'auth.ts'),
      "import { Router } from 'express'\nconst r = Router()\nr.post('/users/logout', (_req, res) => res.json({ ok: true }))\nexport default r\n",
    )
    writeFileSync(
      join(apiDir, 'src', 'handlers', 'equipment.ts'),
      "import { Router } from 'express'\nconst r = Router()\nr.get('/', (_req, res) => res.json([]))\nr.patch('/:id', (_req, res) => res.json({}))\nr.delete('/:id', (_req, res) => res.status(204).end())\nexport default r\n",
    )

    const qc = runStaticQualityChecks(dir, apiDir)
    // Starter auth.test.ts satisfies login, 401, logout revocation, and HTTP-test contracts DTO checks:
    expect(qc.errors.some((e) => e.includes('logout-revocation'))).toBe(false)
    expect(
      qc.errors.some((e) => e.includes('API HTTP tests ignore api/src/types/contracts.ts')),
    ).toBe(false)
    expect(qc.errors.some((e) => e.includes('POST /api/users/log-in'))).toBe(false)
    // While still requiring domain tests for 400, 403, DELETE, PATCH, and restart():
    expect(qc.errors.some((e) => e.includes('400 Bad Request'))).toBe(true)
    expect(qc.errors.some((e) => e.includes('403 Forbidden'))).toBe(true)
    expect(qc.errors.some((e) => e.includes('DELETE endpoints'))).toBe(true)
    expect(qc.errors.some((e) => e.includes('PUT/PATCH update endpoints'))).toBe(true)
    expect(qc.errors.some((e) => e.includes('restart persistence'))).toBe(true)

    // 6. Execute the generated starter auth.test.ts against a live revoking HTTP auth server!
    const testingCandidates = [
      resolve(MLCL_ROOT, 'node_modules/@molecule/api-testing'),
      resolve(MLCL_ROOT, '../node_modules/@molecule/api-testing'),
    ]
    const workspaceTestingPkg =
      testingCandidates.find((p) => existsSync(p)) ?? testingCandidates[0]!
    const localMolDir = join(apiDir, 'node_modules', '@molecule')
    mkdirSync(localMolDir, { recursive: true })
    if (existsSync(workspaceTestingPkg)) {
      symlinkSync(workspaceTestingPkg, join(localMolDir, 'api-testing'))
    }
    const localVitest = existsSync(resolve(MLCL_ROOT, '../node_modules/.bin/vitest'))
      ? resolve(MLCL_ROOT, '../node_modules/.bin/vitest')
      : resolve(MLCL_ROOT, 'node_modules/.bin/vitest')

    // Symlink vitest deps so vitest resolves cleanly in the temp apiDir.
    const rootNodeModules = existsSync(resolve(MLCL_ROOT, '../node_modules/vitest'))
      ? resolve(MLCL_ROOT, '../node_modules')
      : resolve(MLCL_ROOT, 'node_modules')
    for (const pkgName of ['vitest', '@vitest', 'chai', 'tinypool', 'tinyspy', 'pathe']) {
      const srcPkg = join(rootNodeModules, pkgName)
      const dstPkg = join(apiDir, 'node_modules', pkgName)
      if (existsSync(srcPkg) && !existsSync(dstPkg)) {
        mkdirSync(dirname(dstPkg), { recursive: true })
        symlinkSync(srcPkg, dstPkg)
      }
    }

    writeFileSync(
      join(apiDir, 'src', 'server.ts'),
      [
        "import { createServer } from 'node:http'",
        'export async function create() {',
        '  const users = new Map<string, { id: string; email: string; password: string }>()',
        '  const activeTokens = new Map<string, string>()',
        '  let seq = 0',
        '  const readBody = (req: import("node:http").IncomingMessage): Promise<Record<string, string>> =>',
        '    new Promise((res) => {',
        '      const chunks: Buffer[] = []',
        '      req.on("data", (c) => chunks.push(Buffer.from(c)))',
        '      req.on("end", () => {',
        '        try { res(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")) } catch { res({}) }',
        '      })',
        '    })',
        '  const readToken = (req: import("node:http").IncomingMessage): string | undefined => {',
        '    const auth = req.headers.authorization',
        '    if (auth?.startsWith("Bearer ")) return auth.slice(7)',
        '    const m = /(?:^|;\\s*)token=([^;]+)/.exec(req.headers.cookie ?? "")',
        '    return m?.[1]',
        '  }',
        '  return createServer(async (req, res) => {',
        '    const url = req.url ?? "/"',
        '    const method = req.method ?? "GET"',
        '    if (method === "POST" && url === "/api/users") {',
        '      const body = await readBody(req)',
        '      const id = `u-${++seq}`',
        '      const tok = `tok-${seq}`',
        '      users.set(body.email, { id, email: body.email, password: body.password })',
        '      activeTokens.set(tok, body.email)',
        '      res.writeHead(201, { "content-type": "application/json", "set-cookie": `token=${tok}; Path=/; HttpOnly` })',
        '      res.end(JSON.stringify({ user: { id, email: body.email, username: null, name: body.name ?? null, bio: null, avatar: null }, accessToken: tok }))',
        '      return',
        '    }',
        '    if (method === "POST" && url === "/api/users/log-in") {',
        '      const body = await readBody(req)',
        '      const u = users.get(body.email)',
        '      if (!u || u.password !== body.password) {',
        '        res.writeHead(403, { "content-type": "application/json" })',
        '        res.end(JSON.stringify({ error: "Invalid credentials" }))',
        '        return',
        '      }',
        '      const tok = `tok-${++seq}`',
        '      activeTokens.set(tok, u.email)',
        '      res.writeHead(200, { "content-type": "application/json", "set-cookie": `token=${tok}; Path=/; HttpOnly` })',
        '      res.end(JSON.stringify({ user: { id: u.id, email: u.email, username: null, name: null, bio: null, avatar: null }, accessToken: tok }))',
        '      return',
        '    }',
        '    if (method === "GET" && url === "/api/users/me") {',
        '      const tok = readToken(req)',
        '      const email = tok ? activeTokens.get(tok) : undefined',
        '      const u = email ? users.get(email) : undefined',
        '      if (!u) {',
        '        res.writeHead(401, { "content-type": "application/json" })',
        '        res.end(JSON.stringify({ error: "Unauthorized" }))',
        '        return',
        '      }',
        '      res.writeHead(200, { "content-type": "application/json" })',
        '      res.end(JSON.stringify({ user: { id: u.id, email: u.email, username: null, name: null, bio: null, avatar: null } }))',
        '      return',
        '    }',
        '    if (method === "POST" && url === "/api/users/logout") {',
        '      const tok = readToken(req)',
        '      if (tok) activeTokens.delete(tok)',
        '      res.writeHead(200, { "content-type": "application/json", "set-cookie": "token=; Path=/; Max-Age=0" })',
        '      res.end(JSON.stringify({ ok: true }))',
        '      return',
        '    }',
        '    res.writeHead(404); res.end()',
        '  })',
        '}',
      ].join('\n'),
    )

    if (existsSync(workspaceTestingPkg)) {
      const vitestOut = execFileSync(localVitest, ['run', 'src/__tests__/auth.test.ts'], {
        cwd: apiDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      expect(vitestOut).toContain('2 passed')
    }
  })
})
