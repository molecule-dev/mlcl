import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { runCheckLocal } from '../check.js'
import {
  classifyStaticQualityRule,
  runStaticQualityChecks,
  type StaticQualityResult,
} from '../check-quality.js'
import { analyzeUnusedMoleculePackages, findUnusedMoleculePackages } from '../remove-package.js'
import { envExampleLines } from '../scaffold.js'

const dirs: string[] = []

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

function makeWorkspace(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-quality-'))
  dirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel)
    mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true })
    writeFileSync(full, content)
  }
  return dir
}

describe('runStaticQualityChecks', () => {
  it('passes cleanly on well-structured Molecule API and app workspaces', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'demo-api',
        dependencies: { '@molecule/api-database': '1.0.0', '@molecule/api-search': '1.0.0' },
      }),
      'api/migrations/1700000000000_create_items.sql':
        'CREATE TABLE IF NOT EXISTS "items" ("id" uuid PRIMARY KEY);\nCREATE TRIGGER t AFTER INSERT ON "items" BEGIN INSERT INTO "audit"("id") VALUES (new."id"); END;\n',
      'api/src/search.ts':
        "import { createIndex } from '@molecule/api-search'\nexport async function ensure() { await createIndex('items', { fields: { name: 'text' } }) }\n",
      'api/src/__tests__/items.test.ts':
        "import { expect, it } from 'vitest'\nit('rejects unauthorized', async () => {\n  const res = { status: 401 }\n  expect(res.status).toBe(401)\n})\n",
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '5.0.0' },
      }),
      'app/src/App.tsx':
        "export const routes = [{ path: '/', element: null }, { path: '*', element: null }]\n",
      'app/src/pages/Home.tsx':
        "import { getClassMap } from '@molecule/app-ui'\nexport function Home({ viewerId }: { viewerId: string | null }) {\n  const cm = getClassMap()\n  const q = { principal: viewerId ? String(viewerId) : 'public' }\n  return <section aria-label=\"Items\" className={cm.surface}>{q.principal}</section>\n}\n",
      'app/src/bonds/theme.ts': "export const note = 'bg-white is allowed in bonds/'\n",
      'app/src/__tests__/home.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { expect, it } from 'vitest'\nit('renders', async () => {\n  const el = document.createElement('div')\n  const root = createRoot(el)\n  el.querySelector('button')?.click()\n  root.unmount()\n  expect(1).toBe(1)\n})\n",
      'README.md': '# Demo\n\n## Getting Started\n\nRun dev.\n\n## Production\n\nRun start.\n',
    })

    expect(runStaticQualityChecks(root, join(root, 'api'))).toEqual({ errors: [], warnings: [] })
    expect(runStaticQualityChecks(root, join(root, 'app'))).toEqual({ errors: [], warnings: [] })
  })

  it('catches finally-await state lock, hardcoded CSS colors, missing UI mount, silent pagination limit, missing API login/closeDefaultPool, and duplicate README headings', () => {
    const root = makeWorkspace({
      'README.md': '# App\n\n## Getting Started\n\nOne.\n\n## Getting Started\n\nTwo.\n',
      'api/package.json': JSON.stringify({
        name: 'incomplete-api',
        dependencies: {
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/__tests__/api.test.ts':
        "import { expect, it } from 'vitest'\nit('signs up', async () => {\n  const srv = await create(0)\n  const res = await fetch('http://127.0.0.1/api/users')\n  expect(res.status).toBe(201)\n  srv.close()\n})\n",
      'app/package.json': JSON.stringify({
        name: 'incomplete-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '5.0.0' },
      }),
      'app/src/pages/List.tsx': [
        'export function List({ http, setPending, refetch }: { http: { get: (u: string, o: unknown) => Promise<void> }; setPending: (v: null) => void; refetch: () => Promise<void> }) {',
        '  async function run() {',
        '    try { await http.get("/items", { params: { limit: 50 } }) }',
        '    finally { await refetch(); setPending(null) }',
        '  }',
        '  return <button onClick={() => void run()}>Load</button>',
        '}',
      ].join('\n'),
      'app/src/library.css': '.card { background: rgba(255, 255, 255, 0.9); }\n',
      'app/src/__tests__/format.test.ts':
        "import { expect, it } from 'vitest'\nit('formats', () => { expect('a').toBe('a') })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('POST /api/users/log-in'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('closeDefaultPool()'))).toBe(true)
    expect(apiRes.warnings).toEqual([])

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Awaiting inside finally'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('Hardcoded fixed limit/perPage without Pagination')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Custom stylesheet hardcodes raw RGB/hex'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('never mounts a React component'))).toBe(true)
    expect(
      appRes.warnings.some((m) => m.includes("Duplicate README section '## Getting Started'")),
    ).toBe(true)
  })

  it('allows valid inner-finally reset, CSS variable rgb(), paginated lists, and API suites covering log-in + closeDefaultPool', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'good-api',
        dependencies: {
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/__tests__/auth.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { expect, it } from 'vitest'\nit('logs in and restarts', async () => {\n  const srv = await create(0)\n  const res = await fetch('http://127.0.0.1/api/users/log-in')\n  expect(res.status).toBe(200)\n  const bad = await fetch('http://127.0.0.1/api/users/log-in')\n  expect(bad.status).toBe(401)\n  srv.close()\n  await closeDefaultPool()\n})\n",
      'api/src/__tests__/items.test.ts':
        "import { expect, it } from 'vitest'\nit('lists items', async () => {\n  const srv = await create(0)\n  const res = await fetch('http://127.0.0.1/api/items')\n  expect(res.status).toBe(200)\n  srv.close()\n})\n",
      'app/package.json': JSON.stringify({
        name: 'good-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '5.0.0' },
      }),
      'app/src/pages/List.tsx': [
        'export function List({ http, setPending, refetch, Pagination }: { http: { get: (u: string, o: unknown) => Promise<void> }; setPending: (v: null) => void; refetch: () => Promise<void>; Pagination: () => null }) {',
        '  async function run() {',
        '    try { await http.get("/items", { params: { limit: 50, offset: 0 } }) }',
        '    finally { try { await refetch() } finally { setPending(null) } }',
        '  }',
        '  return <><button onClick={() => void run()}>Load</button><Pagination /></>',
        '}',
      ].join('\n'),
      'app/src/layout.css': '#feed { display: grid; color: rgb(var(--fg) / 0.8); }\n',
      'app/src/__tests__/app.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { expect, it } from 'vitest'\nimport { List } from '../pages/List.js'\nexport function mount() { const el = document.createElement('div'); el.querySelector('button')?.click(); return createRoot(el) }\nit('renders List', () => { mount().render(<List http={{ get: async () => {} }} setPending={() => {}} refetch={async () => {}} Pagination={() => null} />); expect(List).toBeDefined() })\nit('handles click', () => { expect(mount).toBeDefined() })\nit('retries on error', () => { expect(true).toBe(true) })\n",
      'app/src/__tests__/format.test.ts':
        "import { expect, it } from 'vitest'\nit('formats', () => { expect('a').toBe('a') })\n",
    })

    expect(runStaticQualityChecks(root, join(root, 'api'))).toEqual({ errors: [], warnings: [] })
    expect(runStaticQualityChecks(root, join(root, 'app'))).toEqual({ errors: [], warnings: [] })
  })

  it('catches broken README npm run scripts and happy-path-only API HTTP tests', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({ name: 'p', scripts: { dev: 'vite', test: 'vitest' } }),
      'README.md':
        '# Real App\n\nRun `npm run test:e2e`.\nOr run `cd app && npm run other:script`.\n',
      'api/package.json': JSON.stringify({
        name: 'bad-api',
        dependencies: {
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/__tests__/posts.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { expect, it } from 'vitest'\nit('ok', async () => {\n  const srv = await create(0)\n  const res = await fetch('http://127.0.0.1/api/users/log-in')\n  expect(res.status).toBe(200)\n  srv.close()\n  await closeDefaultPool()\n})\n",
    })
    const res = runStaticQualityChecks(root, join(root, 'api'))
    expect(res.errors.some((e) => e.includes('only cover happy paths'))).toBe(true)
    const rootRes = runStaticQualityChecks(root, root)
    expect(rootRes.errors.some((e) => e.includes("README.md documents 'npm run test:e2e'"))).toBe(
      true,
    )
  })

  it('catches every frontend defect class (Tailwind palette/hex, static principal, nested Link/Button, Button navigate, roleless div aria-label, missing 404, large CSS)', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'bad-app',
        dependencies: { '@molecule/app-ui': '1.0.0' },
      }),
      'app/src/App.tsx': "export const routes = [{ path: '/', element: null }]\n",
      'app/src/pages/Bad.tsx': [
        'export function Bad() {',
        '  const q = { principal: "editor" }',
        '  return (',
        '    <div aria-label="Toolbar" className="bg-neutral-50 text-neutral-600">',
        '      <Link to="/new"><Button>New</Button></Link>',
        '      <Button onClick={() => navigate("/home")}>Go</Button>',
        '      <span className="bg-[#ffffff]">{q.principal}</span>',
        '    </div>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/custom.css': Array.from({ length: 160 }, (_, i) => `.c${i} { color: red; }`).join(
        '\n',
      ),
    })

    const { errors, warnings } = runStaticQualityChecks(root, join(root, 'app'))
    expect(errors.some((m) => m.includes("Hardcoded Tailwind color 'bg-neutral-50'"))).toBe(true)
    expect(errors.some((m) => m.includes('Static query principal'))).toBe(true)
    expect(errors.some((m) => m.includes('Do not nest <Button> inside <Link>'))).toBe(true)
    expect(errors.some((m) => m.includes('Large custom stylesheet (160 lines)'))).toBe(true)
    expect(warnings.some((m) => m.includes('Use <Link to="...">'))).toBe(true)
    expect(warnings.some((m) => m.includes('aria-label on a roleless <div>'))).toBe(true)
    expect(warnings.some((m) => m.includes("missing a wildcard '*' 404"))).toBe(true)
  })

  it('catches backend, migration, and test hygiene defect classes (loose status, setTimeout sleep, any, eslint-disable, seed migration, module indexReady)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'bad-api',
        dependencies: { '@molecule/api-database': '1.0.0' },
      }),
      'api/migrations/1700000000000_seed.sql':
        'CREATE TABLE IF NOT EXISTS "t" ("id" uuid PRIMARY KEY);\nINSERT INTO "t" VALUES (\'1\');\n',
      'api/src/search.ts':
        'let indexReady = false\nexport function resetSearchIndexCache() { indexReady = false }\n',
      'api/src/__tests__/bad.test.ts': [
        '// eslint-disable-next-line @typescript-eslint/no-explicit-any',
        'const helper = (x: any) => x',
        'expect(res.ok).toBe(false)',
        'await new Promise((r) => setTimeout(r, 20))',
      ].join('\n'),
    })

    const { errors, warnings } = runStaticQualityChecks(root, join(root, 'api'))
    expect(warnings.some((m) => m.includes('Migrations must be schema-only'))).toBe(true)
    expect(errors.some((m) => m.includes('already memoizes createIndex()'))).toBe(true)
    expect(errors.some((m) => m.includes('Loose HTTP status assertion'))).toBe(true)
    expect(errors.some((m) => m.includes('Avoid setTimeout sleep loops'))).toBe(true)
    expect(errors.some((m) => m.includes("Avoid 'any' in tests"))).toBe(true)
    expect(errors.some((m) => m.includes("Avoid 'eslint-disable' in tests"))).toBe(true)
  })

  it('fails runCheckLocal lint step when a static quality violation is present even if eslint exits 0', async () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'proj',
        dependencies: { '@molecule/app-ui': '1.0.0' },
        scripts: { lint: 'node -e "process.exit(0)"' },
      }),
      'src/Page.tsx': 'export const Page = () => <section className="bg-white text-gray-700" />\n',
    })

    const bad = await runCheckLocal(root, { steps: ['lint'] })
    expect('error' in bad).toBe(false)
    if (!('error' in bad)) {
      expect(bad.ok).toBe(false)
      expect(bad.report).toContain("Hardcoded Tailwind color 'bg-white'")
    }

    writeFileSync(join(root, 'src/Page.tsx'), 'export const Page = () => <section />\n')
    const fixed = await runCheckLocal(root, { steps: ['lint'] })
    expect('error' in fixed).toBe(false)
    if (!('error' in fixed)) {
      expect(fixed.ok).toBe(true)
    }
  })

  it('catches weak-model contract, error-swallowing, TOCTOU status update, fat-handler, stub, and empty-UI-test defects', () => {
    const fatBody = Array.from({ length: 190 }, (_, i) => `const line${i} = ${i}`).join('\n')
    const root = makeWorkspace({
      'README.md': '# project\n\nPlaceholder readme.\n',
      'api/package.json': JSON.stringify({
        name: 'weak-api',
        dependencies: { '@molecule/api-database': '1.0.0' },
      }),
      'api/src/types/contracts.ts': 'export interface Item { id: string }\n',
      'api/src/handlers/items.ts': [
        "import { query } from '@molecule/api-database'",
        'function sendError(res: { status: (c: number) => { json: (b: unknown) => void } }) {',
        "  res.status(500).json({ error: 'failed' })",
        '}',
        'export async function approve(id: string, res: { status: (c: number) => { json: (b: unknown) => void } }) {',
        "  const pending = 'pending'",
        '  try {',
        '    await query(`UPDATE "requests" SET "status" = $1 WHERE "id" = $2`, [pending, id])',
        '  } catch {',
        "    res.status(409).json({ error: 'conflict' })",
        '  }',
        '  return sendError',
        '}',
        fatBody,
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'weak-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
        scripts: { test: 'vitest run' },
      }),
      'app/index.html': '<!doctype html><html><head><title>Project</title></head></html>\n',
      'app/src/types/api.d.ts': "export * from '../../../api/src/types/contracts.js'\n",
      'app/src/pages/Items.tsx': 'export const Items = () => <main>Items</main>\n',
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(
      apiRes.errors.some((m) => m.includes('Status-transition UPDATE guards only by id')),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('unconditionally returns 409 Conflict'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('Local handler error helper returns HTTP 500')),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Fat API handler'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('api/src/types/contracts.ts is unused'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) => m.includes('Frontend never imports shared API contracts')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('No frontend unit test files found'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("placeholder '<title>Project</title>'"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("untouched '# project' template title"))).toBe(true)
  })

  it('catches hardcoded localhost tests, duplicate migration timestamps, unlogged lib 500s, SQLite-only repo SQL, unthrottled write routes, shadowed api.ts, rehype-raw/dangerouslySetInnerHTML, dompurify@3.4.17, empty+error, keepPreviousData tab flash, and shallow UI tests', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'audit-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-rate-limit': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/migrations/1796340000000_tools.sql': 'CREATE TABLE tools (id TEXT PRIMARY KEY);\n',
      'api/migrations/1796340000000_requests.sql': 'CREATE TABLE requests (id TEXT PRIMARY KEY);\n',
      'api/src/lib/http.ts':
        'export function sendRouteError(res: { status: (c: number) => { json: (b: unknown) => void } }) { res.status(500).json({ error: "fail" }) }\n',
      'api/src/repositories/tools.ts':
        'export const find = () => `SELECT * FROM tools WHERE instr(name, $1) > 0`;\n',
      'api/src/handlers/tools.ts':
        "export const mount = (router: { post: (p: string, h: unknown) => void }) => { router.post('/tools', () => {}) }\n",
      'api/src/__tests__/tools.test.ts':
        "import { expect, it } from 'vitest'\nit('hits 4000', async () => {\n  const srv = await create(0)\n  const r = await fetch('http://localhost:4000/api/tools')\n  expect(r.status).toBe(400)\n  srv.close()\n})\n",
      'app/package.json': JSON.stringify({
        name: 'audit-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-react': '5.0.0',
          dompurify: '3.4.17',
          'rehype-raw': '7.0.0',
        },
      }),
      'app/src/types/api.d.ts': 'export type Tool = { id: string }\n',
      'app/src/types/api.ts': 'export interface Tool { id: string }\n',
      'app/src/pages/Browse.tsx':
        "import rehypeRaw from 'rehype-raw'\nexport function Browse({ query, items, tab }: { query: { status: string; error: unknown }; items: unknown[]; tab: string }) { const q = { keepPreviousData: true }; return <div dangerouslySetInnerHTML={{ __html: String(rehypeRaw) + String(q) }}>{query.status !== 'loading' && items.length === 0 ? 'Empty' : tab === 'incoming' ? 'In' : 'Out'}</div> }\n",
      'app/src/pages/MyTools.tsx': 'export const MyTools = () => <div />\n',
      'app/src/pages/Requests.tsx': 'export const Requests = () => <div />\n',
      'app/src/pages/Browse.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { Browse } from './Browse'\nexport const t = () => createRoot(document.body).render(<Browse query={{ status: 'success', error: null }} items={[]} tab=\"incoming\" />)\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('hardcodes a live dev server URL'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Duplicate migration timestamp'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('Error helper in lib/http.ts returns HTTP 500')),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('SQLite-only function instr('))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('without rate limiting'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('never assert 401 Unauthorized'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('never assert 403 Forbidden'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('dompurify@3.4.17'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('shadows the shared app/src/types/api.d.ts'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('dangerouslySetInnerHTML'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Empty-state check'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('keepPreviousData: true'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('without simulating user interactions'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('cover only 1 of 3 domain pages'))).toBe(true)
  })

  it('allows localhost fixture URLs in static-site unit tests without tripping the API dev-server check', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'static-site-fixture',
        molecule: { projectType: 'static' },
        dependencies: {
          '@molecule/api-static-site': '1.0.3',
          '@molecule/api-static-verify': '1.0.1',
        },
      }),
      'src/__tests__/build.test.ts': [
        "import { expect, it } from 'vitest'",
        "it('rejects localhost links in built HTML', () => {",
        '  const sample = \'<a href="http://localhost:3000/docs">Dev</a>\'',
        '  expect(sample).toContain("localhost")',
        '})',
      ].join('\n'),
    })

    const res = runStaticQualityChecks(root, root)
    expect(res.errors.some((m) => m.includes('hardcodes a live dev server URL'))).toBe(false)

    // Negative control: a mixed project with both @molecule/api-static-site and an HTTP API server
    // must still fail when tests hardcode a live dev server URL.
    const mixedRoot = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'mixed-api-static',
        dependencies: {
          '@molecule/api-static-site': '1.0.3',
          '@molecule/api-resource-article': '1.0.0',
          express: '5.0.0',
        },
      }),
      'src/__tests__/api.test.ts': [
        "import { expect, it } from 'vitest'",
        "it('calls live dev server', async () => {",
        "  const res = await fetch('http://localhost:4000/api/articles')",
        '  expect(res.status).toBe(200)',
        '})',
      ].join('\n'),
    })
    const mixedRes = runStaticQualityChecks(mixedRoot, mixedRoot)
    expect(mixedRes.errors.some((m) => m.includes('hardcodes a live dev server URL'))).toBe(true)
  })

  it('catches v2-r1 regressions (loadEnvFile in API tests, NUL bytes, global rate-limit mutation, express leak in services, users over-fetch, broad SQLITE_CONSTRAINT, non-atomic withTransaction, fat service without repositories, cross-page imports, !isPreviousData blanking)', () => {
    const fatSvcLines = Array.from({ length: 190 }, (_, i) => `const s${i} = ${i}`).join('\n')
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'v2-api',
        dependencies: {
          '@molecule/api-database': '1.0.0',
          '@molecule/api-rate-limit': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          express: '5.0.0',
        },
      }),
      'api/src/handlers/tools.ts':
        "import { configure } from '@molecule/api-rate-limit'\nexport const rl = () => configure({ windowMs: 60000, max: 200 })\n",
      'api/src/services/tools.ts': [
        "import type { Response } from 'express'",
        "import { findMany, updateById, withTransaction } from '@molecule/api-database'",
        'export const bad = async (code: string, _res: Response) => {',
        "  if (code.startsWith('SQLITE_CONSTRAINT')) return 409",
        "  await findMany('users', {})",
        "  await withTransaction(async (_tx) => { await updateById('tools', '1', {}) })",
        '}',
        fatSvcLines,
      ].join('\n'),
      'api/src/__tests__/tools.test.ts':
        "process.loadEnvFile(new URL('../../.env', import.meta.url))\nconst x = 'ok\\u0000'\nexport { x }\n",
      'app/package.json': JSON.stringify({
        name: 'v2-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/pages/Home.tsx':
        'export const Home = ({ q }: { q: { isPreviousData: boolean } }) => { const cfg = { keepPreviousData: true }; return !q.isPreviousData ? <div>{String(cfg)}</div> : null }\n',
      'app/src/pages/Detail.tsx':
        "import { Home } from './Home.js'\nexport const Detail = () => <Home q={{ isPreviousData: false }} />\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('reads gitignored .env directly'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('NUL byte'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Do not call @molecule/api-rate-limit'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('Express types/imports leaked into services/tools.ts')),
    ).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes("Over-broad constraint match ('SQLITE_CONSTRAINT'")),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Fat service file'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) => m.includes("imports directly from sibling page './Home'")),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('!query.isPreviousData'))).toBe(true)
  })

  it('catches v2-r4 defects (middleware rate-limit mutation, missing release status/approved index in approval migrations, duplicate Header nav, component useQuery missing error/refetch, lib limit:50, custom CSS classes, null-unsafe error cast, untested PUT/DELETE, <3 UI tests)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'demo-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-rate-limit': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/migrations/1796400000000_requests.sql': [
        'CREATE TABLE IF NOT EXISTS "borrow_requests" (',
        '  "id" TEXT PRIMARY KEY,',
        '  "toolId" TEXT NOT NULL,',
        "  \"status\" TEXT NOT NULL CHECK (\"status\" IN ('pending', 'approved', 'declined'))",
        ');',
        'CREATE UNIQUE INDEX IF NOT EXISTS "idx_pending" ON "borrow_requests" ("toolId") WHERE "status" = \'pending\';',
      ].join('\n'),
      'api/src/middleware/rate-limit-policy.ts':
        "import { configure } from '@molecule/api-rate-limit'\nexport const rl = () => configure({ windowMs: 60000, max: 60 })\n",
      'api/src/services/requests.ts':
        "export const isDup = (error: unknown) => (error as { code?: string }).code === 'SQLITE_CONSTRAINT'\n",
      'api/src/handlers/requests.ts':
        "export const mount = (r: { put: (p: string) => void; delete: (p: string) => void }) => { r.put('/:id'); r.delete('/:id') }\n",
      'api/src/__tests__/requests.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { it, expect } from 'vitest'\nit('ok', async () => { const s = await create(0); const r = await fetch('/api/users/log-in'); expect(r.status).toBe(401); expect(403).toBe(403); s.close(); await closeDefaultPool() })\n",
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        scripts: { test: 'vitest run' },
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/components/Header.tsx':
        'export const Header = () => <header><nav aria-label="Main"><a href="/">A</a></nav><nav aria-label="Main"><a href="/b">B</a></nav></header>\n',
      'app/src/components/Comments.tsx':
        'export const Comments = () => { const q = useQuery({ key: ["c"], fetch: (signal) => fetch("/c", { signal }) }); return <div>{String(q.data)}</div> }\n',
      'app/src/lib/blog.ts': 'export const listComments = () => ({ limit: 50 })\n',
      'app/src/journal/journal.css': '.journal-card { display: grid; }\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main />\n',
      'app/src/pages/Studio.tsx': 'export const Studio = () => <main />\n',
      'app/src/pages/blog.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { it } from 'vitest'\nimport { Editor } from './Editor'\nimport { Studio } from './Studio'\nit('one', () => { createRoot(document.body).render(<Editor />); document.querySelector('button')?.click() })\nit('two', () => { createRoot(document.body).render(<Studio />) })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Do not call @molecule/api-rate-limit'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes("Over-broad constraint match ('SQLITE_CONSTRAINT'")),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Null-unsafe cast '(error as {...}).'"))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('DELETE endpoints'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('PUT/PATCH update endpoints'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Header.tsx mounts 2 <nav> landmarks'))).toBe(true)
    expect(
      appRes.errors.some(
        (m) =>
          m.includes('Molecule static quality [query-error-state]') &&
          m.includes('`q` can fail independently.') &&
          m.includes('q.refetch'),
      ),
    ).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('Hardcoded limit/perPage >= 50 in lib/blog.ts')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('bespoke CSS classes outside theme.css'))).toBe(
      true,
    )
  })

  it('catches v2-r5 defects (createRateLimitMiddleware in middleware, LEFT JOIN users, non-router var unthrottled POST, service bypassing repositories, multi-column LIKE scan, untyped API test casts, README omitting prod build/start)', () => {
    const root = makeWorkspace({
      'README.md': '# Tool Library\n\nRun `npm run dev` locally.\n',
      'package.json': JSON.stringify({ name: 'tools', scripts: { dev: 'vite' } }),
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-rate-limit': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/types/contracts.ts': 'export interface Tool { id: string }\n',
      'api/src/middleware/write-budget.ts':
        "import { createRateLimitMiddleware } from '@molecule/api-rate-limit'\nexport const rl = createRateLimitMiddleware({ windowMs: 60000, max: 120 })\n",
      'api/src/repositories/tools.ts':
        'export const list = () => `SELECT t.*, u.name FROM tools t LEFT JOIN "users" u ON u.id = t.ownerId WHERE LOWER(t.name) LIKE $1 OR LOWER(t.description) LIKE $1`\n',
      'api/src/services/library.ts':
        "import { create } from '@molecule/api-database'\nexport const add = () => create('tools', { name: 'Saw' })\n",
      'api/src/handlers/library.ts':
        "export const mount = (library: { post: (p: string, h: unknown) => void }) => { library.post('/tools', () => {}) }\n",
      'api/src/__tests__/library.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { it, expect } from 'vitest'\ninterface Json { [k: string]: unknown }\nit('ok', async () => { const s = await create(0); const r = await fetch('/api/users/log-in'); const a = (await r.json()) as Json; const b = a as Json; const c = b as unknown as Json[]; expect(c).toBeDefined(); expect(r.status).toBe(401); expect(403).toBe(403); s.close(); await closeDefaultPool() })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Do not call @molecule/api-rate-limit'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Unindexed multi-column LOWER(...) LIKE'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('despite api/src/repositories/ existing'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('without rate limiting'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('API HTTP tests ignore api/src/types/contracts.ts')),
    ).toBe(true)

    const rootRes = runStaticQualityChecks(root, root)
    expect(rootRes.errors.some((m) => m.includes('README.md omits production build/start'))).toBe(
      true,
    )
  })

  it('catches v2-r6 defects (direct react-markdown bypassing bond, N+1 HTTP loop, shared beforeAll API suite, vi.mock own lib client)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/__tests__/blog.test.ts': [
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'",
        "import { beforeAll, it, expect } from 'vitest'",
        'beforeAll(async () => { await create(0) })',
        "it('1', async () => { const r = await fetch('/api/users/log-in'); expect(r.status).toBe(401) })",
        "it('2', () => { expect(403).toBe(403) })",
        "it('3', () => { expect(1).toBe(1) })",
        "it('4', async () => { await closeDefaultPool() })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-markdown-react-markdown': '2.0.0',
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          'react-markdown': '9.0.0',
        },
      }),
      'app/src/pages/PostDetail.tsx':
        "import ReactMarkdown from 'react-markdown'\nexport function PostDetail({ body }: { body: string }) { return <ReactMarkdown>{body}</ReactMarkdown> }\n",
      'app/src/lib/blog.ts':
        "export async function fetchThread(http: { get: (u: string) => Promise<unknown> }, ids: string[]) { for (const id of ids) { await http.get('/comments/' + id + '/replies') } }\n",
      'app/src/pages/blog.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { vi, it } from 'vitest'\nvi.mock('../lib/blog.js', () => ({}))\nit('m', () => { createRoot(document.body); document.body.click() })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('shares one beforeAll() database/server'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Import <MarkdownContent markdown={...} />'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('N+1 HTTP GET inside a for-loop'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('Frontend test mocks its own app/src/lib/ client')),
    ).toBe(true)
  })

  it('catches v2-r6b defects (missing @testing-library/dom peer, deleteIndex cold-start rebuild, missing pending-request unique index, non-responsive cm.grid, API test ignoring contracts & as unknown as)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-search-sqlite': '1.0.0',
        },
      }),
      'api/migrations/1796400677161_requests.sql':
        "CREATE TABLE reqs (id TEXT PRIMARY KEY, toolId TEXT, borrowerId TEXT, status TEXT CHECK (status IN ('pending','approved','declined','returned'))); CREATE UNIQUE INDEX idx_appr ON reqs (toolId) WHERE status = 'approved';\n",
      'api/src/types/contracts.ts': 'export interface Tool { id: string }\n',
      'api/src/repositories/tools-search.ts':
        "import { deleteIndex } from '@molecule/api-search'\nexport const reset = () => deleteIndex('tools')\n",
      'api/src/__tests__/tools.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { it, expect } from 'vitest'\nit('x', async () => { await create(0); const r = await fetch('/api/users/log-in'); const body = (await r.json()) as unknown as { id: string }; expect(body).toBeDefined(); expect(r.status).toBe(401); expect(403).toBe(403); await closeDefaultPool() })\n",
      'app/package.json': JSON.stringify({
        name: 'tools-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
        devDependencies: {
          '@testing-library/react': '16.3.2',
        },
      }),
      'app/src/pages/Browse.tsx':
        "export const Browse = ({ cm }: { cm: { grid: (o: object) => string } }) => <div className={cm.grid({ cols: 3, gap: 'md' })} />\n",
      'app/src/pages/PostDetail.tsx':
        "export const PostDetail = ({ article }: { article: { id: string; status: 'draft' | 'published' } }) => <article>{article.status === 'draft' && <span>Draft</span>}<CommentSection articleId={article.id} /></article>\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Do not call deleteIndex()'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('API HTTP tests ignore api/src/types/contracts.ts')),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Avoid 'as unknown as' double-casts"))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('@testing-library/dom'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('omits responsive: true'))).toBe(true)
  })

  it('catches v2-r7 defects (meta-bundle import in SQLite handler, 1-arg rateLimitResourceRoute, perPage:50 without pagination, Header missing aria-current, API DELETE without UI delete, untested useQuery Home page)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource': '1.5.1',
        },
      }),
      'api/src/handlers/tools.ts': [
        "import { requireUser } from '@molecule/api-bonds-default-express'",
        "import { rateLimitResourceRoute } from '@molecule/api-resource'",
        "export const mount = (r: { post: Function; delete: Function }) => { r.post('/', rateLimitResourceRoute('tools:write'), (_req: unknown, res: unknown) => requireUser(res)); r.delete('/:id', () => {}) }",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'tools-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const App = () => [{ path: '/' }, { path: '/mine' }, { path: '/requests' }]\n",
      'app/src/components/Header.tsx':
        "export const Header = () => <header><nav><Link to='/'>Home</Link></nav></header>\n",
      'app/src/pages/Home.tsx':
        "export const Home = () => { const q = useQuery({ key: ['tools'], principal: 'public', fetch: (signal) => fetch('/api/tools', { signal }) }); return <div>{String(q)}</div> }\n",
      'app/src/pages/MyTools.tsx':
        'export const MyTools = () => { const params = { page: 1, perPage: 50 }; return <div>{String(params)}</div> }\n',
      'app/src/pages/Requests.tsx': 'export const Requests = () => <div />\n',
      'app/src/pages/tools.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { MyTools } from './MyTools.js'",
        "import { Requests } from './Requests.js'",
        "it('a', () => { createRoot(document.body).render(<MyTools />); document.body.click() })",
        "it('b', () => { createRoot(document.body).render(<Requests />); document.body.click() })",
        "it('c', () => { createRoot(document.body).render(<Requests />); document.body.click() })",
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes("meta-bundle '@molecule/*-bonds-default-*'"))).toBe(
      true,
    )
    expect(
      apiRes.errors.some((m) => m.includes('omits its second key-extractor argument (getUserId)')),
    ).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Hardcoded fixed limit/perPage'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("catch-all '*' 404 route"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('omit aria-current="page"'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('no file in app/src/ ever calls HTTP DELETE')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Home.tsx is a primary data-fetching page'))).toBe(
      true,
    )
  })

  it('catches v2-r8 defects (createContextualFragment DOM sink, while-loop N+1 HTTP GET, components/ limit:50 with offset:0, PAGE_SIZE=20 without pagination, silent search catch, custom SQLite trigger, article test missing 403 near articles)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.9.1',
          '@molecule/api-search-sqlite': '1.0.1',
        },
      }),
      'api/migrations/1796409371717_tool_library.sql':
        'CREATE TRIGGER tr_tools AFTER INSERT ON tools BEGIN INSERT INTO outbox VALUES (NEW.id); END;\n',
      'api/migrations/1796409371718_comment_article_triggers.sql':
        'CREATE TRIGGER tr_comments AFTER DELETE ON articles BEGIN DELETE FROM comments WHERE resourceId = OLD.id; END;\n',
      'api/src/repositories/tools.ts':
        "import { indexDocument } from '@molecule/api-search'\nexport async function sync(id: string) { try { await indexDocument('tools', id, {}) } catch { return } }\n",
      'api/src/__tests__/blog.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { it, expect } from 'vitest'\nit('login bad', async () => { await create(0); const r = await fetch('/api/users/log-in'); expect(r.status).toBe(403); expect(401).toBe(401); await closeDefaultPool() })\n",
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/components/Markdown.tsx':
        'export const render = (el: HTMLElement, html: string) => { el.replaceChildren(document.createRange().createContextualFragment(html)) }\n',
      'app/src/components/CommentSection.tsx':
        "export async function load(http: { get: (u: string) => Promise<string[]> }, q: string[]) { const opts = { limit: 50, offset: 0 }; while (q.length > 0) { const id = q.shift()!; await http.get('/comments/' + id + '/replies') } return opts }\n",
      'app/src/pages/MyTools.tsx':
        'const PAGE_SIZE = 20\nexport const MyTools = () => <div>{PAGE_SIZE}</div>\n',
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('SQLite-only CREATE TRIGGER'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('comment_article_triggers.sql'))).toBe(false)
    expect(apiRes.errors.some((m) => m.includes('silently swallow @molecule/api-search'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('executable DOM HTML injection'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('N+1 HTTP GET inside a for-loop or while-loop')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Hardcoded limit/perPage >= 50'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Hardcoded fixed limit/perPage'))).toBe(true)
  })

  it('catches v2-r9 defects (unbounded Zod offset, perPage: offset + limit, <4 API HTTP tests, missing approval decline/409 test, missing blog draft-comment 404 test)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.9.1',
          '@molecule/api-resource-comment': '1.7.0',
        },
      }),
      'api/migrations/1796413229816_requests.sql':
        "CREATE TABLE reqs (id TEXT PRIMARY KEY, status TEXT CHECK (status IN ('pending','approved','declined','returned'))); CREATE UNIQUE INDEX u1 ON reqs(id) WHERE status = 'approved'; CREATE UNIQUE INDEX u2 ON reqs(id) WHERE status IN ('pending','approved');\n",
      'api/src/handlers/tools.ts':
        'const querySchema = z.object({ offset: z.coerce.number().int().min(0).default(0) })\nexport { querySchema }\n',
      'api/src/repositories/tools.ts':
        'export const searchTools = (offset: number, limit: number) => ({ page: 1, perPage: offset + limit })\n',
      'api/src/__tests__/tools.test.ts':
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'\nimport { it, expect } from 'vitest'\nit('only one', async () => { await create(0); const r = await fetch('/api/users/log-in', { method: 'PUT' }); expect(r.status).toBe(403); expect(401).toBe(401); await closeDefaultPool() })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Zod offset query schema omits a .max(...)'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('Do not compute perPage/limit as offset +'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('never assert 400 Bad Request'))).toBe(true)
  })

  it('catches v2-r11 defects (Header native anchor & hidden mobile nav, bond hidden nav, keystroke search setFilters, <4 UI tests across 3+ domain pages, single closeDefaultPool without restart test, approval missing Promise.all, service getPool/SQLITE_PATH leak, false PostgreSQL README claim)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'README.md':
        '# Blog\n\nUses SQLite by default, or PostgreSQL when DATABASE_URL points at one.\n\nRun `npm run build` then `NODE_ENV=production npm start`.\n',
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/migrations/1796413229816_requests.sql':
        "CREATE TABLE reqs (id TEXT PRIMARY KEY, status TEXT CHECK (status IN ('pending','approved','declined','returned'))); CREATE UNIQUE INDEX u1 ON reqs(id) WHERE status = 'approved'; CREATE UNIQUE INDEX u2 ON reqs(id) WHERE status IN ('pending','approved');\n",
      'api/src/handlers/tools.ts':
        "export const mount = (r: { get: (p: string) => void }) => { r.get('/tools') }\n",
      'api/src/services/tools.ts':
        "import { getPool } from '@molecule/api-database'\nexport const key = () => `${process.env.SQLITE_PATH}:${String(getPool())}`\n",
      'api/src/__tests__/tools.test.ts': [
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'",
        "import { afterEach, it, expect } from 'vitest'",
        'afterEach(async () => { await closeDefaultPool() })',
        "it('a', async () => { await create(0); const r = await fetch('/api/users/log-in'); expect(r.status).toBe(401) })",
        "it('b', () => { expect(403).toBe(403) })",
        "it('c', () => { expect('declined').toBe('declined') })",
        "it('d', () => { expect(409).toBe(409) })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'blog-app-ui',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const App = () => [{ path: '/' }, { path: '/studio' }, { path: '/editor' }, { path: '*' }]\n",
      'app/src/bonds/editorial.ts':
        "export const styles = { headerNav: 'hidden sm:block text-sm' }\n",
      'app/src/components/Header.tsx':
        "export const Header = () => <header><nav className='hidden md:flex'><a href='/studio' aria-current='page'>Studio</a></nav></header>\n",
      'app/src/pages/Home.tsx':
        'export const Home = ({ list }: { list: { filters: { q: string }; setFilters: (v: { q: string }) => void } }) => <input value={list.filters.q} onChange={(e) => list.setFilters({ q: e.target.value })} />\n',
      'app/src/pages/PostDetail.tsx': 'export const PostDetail = () => <main />\n',
      'app/src/pages/Studio.tsx': 'export const Studio = () => <main />\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main />\n',
      'app/src/pages/app.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Studio } from './Studio.js'",
        "import { Editor } from './Editor.js'",
        "it('1', () => { createRoot(document.body).render(<Studio />); document.body.click() })",
        "it('2', () => { createRoot(document.body).render(<Editor />); document.body.click() })",
        "it('3', () => { createRoot(document.body).render(<Editor />); document.body.click() })",
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('accesses DB pool/path internals'))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes('only call closeDefaultPool() once (teardown)')),
    ).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes("Header.tsx uses native <a href='/...'>"))).toBe(
      true,
    )
    expect(
      appRes.errors.some((m) => m.includes('Header.tsx hides primary navigation on mobile')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Bond/style token in bonds/editorial.ts'))).toBe(
      true,
    )
    expect(
      appRes.errors.some((m) => m.includes('Do not call setFilters({ q/search/query })')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('cover only 2 of 3 domain pages'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('claims runtime PostgreSQL / DATABASE_URL support')),
    ).toBe(true)
  })

  it('catches v2-r12 defects (PAGE_SIZE=10 / useListRoute without pagination controls, plural CommentsSection draft guard, article detail principal:public, notFound||!data 500 mask, blog comment moderation UI missing authorId, Zod page missing .max, PATCH createSchema, Promise.all far from 409)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.9.1',
          '@molecule/api-resource-comment': '1.7.0',
        },
      }),
      'api/migrations/1796413229816_requests.sql':
        "CREATE TABLE reqs (id TEXT PRIMARY KEY, status TEXT CHECK (status IN ('pending','approved','declined','returned'))); CREATE UNIQUE INDEX u1 ON reqs(id) WHERE status = 'approved'; CREATE UNIQUE INDEX u2 ON reqs(id) WHERE status IN ('pending','approved');\n",
      'api/src/handlers/tools.ts': [
        'const querySchema = z.object({ page: z.coerce.number().int().min(1).default(1) })',
        "export const mount = (r: { patch: Function }) => { r.patch('/:id', (req: { body: unknown }) => createToolSchema.safeParse(req.body)) }",
        'export { querySchema }',
      ].join('\n'),
      'api/src/__tests__/tools.test.ts': [
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'",
        "import { it, expect } from 'vitest'",
        "it('setup', async () => { await Promise.all([1, 2]); await create(0) })",
        '// ' + 'x'.repeat(800),
        "it('other', async () => { const r = await fetch('/api/users/log-in'); expect(r.status).toBe(401); expect(403).toBe(403); expect('declined').toBe('declined'); expect(409).toBe(409); await closeDefaultPool(); await closeDefaultPool() })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'blog-app-ui',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/pages/MyTools.tsx':
        'const PAGE_SIZE = 10\nexport const MyTools = () => { const list = useListRoute({ pageSize: PAGE_SIZE }); return <div>{list.offset}</div> }\n',
      'app/src/pages/Post.tsx': [
        'export const Post = ({ article, post, notFound }: { article: { id: string; status: string }; post: { data?: unknown }; notFound: boolean }) => {',
        '  const { slug } = useParams()',
        "  const q = useQuery({ key: ['post', slug], principal: 'public', fetch: (signal) => fetch('/articles/' + slug, { signal }) })",
        '  if (notFound || !post.data) return <p>Not found</p>',
        "  return <article>{article.status === 'draft' && <span>Draft</span>}<CommentsSection article={article} />{String(q)}</article>",
        '}',
      ].join('\n'),
      'app/src/components/CommentThread.tsx':
        "export const CommentThread = ({ comment, user }: { comment: { id: string; userId: string }; user: { id: string } }) => <div>{comment.userId === user.id ? <button onClick={() => fetch('/comments/' + comment.id)}>x</button> : null}</div>\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Zod page query schema omits a .max(...)'))).toBe(
      true,
    )
    expect(
      apiRes.errors.some((m) => m.includes('PATCH handler validates with a full create schema')),
    ).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Hardcoded fixed limit/perPage'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("Checking 'if (notFound || !query.data)'"))).toBe(
      true,
    )
  })

  it('catches v2-r13 defects (api-resource-tag alongside article, submit value=draft button, conditional useQuery bare idle check, inline comment form on drafts, mounted-only UI test count, private root route with public catalog API, non-transactional/uncaught approval service, README claiming api/.env exists)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'README.md':
        '# Blog\n\nSee `api/.env` for defaults.\n\nRun `npm run build` then `NODE_ENV=production npm start`.\n',
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.9.1',
          '@molecule/api-resource-tag': '1.1.0',
        },
      }),
      'api/src/handlers/tools.ts':
        "export const mount = (r: { get: (p: string, h: Function) => void }) => { r.get('/', (_req: unknown, res: { json: Function }) => res.json([])) }\n",
      'api/src/services/borrowRequests.ts': [
        'export async function decideBorrowRequest(id: string) {',
        "  await updateStatus(id, 'approved')",
        "  await updateToolStatus(id, 'lent')",
        '}',
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'blog-app-ui',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const routes = [{ path: '/', access: 'private', element: null }, { path: '*', element: null }]\n",
      'app/src/pages/Editor.tsx': [
        'export const Editor = ({ editing }: { editing: boolean }) => {',
        "  const existing = useQuery(editing ? { key: ['post'], principal: 'me', fetch: (signal) => fetch('/articles/1', { signal }) } : null)",
        "  if (existing.status === 'idle' || existing.status === 'loading') return <p>Loading...</p>",
        "  if (existing.status === 'error') return <button onClick={() => existing.refetch()}>Retry</button>",
        "  return <Form><Button type='submit' value='draft'>Save draft</Button></Form>",
        '}',
      ].join('\n'),
      'app/src/pages/Post.tsx': [
        "export const Post = ({ article, http }: { article: { id: string; status: 'draft' | 'published' }; http: { post: (u: string) => void } }) => {",
        "  return <article>{article.status === 'draft' && <span>Draft</span>}<button onClick={() => http.post('/article/' + article.id + '/comments')}>Post</button></article>",
        '}',
      ].join('\n'),
      'app/src/pages/Studio.tsx': 'export const Studio = () => <main />\n',
      'app/src/lib/blog.test.ts': [
        "import { it, expect } from 'vitest'",
        "it('h1', () => expect(1).toBe(1))",
        "it('h2', () => expect(2).toBe(2))",
        "it('h3', () => expect(3).toBe(3))",
        "it('h4', () => expect(4).toBe(4))",
      ].join('\n'),
      'app/src/App.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "it('mounts home', () => { createRoot(document.body).render(<App />); document.body.click() })",
        "it('mounts retry', () => { createRoot(document.body).render(<App />); document.body.click() })",
      ].join('\n'),
    })

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) =>
        m.includes("Conditional useQuery 'existing' stays status === 'idle'"),
      ),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes("marks path: '/' as access: 'private'"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('refers to gitignored api/.env'))).toBe(true)
  })

  it('catches v2-r14 defects (hand-rolled Map rate limiter, service catch mapping all errors to 400, missing role=status on loading, >320-line monolithic page without domain components, 401-only UI fetch stub, README missing prod env vars)', () => {
    const bigPageBody = Array.from({ length: 330 }, (_, i) => `const row${i} = ${i}`).join('\n')
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'tools-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'README.md': '# Tool Library\n\nRun `npm run build` then `NODE_ENV=production npm start`.\n',
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/tools.ts': 'export const mount = () => {}\n',
      'api/src/middleware/rate-limit.ts':
        'const buckets = new Map<string, number>()\nexport const limit = (k: string) => buckets.get(k)\n',
      'api/src/services/tools.ts':
        "export async function createTool() { try { return { ok: true } } catch { return fail(400, 'bad') } }\n",
      'app/package.json': JSON.stringify({
        name: 'tools-app-ui',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/pages/Post.tsx': [
        "export const Post = () => { const q = useQuery({ key: ['p'], principal: 'me', fetch: (signal) => fetch('/p', { signal }) }); if (q.status === 'loading') return <p>Loading...</p>; if (q.status === 'error') return <button onClick={() => q.refetch()}>Retry</button>; return <main>{String(q.data)}</main> }",
        bigPageBody,
      ].join('\n'),
      'app/src/pages/Post.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Post } from './Post.js'",
        'globalThis.fetch = async () => new Response(null, { status: 401 })',
        "it('1', () => { createRoot(document.body).render(<Post />); document.body.click() })",
        "it('2', () => { createRoot(document.body).render(<Post />); document.body.click() })",
        "it('3', () => { createRoot(document.body).render(<Post />); document.body.click() })",
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('hand-roll an in-memory Map rate limiter'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('maps all unexpected errors to HTTP 400'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('loading state without role="status"'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Monolithic page pages/Post.tsx'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('stub fetch to return only 401 Unauthorized')),
    ).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('omits required production environment variables')),
    ).toBe(true)
  })

  it('catches v2-r15 defects (Markdown html-react-parser/DOMPurify round-trip, N+1 getReplies fan-out, <title>App</title>, placeholder root name app, PUT /articles without preserveSlug, search page ignoring useListRoute, search perPage without page, gated pagination, raw UUID fallback, role=tab on Link, bare express() API test, pending-only unique index, private root route with optional getUserId)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'README.md':
        '# Field Notes\n\nRun `npm run build` then `NODE_ENV=production npm start` with `api/.env.example`.\n',
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-comment': '1.0.0',
        },
      }),
      'api/migrations/1796431064420_reqs.sql':
        "CREATE TABLE reqs (id TEXT PRIMARY KEY, toolId TEXT, borrowerId TEXT, status TEXT CHECK (status IN ('pending','approved','declined','returned'))); CREATE UNIQUE INDEX u1 ON reqs(toolId) WHERE status = 'approved'; CREATE UNIQUE INDEX u2 ON reqs(toolId, borrowerId) WHERE status = 'pending';\n",
      'api/src/server.ts': 'export async function create() { return {} }\n',
      'api/src/handlers/blog.ts':
        "router.get('/', async (_req, res) => { const viewerId = getUserId(res); res.json({ viewerId }) })\nexport async function thread(roots: { id: string }[], getReplies: (id: string) => Promise<unknown[]>) { return Promise.all(roots.map((r) => getReplies(r.id))) }\n",
      'api/src/services/tools.ts':
        "export async function find(text: string) { return search('tools', { text, perPage: 50 }) }\n",
      'api/src/__tests__/bare.test.ts':
        "import express from 'express'\nimport { it } from 'vitest'\nit('bare', async () => { const app = express(); await fetch('http://example.test'); void app })\n",
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-markdown-react-markdown': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
        },
      }),
      'app/index.html': '<html><head><title>App</title></head></html>',
      'app/src/App.tsx':
        "export const routes = [{ path: '/', access: 'private', element: null }, { path: '*', access: 'public', element: null }]\n",
      'app/src/components/MarkdownBody.tsx':
        "import parse from 'html-react-parser'\nexport const MarkdownBody = ({ html }: { html: string }) => <>{parse(html)}</>\n",
      'app/src/pages/Home.tsx':
        'export const Home = ({ req }: { req: { borrowerName: string; borrowerId: string } }) => { const q = useQuery({ key: [\'p\'], principal: \'public\', fetch: (signal) => fetch(\'/p\', { signal }) }); if (q.status === \'error\') return <button onClick={() => q.refetch()}>Retry</button>; return <><form role="search"><input /></form><Link to="/in" role="tab">In</Link><p>{req.borrowerName || req.borrowerId}</p>{items.length > 0 ? (<nav>{list.page > 1 ? <a href="#">Prev</a> : null}</nav>) : null}</> }\n',
      'app/src/pages/Editor.tsx':
        'export async function save(http: { put: (u: string, b: unknown) => Promise<void> }, slug: string) { await http.put(`/articles/${slug}`, { title: "New" }) }\n',
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('silently truncates matches beyond'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('mounts router on a bare express() app'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) =>
        m.includes('Do not round-trip Markdown through HTML strings + DOMPurify/html-react-parser'),
      ),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes("placeholder '<title>App</title>'"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("placeholder name 'app'"))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('local useState instead of URL search params')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes("Do not put role='tab' on router <Link>"))).toBe(
      true,
    )
    expect(
      appRes.errors.some((m) => m.includes('Pagination / Previous-page controls are gated inside')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes("marks path: '/' as access: 'private'"))).toBe(true)
  })

  it('catches v2-r16 defects (TEXT FK to users(id), handler importing ../repositories, 204.json, unchecked e.target.value cast, frontend as unknown as, unencoded API path, missing idle before error||!data, disabled submit on empty field, monolithic >360-line inline comments page, local Page interface, stale key={article?.id ?? new}, article editor missing authorId guard, README sandbox jargon & already generated .env)', () => {
    const bigPost = Array.from({ length: 370 }, (_, i) => `const line${i} = ${i}`).join('\n')
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'shed-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'README.md':
        '# Shed\n\nRun `npm run build` then `NODE_ENV=production npm start`. Note `api/.env` is already generated and the molecule sandbox serves it on its preview port.\n',
      'api/package.json': JSON.stringify({
        name: 'shed-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
        },
      }),
      'api/migrations/1796500000000_tools.sql':
        'CREATE TABLE tools (id uuid PRIMARY KEY, ownerId TEXT NOT NULL REFERENCES users(id));\n',
      'api/src/types/contracts.ts':
        'export interface PaginatedResponse<T> { data: T[]; total: number }\n',
      'api/src/services/tools.ts': 'export const ok = () => true\n',
      'api/src/repositories/tools.ts': 'export const list = () => []\n',
      'api/src/handlers/tools.ts':
        "import { list } from '../repositories/tools.js'\nexport const del = (_req: unknown, res: { status: (c: number) => { json: (v: unknown) => void } }) => { void list; res.status(204).json(null) }\n",
      'app/package.json': JSON.stringify({
        name: 'shed-web',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/pages/Post.tsx': [
        'interface ToolPage { data: string[]; total: number }',
        'export const Post = ({ slug, http, setCond }: { slug: string; http: { get: (u: string) => Promise<void>; post: (u: string) => Promise<void> }; setCond: (c: string) => void }) => {',
        "  const q = useQuery({ key: ['p', slug], principal: 'public', fetch: (signal) => fetch('/p', { signal }) })",
        "  if (q.status === 'loading') return <p role='status'>Loading</p>",
        "  if (q.status === 'error' || !q.data) return <button onClick={() => q.refetch()}>Retry</button>",
        '  void http.get(`/tools/${slug}`)',
        '  void http.post(`/comments/article/${slug}`)',
        '  return <><select onChange={(e) => setCond(e.target.value as ToolCondition)} /><Button type="submit" disabled={!title.trim()}>Save</Button><EditorForm key={article?.id ?? "new"} /></>',
        '}',
        bigPost,
      ].join('\n'),
      'app/src/pages/Editor.tsx':
        'export function Editor({ slug, http }: { slug: string; http: { put: (u: string, b: unknown) => Promise<void> } }) { const { user } = useAuth(); void user; return () => http.put(`/articles/${encodeURIComponent(slug)}`, { preserveSlug: true }) }\n',
      'app/src/__tests__/harness.test.tsx':
        "import { it } from 'vitest'\nit('cast', () => { const x = ({} as unknown as string); void x })\n",
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('declared TEXT, but users.id is uuid'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('imports directly from ../repositories/'))).toBe(
      true,
    )
    expect(
      apiRes.errors.some((m) => m.includes('HTTP 204 No Content must not send a JSON body')),
    ).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes("Unchecked 'as Type' assertion"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("Avoid 'as unknown as' double-casts"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('without encodeURIComponent(...)'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes("without handling query.status === 'idle'"))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('Do not disable the Submit button'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('local paginated response interface'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Edit form keyed only on record.id'))).toBe(false)
    expect(appRes.errors.some((m) => m.includes('refers to gitignored api/.env'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('leaks internal sandbox jargon'))).toBe(true)
  })

  it('catches v2-r17 defects (localStorage.clear & unawaited authClient.logout & runningUnderVitest in tests, __tests__/support.tsx exempt from page rules, UI error as-cast, module-const form ID, unconfirmed/unhandled DELETE, AppHeader + custom nav & hidden gap-4 md:flex, search perPage:200 with page:1, as Promise/Map/raw casts, duplicate getPublicProfiles, active-loan delete outside tx, ownerId repo updateById, unauth scope=mine, TEXT PRIMARY KEY, missing blog DELETE /comments/ test)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'shed-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'api/package.json': JSON.stringify({
        name: 'shed-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-comment': '1.0.0',
          '@molecule/api-search-sqlite': '1.0.0',
        },
      }),
      'api/migrations/1796600000000_tools.sql': 'CREATE TABLE tools ("id" TEXT PRIMARY KEY);\n',
      'api/src/repositories/tools.ts': [
        "import { updateById } from '@molecule/api-database'",
        "import { search } from '@molecule/api-search'",
        'export const find = (q: string) => search("tools", q, { page: 1, perPage: 200 })',
        'export const edit = (id: string, ownerId: string) => { void ownerId; return updateById("tools", id, {}) }',
      ].join('\n'),
      'api/src/services/tools.ts': [
        'export async function hydrate(a: string[], b: string[]) {',
        '  const p1 = await getPublicProfiles(a)',
        '  const p2 = await getPublicProfiles(b)',
        '  return [p1 as Map<string, string>, p2]',
        '}',
        'export async function remove(id: string) {',
        '  const loan = await findActiveLoan(id)',
        '  if (loan) return null',
        '  return deleteTool(id) as Promise<void>',
        '}',
      ].join('\n'),
      'api/src/handlers/tools.ts': [
        'export const mount = (r: { get: Function }) => {',
        "  r.get('/', (req: { query: { scope?: string; c?: string } }, res: { json: Function }) => {",
        '    const raw = req.query.c',
        '    const cond = raw as ToolCondition',
        "    if (req.query.scope === 'mine') return res.json([cond])",
        '    return res.json([])',
        '  })',
        '}',
      ].join('\n'),
      'api/src/__tests__/blog.test.ts': [
        "import { it } from 'vitest'",
        "it('a', async () => { await create(0); await fetch('/api/users/log-in') })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'shed-web',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const App = () => [{ path: '/' }, { path: '/studio' }, { path: '/editor' }, { path: '*' }]\n",
      'app/src/components/Header.tsx':
        "export const Header = () => <><AppHeader appName='Blog' /><nav className='hidden items-center gap-4 md:flex'><a href='/' aria-current='page'>Home</a></nav></>\n",
      'app/src/components/ToolForm.tsx':
        "const DESCRIPTION_ID = 'tool-form-description'\nexport const ToolForm = () => <Form><textarea id={DESCRIPTION_ID} /></Form>\n",
      'app/src/pages/MyArticles.tsx': [
        'export const MyArticles = ({ http, slug }: { http: { delete: (u: string) => Promise<void> }; slug: string }) => {',
        '  const remove = async () => { await http.delete(`/articles/${encodeURIComponent(slug)}`) }',
        '  const errMsg = (caught: unknown) => (caught as { message?: string })?.message',
        '  return <button onClick={() => void remove()}>{errMsg(null)}</button>',
        '}',
      ].join('\n'),
      'app/src/pages/__tests__/support.tsx':
        'export function page<T>(data: T[]) { return { data, total: data.length, limit: 20, offset: 0 } }\n',
      'app/src/pages/__tests__/Feed.test.tsx': [
        "import { beforeEach, it } from 'vitest'",
        'if (runningUnderVitest) {',
        '  beforeEach(() => { window.localStorage.clear(); authClient.logout() })',
        "  it('x', () => {})",
        '}',
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('declares "id" TEXT PRIMARY KEY'))).toBe(false)
    expect(apiRes.errors.some((m) => m.includes('silently truncates matches beyond 200'))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes("Avoid unsafe 'as Map<...>' cast"))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('mutates an owner-scoped table'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Avoid unchecked 'raw as ToolCondition'"))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('without returning 401 Unauthorized'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes('Do not call localStorage.clear()'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Await authClient.logout()'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('if (isVitest/runningUnderVitest)'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('support.tsx') && m.includes('Pagination'))).toBe(
      false,
    )
    expect(appRes.errors.some((m) => m.includes("casting caught errors with 'as { ... }'"))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('module-constant form control ID'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('calls HTTP DELETE without a confirmation'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('calls HTTP DELETE without try/catch'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Header.tsx hides primary navigation'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('Header.tsx renders a custom <nav> alongside')),
    ).toBe(true)
  })

  it('catches v2-r18 defects (value as Type cast, Tailwind !important, plain <p> error without role=alert, dangling Label htmlFor, duplicate nav aria-label, themeToggle={null} with dark theme.css, PostEditor missing authorId via lib, comment moderation viewerId, decision IN approved/declined without returned/unique index, missing borrower self-approve test, missing blog draft privacy test, local interface Article in API test)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-comment': '1.0.0',
        },
      }),
      'api/migrations/1796700000000_reqs.sql':
        "CREATE TABLE reqs (id uuid PRIMARY KEY, decision TEXT CHECK (decision IN ('approved', 'declined')));\n",
      'api/src/types/contracts.ts': 'export interface Article { id: string }\n',
      'api/src/handlers/articles.ts': 'export const ok = () => true\n',
      'api/src/__tests__/articles.test.ts': [
        "import { it } from 'vitest'",
        'interface Article { id: string }',
        "it('a', async () => { await create(0); await fetch('/api/users/log-in'); const x: Article = { id: '1' }; void x })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'blog-web',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/theme.css': '.dark { --bg: #000; }\n',
      'app/src/App.tsx':
        "export const App = () => [{ path: '/' }, { path: '/studio' }, { path: '/editor' }, { path: '*' }]\n",
      'app/src/components/Header.tsx':
        "export const Header = () => <AppHeader navigation={{ label: 'Main', links: {} }} themeToggle={null} />\n",
      'app/src/components/Comments.tsx':
        "export const Comments = ({ c, viewerId, err }: { c: { id: string; userId: string }; viewerId: string; err: string }) => <>{c.userId === viewerId ? <button onClick={() => fetch('/comments/' + c.id)}>x</button> : null}<p>{err}</p></>\n",
      'app/src/pages/PostEditor.tsx': [
        'export const PostEditor = ({ value, error }: { value: string; error: string }) => {',
        '  const { slug } = useParams(); const { user } = useAuth(); void slug; void user',
        '  const cond = value as ToolCondition; void cond',
        '  return <div className="!bg-white"><Label htmlFor="editor-tags">Tags</Label><TagInput /><p>{error}</p><nav aria-label="Borrow requests" /><nav aria-label="Borrow requests" /></div>',
        '}',
      ].join('\n'),
    })

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes("Unchecked 'as Type' assertion"))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Tailwind !important override'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('plain <p> without role="alert"'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes("Label htmlFor='editor-tags' has no matching")),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Duplicate <nav aria-label> landmark'))).toBe(true)
    expect(appRes.errors.some((m) => m.includes('disables themeToggle={null}'))).toBe(true)
  })

  it('catches v2-r19 defects (raw Tailwind indigo palette, role=status error, unlabeled nav, comments asc pagination, mixed HTML required, duplicate Header login links, pageSize:50, useState(1) pagination, Enter-to-publish, detail missing 404, Editor load-error form & stale useEffect seed, backend non-null assert, unpaginated repo list, dead repo export, API-to-UI PUT/DELETE parity, UI test missing 500/AuthGuard/delete, API test missing 400/logout)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'tools-app',
        scripts: { dev: 'vite', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'api/package.json': JSON.stringify({
        name: 'tools-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts':
        "export const auth = (r: { post: (p: string) => void }) => r.post('/log-out')\n",
      'api/src/handlers/tools.ts':
        "export const mount = (r: { put: (p: string) => void; delete: (p: string) => void }) => { r.put('/:id'); r.delete('/:id') }\n",
      'api/src/handlers/requests.ts':
        "export const mount = (r: { delete: (p: string) => void }) => { r.delete('/:id') }\n",
      'api/src/services/tools.ts':
        "import { listTools } from '../repositories/tools.js'\nexport const run = (rows: Array<{ id: string }>) => { void listTools; return rows[0]!.id }\n",
      'api/src/repositories/tools.ts': [
        "export async function listTools(db: { query: (s: string) => Promise<unknown> }) { return db.query('SELECT * FROM tools ORDER BY createdAt DESC') }",
        'export async function deadRepoHelper() { return 0 }',
      ].join('\n'),
      'api/src/__tests__/tools.test.ts': [
        "import { it } from 'vitest'",
        "it('a', async () => { await create(0); await fetch('/api/users/log-in'); const s = 401; void s })",
      ].join('\n'),
      'app/package.json': JSON.stringify({
        name: 'tools-web',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const App = () => [{ path: '/' }, { path: '/studio' }, { path: '/editor/:slug' }, { path: '*' }]\n",
      'app/src/components/AuthGuard.tsx': 'export const AuthGuard = () => null\n',
      'app/src/components/Header.tsx':
        "export const Header = () => <AppHeader navigation={{ label: 'Main', links: { '/login': { children: 'Log in' } } }} userMenu={<UserMenu />} />\n",
      'app/src/components/Comments.tsx': [
        'export const Comments = ({ error }: { error: string }) => {',
        "  const opts = { order: 'asc', page: 1 }; void opts",
        '  return <><p role="status">{error}</p><nav><Pagination /></nav></>',
        '}',
      ].join('\n'),
      'app/src/pages/Studio.tsx': [
        'export const Studio = () => {',
        '  const [page, setPage] = useState(1); const [titleError, setTitleError] = useState("")',
        '  const q = { pageSize: 50 }; void page; void setPage; void titleError; void q',
        '  return <div className="bg-indigo-950"><Form onFormSubmit={() => setTitleError("Req")}><Input required /></Form><Pagination /></div>',
        '}',
      ].join('\n'),
      'app/src/pages/PostEditor.tsx': [
        'export const PostEditor = () => {',
        '  const { slug } = useParams(); const [title, setTitle] = useState("")',
        "  const existing = useQuery({ key: ['p', slug], principal: 'me', fetch: (s) => fetch('/a', { signal: s }) })",
        '  useEffect(() => { if (existing.data) setTitle(existing.data.title) }, [existing.data])',
        "  const save = (status: 'draft' | 'published') => { void status; void title; void http.delete('/tools/1') }",
        "  return <>{existing.status === 'error' ? <Alert>err</Alert> : null}<Form onFormSubmit={() => save('published')}><Input value={title} /></Form></>",
        '}',
      ].join('\n'),
      'app/src/pages/Studio.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        'globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 200 })',
        "it('1', () => { createRoot(document.body).render(<Studio />); document.body.click() })",
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('Avoid non-null assertion'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Repository list query 'listTools'"))).toBe(true)
    expect(
      apiRes.errors.some((m) => m.includes("Exported repository function 'deadRepoHelper'")),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('never assert 400 Bad Request'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('never exercise logout'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.some((m) => m.includes("Hardcoded Tailwind color 'bg-indigo-950'"))).toBe(
      true,
    )
    expect(
      appRes.errors.some((m) => m.includes('rendered with role="status" instead of role="alert"')),
    ).toBe(true)
    expect(
      appRes.errors.some((m) =>
        m.includes('<nav> landmark in components/Comments.tsx omits aria-label'),
      ),
    ).toBe(true)
    const noValidateErr = appRes.errors.find((m) =>
      m.includes("mixes JS validation with native HTML 'required'"),
    )
    expect(noValidateErr).toBeDefined()
    expect(noValidateErr).toContain('<Form noValidate onFormSubmit={...}>')
    expect(noValidateErr).toContain('@molecule/app-ui-react')
    expect(noValidateErr).not.toContain('—')
    expect(
      appRes.errors.some((m) => m.includes('adds /login or /signup links alongside <UserMenu />')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('stores page number in local useState(1)'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('without distinguishing HTTP 404'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('API handler tools.ts exposes PUT/PATCH item editing')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('API handler requests.ts exposes DELETE'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('never simulate an API 500/network failure'))).toBe(
      true,
    )
    expect(appRes.errors.some((m) => m.includes('mount isolated pages without <App />'))).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('HTTP DELETE actions that are never exercised')),
    ).toBe(true)
  })

  it('catches v2-r20 defects (t().replace, map row button missing aria-label, unvalidated create form, hand-rolled pagination, search missing role/type, backend as-cast, dup requireCaller, raw Zod issues, bare express test helper, missing users FK in custom migration)', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-resource': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/server.ts': 'export async function create() { return null }\n',
      'api/migrations/1796460000000_create_tools.sql': [
        'CREATE TABLE IF NOT EXISTS "tools" (',
        '  "id" uuid PRIMARY KEY NOT NULL,',
        '  "ownerId" uuid NOT NULL,',
        '  "name" text NOT NULL',
        ');',
      ].join('\n'),
      'api/src/handlers/tools.ts': [
        'function requireCaller(res: unknown) { return res }',
        'export const h = (parsed: { error: { issues: unknown[] } }, res: { status: (n: number) => { json: (v: unknown) => void } }) => {',
        '  return res.status(400).json({ error: "Invalid", issues: parsed.error.issues })',
        '}',
        'void requireCaller',
      ].join('\n'),
      'api/src/services/tools.ts': [
        'type ToolCondition = "good" | "fair"',
        'export const castCond = (row: { condition: string }) => row.condition as ToolCondition',
      ].join('\n'),
      'api/src/__tests__/test-server.ts': [
        "import express from 'express'",
        'export const makeApp = () => express()',
      ].join('\n'),
      'api/src/__tests__/tools.test.ts': [
        "import { makeApp } from './test-server.js'",
        'void makeApp',
      ].join('\n'),
      'app/package.json': JSON.stringify({
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Browse.tsx': [
        'export const Browse = ({ items, page, setPage, limit, setLimit, t, http }: any) => {',
        '  const label = t("date", undefined, { defaultValue: "{{date}}" }).replace("{{date}}", "now")',
        '  return (',
        '    <div>',
        '      <Form onFormSubmit={() => {}}><Input name="q" placeholder="Search tools" /></Form>',
        '      <Form onFormSubmit={() => { void http.post("/api/tools", { name: "x" }) }}><Input name="name" /></Form>',
        '      {items.map((item: any) => <Button key={item.id} onClick={() => {}}>Delete</Button>)}',
        '      <Button onClick={() => setPage(page - 1)}>Prev</Button>',
        '      <Button onClick={() => setPage(page + 1)}>Next</Button>',
        '      <Button onClick={() => setLimit(Math.min(limit + 20, 100))}>More</Button>',
        '      {label}',
        '    </div>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/PostDetail.tsx': [
        'export const PostDetail = () => {',
        '  const { slug } = useParams()',
        '  const isPublished = Boolean(slug)',
        '  return (',
        '    <div>',
        '      <nav aria-label="Pages"><Pagination page={1} totalPages={2} onPageChange={() => {}} /></nav>',
        '      {isPublished && <CommentThread articleId="1" />}',
        '    </div>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/A.test.tsx':
        'import { createRoot } from "react-dom/client"; createRoot(document.body); it("a", () => {})',
      'app/src/pages/B.test.tsx':
        'import { createRoot } from "react-dom/client"; createRoot(document.body); it("b", () => {})',
      'app/src/pages/C.test.tsx':
        'import { createRoot } from "react-dom/client"; createRoot(document.body); it("c", () => {})',
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('omits REFERENCES "users"("id")'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Do not hand-roll 'function requireCaller("))).toBe(
      true,
    )
    expect(apiRes.errors.some((m) => m.includes('leaks raw Zod validation error structure'))).toBe(
      true,
    )
    expect(
      apiRes.errors.some((m) =>
        m.includes("Avoid unsafe type assertion 'row.condition as ToolCondition'"),
      ),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('mounts router on a bare express() app'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) => m.includes("Do not chain .replace('{{...}}', ...) on t(...)")),
    ).toBe(true)
    expect(
      appRes.errors.some((m) =>
        m.includes(
          'Repeated row/card action button inside .map() omits a disambiguating aria-label',
        ),
      ),
    ).toBe(true)
    expect(
      appRes.errors.some((m) =>
        m.includes('submits text fields without client-side .trim() validation'),
      ),
    ).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('hand-rolls Previous/Next pagination controls')),
    ).toBe(true)
    expect(
      appRes.errors.some((m) =>
        m.includes('Search form omits role="search" or <Input type="search">'),
      ),
    ).toBe(true)
    expect(
      appRes.errors.some((m) => m.includes('do not wrap <Pagination> inside another <nav>')),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes('Do not cap incremental Load More limits'))).toBe(
      true,
    )
    expect(
      appRes.errors.some((m) =>
        m.includes('frontend test files each repeat local createRoot() mount boilerplate'),
      ),
    ).toBe(true)
  })

  it('catches v2-r21 defects (page>1 gated Pagination, COMMENTS_LIMIT=50 in components, logout missing 401 revocation, missing cross-author draft PUT 404, missing stranger comment DELETE 403/404, missing tag API test)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'blog-app',
        workspaces: ['api', 'app'],
      }),
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-resource': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-comment': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts': 'export const r = "/log-out"\n',
      'api/src/handlers/articles.ts': 'export const a = 1\n',
      'api/src/handlers/tools.ts': "router.patch('/:id', () => {})\n",
      'api/migrations/1796470000000_create_requests.sql':
        "CREATE TABLE \"requests\" (\"status\" text CHECK (\"status\" IN ('pending', 'approved', 'declined', 'returned')));\n",
      'api/src/repositories/requests.ts': [
        'export async function findRequests() {',
        '  return query(\'SELECT * FROM "requests" ORDER BY "createdAt" DESC\')',
        '}',
      ].join('\n'),
      'api/src/services/tools.ts': [
        "import { search } from '@molecule/api-search'",
        'export const isUniq = (c: string) => c === "SQLITE_CONSTRAINT_UNIQUE"',
        'export const runSearch = (offset: number, limit: number) => search("t", "q", { page: Math.floor(offset / limit) + 1 })',
        'export async function deleteTool(id: string) { return id }',
      ].join('\n'),
      'api/src/__tests__/blog.test.ts': [
        'it("runs", async () => {',
        '  const s = await create(0); void s',
        '  expect(400).toBe(400); expect(401).toBe(401)',
        '  await fetch("/api/users/log-in")',
        '  const draft = { status: "draft" }',
        '  await fetch("/api/articles/draft-slug"); expect(404).toBe(404)',
        '  await fetch("/api/articles/pub", { method: "PUT" }); expect(403).toBe(403)',
        '  await fetch("/api/articles/pub", { method: "DELETE" }); expect(403).toBe(403)',
        '  await fetch("/api/comments/1", { method: "DELETE" }); expect(204).toBe(204)',
        '  await fetch("/api/users/log-out", { method: "POST" }); expect(200).toBe(200)',
        '  void draft',
        '})',
      ].join('\n'),
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Requests.tsx': [
        'export const Requests = ({ http, toolName }: any) => {',
        '  return <Button onClick={() => http.patch("/requests/1", { status: "approved" })}>{toolName}</Button>',
        '}',
      ].join('\n'),
      'app/src/pages/Feed.tsx': [
        'export const Feed = ({ list }: any) => (',
        '  <div>{list.page > 1 && <Pagination page={list.page} totalPages={3} onPageChange={() => {}} />}</div>',
        ')',
      ].join('\n'),
      'app/src/components/CommentSection.tsx': [
        'const COMMENTS_LIMIT = 50',
        'export const CommentSection = () => <div>{COMMENTS_LIMIT}</div>',
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(
      apiRes.errors.some((m) =>
        m.includes('never exercise logout and server-side token revocation'),
      ),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("Repository list query 'findRequests'"))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes("without PostgreSQL '23505'"))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('Math.floor(offset / limit) + 1'))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((m) =>
        m.includes('<Pagination> is gated on page > 1 without totalPages > 1'),
      ),
    ).toBe(true)
    expect(
      appRes.errors.some((m) =>
        m.includes('Hardcoded limit/perPage >= 50 in components/CommentSection.tsx'),
      ),
    ).toBe(true)
    expect(appRes.errors.some((m) => m.includes("calls .put()/.patch() for 'tool'"))).toBe(true)
  })

  it('catches v2-r22 defects (terminal viewerRequestStatus form lockout, string/const page limit without Pagination, Math.min(offset+limit) FTS cap, unescaped SQL LIKE, split approve+auto-decline, non-transactional lent delete, dynamic 500 error helper)', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({ name: 'tools-app', workspaces: ['api', 'app'] }),
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-resource': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/types/contracts.ts':
        "export type BorrowRequestStatus = 'pending' | 'approved' | 'declined' | 'returned'\nexport interface ToolDetail { viewerRequestStatus: BorrowRequestStatus | null }\n",
      'api/src/repositories/tools.ts': [
        'export async function searchTools(offset: number, limit: number, q: string) {',
        '  const cap = { perPage: Math.min(offset + limit, 200) }',
        '  const pat = `%${q.toLowerCase()}%`',
        '  return [cap, `SELECT * FROM tools WHERE LOWER(name) LIKE $1`, pat]',
        '}',
      ].join('\n'),
      'api/src/services/tools.ts': [
        'export async function deleteTool(tool: { id: string; status: string }, del: (id: string) => Promise<void>) {',
        "  if (tool.status === 'lent') return { ok: false, status: 409 }",
        '  await del(tool.id)',
        '  await deleteToolById(tool.id)',
        '}',
      ].join('\n'),
      'api/src/services/requests.ts': [
        'export async function decide(id: string) {',
        '  await updateRequestStatus(id, "approved")',
        '  await declineOtherPending(id)',
        '}',
      ].join('\n'),
      'api/src/handlers/http.ts': [
        'export function sendServiceError(res: any, err: unknown) {',
        '  if (err instanceof HttpError) { res.status(err.status).json({ error: err.message }); return }',
        '}',
      ].join('\n'),
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/ToolDetail.tsx': [
        'export const ToolDetail = ({ tool }: any) => (',
        '  <div>{!tool.viewerRequestStatus && <Form onFormSubmit={() => {}}><Button type="submit">Request</Button></Form>}</div>',
        ')',
      ].join('\n'),
      'app/src/pages/Requests.tsx': [
        'export const Requests = () => {',
        "  const params = new URLSearchParams({ limit: '20' })",
        '  return <div>{params.toString()}</div>',
        '}',
      ].join('\n'),
      'app/src/pages/MyTools.tsx': [
        'const MY_TOOLS_LIMIT = 50',
        'export const MyTools = () => <div>{MY_TOOLS_LIMIT}</div>',
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(
      apiRes.errors.some((m) => m.includes('Do not compute perPage/limit as offset + limit')),
    ).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('without escaping wildcard characters'))).toBe(true)
    expect(apiRes.errors.some((m) => m.includes('forwards error status (including 500)'))).toBe(
      true,
    )

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(appRes.errors.filter((m) => m.includes('Hardcoded fixed limit/perPage')).length).toBe(2)

    // Counterexample: 4xx-only ServiceResult helper must NOT trigger.
    const cleanRoot = makeWorkspace({
      'package.json': JSON.stringify({ name: 'clean-tools', workspaces: ['api', 'app'] }),
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-resource': '1.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
        },
      }),
      'api/src/handlers/http.ts':
        'export function sendServiceError(res: any, r: { status: 400 | 404 | 409; error: string }) { res.status(r.status).json({ error: r.error }) }\n',
    })
    const cleanApi = runStaticQualityChecks(cleanRoot, join(cleanRoot, 'api'))
    expect(cleanApi.errors.some((m) => m.includes('forwards error status'))).toBe(false)

    // General UI & API checks: dynamic import('../server.js') helper, self-closing <ConfirmButton />, unlabeled <TagInput>, tags.slice(0, 12)
    const blogRoot = makeWorkspace({
      'package.json': JSON.stringify({ name: 'blog-r22', workspaces: ['api', 'app'] }),
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
          '@molecule/api-resource-comment': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts': 'export const r = "/log-out"\n',
      'api/src/handlers/articles.ts': 'export const a = 1\n',
      'api/src/__tests__/support.ts':
        'export async function start() { const { create } = await import("../server.js"); return create(0) }\n',
      'api/src/__tests__/articles.test.ts': [
        'import { start } from "./support.js"',
        'it("checks", async () => {',
        '  await start()',
        '  await api("GET", "/articles"); expect(200).toBe(200)',
        '})',
      ].join('\n'),
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Studio.tsx': [
        'export const Studio = ({ items, tags }: any) => (',
        '  <div>{tags.slice(0, 12).map((tg: string) => <span key={tg}>{tg}</span>)}{items.map((x: any) => <ConfirmButton key={x.id} label="Delete" confirmLabel="Confirm" onConfirm={() => {}} />)}<TagInput value={[]} onChange={() => {}} /></div>',
        ')',
      ].join('\n'),
    })
    const blogApi = runStaticQualityChecks(blogRoot, join(blogRoot, 'api'))
    expect(blogApi.errors.some((m) => m.includes('never exercise POST /api/users/log-in'))).toBe(
      true,
    )
    const blogApp = runStaticQualityChecks(blogRoot, join(blogRoot, 'app'))
    expect(
      blogApp.errors.some((m) =>
        m.includes('Repeated <ConfirmButton /> inside .map() omits a disambiguating aria-label'),
      ),
    ).toBe(true)
    expect(blogApp.errors.some((m) => m.includes('<TagInput> omits an accessible label'))).toBe(
      true,
    )
    expect(blogApp.errors.some((m) => m.includes('Tag filter bar silently truncates tags'))).toBe(
      true,
    )
  })

  it('catches vacuous 0-test API suite, logout 401 without revoked token, and phantom DROP TABLE migration', () => {
    const emptyApiRoot = makeWorkspace({
      'package.json': JSON.stringify({ name: 'blog-r23', workspaces: ['api', 'app'] }),
      'api/package.json': JSON.stringify({
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
        },
      }),
      'api/migrations/1796470000000_drop_unused_posts.sql': 'DROP TABLE IF EXISTS "posts";\n',
      'api/src/handlers/auth.ts': 'export const r = "/log-out"\n',
      'api/src/handlers/articles.ts': 'export const a = 1\n',
    })
    const emptyApiRes = runStaticQualityChecks(emptyApiRoot, join(emptyApiRoot, 'api'))
    expect(
      emptyApiRes.errors.some((m) => m.includes('No API unit/integration test files found')),
    ).toBe(true)
    expect(emptyApiRes.errors.some((m) => m.includes("Migration drops table 'posts'"))).toBe(true)

    const badLogoutRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts': 'export const r = "/log-out"\n',
      'api/src/handlers/tools.ts': 'export const t = 1\n',
      'api/src/__tests__/api.test.ts': [
        'it("logout", async () => {',
        '  await create(0); await fetch("/api/users/log-in")',
        '  await fetch("/api/users/log-out", { method: "POST" })',
        '  const me = await fetch("/api/users/me"); expect(me.status).toBe(401)',
        '})',
      ].join('\n'),
    })
    const badLogoutRes = runStaticQualityChecks(badLogoutRoot, join(badLogoutRoot, 'api'))
    expect(
      badLogoutRes.errors.some((m) => m.includes('send the revoked Bearer token/cookie')),
    ).toBe(true)
  })

  it('allows zero-arg AsyncLocalStorage withTransaction() and SQLite TEXT PRIMARY KEY tables', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/migrations/1796600000000_items.sql':
        'CREATE TABLE IF NOT EXISTS "items" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL);\n',
      'api/src/repositories/items.ts': [
        "import { updateById, withTransaction } from '@molecule/api-database'",
        'export async function renameItem(id: string, name: string) {',
        '  return withTransaction(async () => updateById("items", id, { name }))',
        '}',
      ].join('\n'),
    })
    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((m) => m.includes('withTransaction'))).toBe(false)
    expect(apiRes.errors.some((m) => m.includes('TEXT PRIMARY KEY'))).toBe(false)
  })
})

describe('envExampleLines & server log path', () => {
  it('writes safe non-secret defaults like SQLITE_PATH while keeping sensitive keys blank', () => {
    const lines = envExampleLines([
      { name: 'SQLITE_PATH', required: false, default: './data/app.db', label: 'SQLite path' },
      { name: 'JWT_PRIVATE_KEY', required: true, generate: 'rsa-private', label: 'JWT key' },
      { name: 'STRIPE_SECRET_KEY', required: true, default: 'sk_test_never', label: 'Stripe' },
    ])
    expect(lines).toContain('SQLITE_PATH=./data/app.db')
    expect(lines).toContain('JWT_PRIVATE_KEY=')
    expect(lines).toContain('STRIPE_SECRET_KEY=')
  })

  it('logs req.path, normalizes TRUST_PROXY/PORT/origins, hashes inline scripts, and attaches lifecycle before listen in server.ts.tpl', () => {
    const tpl = readFileSync(
      new URL('../../../templates/api/server.ts.tpl', import.meta.url),
      'utf8',
    )
    expect(tpl).toContain('path: req.path,')
    expect(tpl).not.toContain('path: req.originalUrl,')
    expect(tpl).toContain("trustProxy.toLowerCase() !== 'false'")
    expect(tpl).toContain("trustProxy !== '0'")
    expect(tpl).toContain('function resolvePort(')
    expect(tpl).toContain('function normalizeOrigin(')
    expect(tpl).toContain('scriptHashes')
    expect(tpl).toContain('errStatus === 401')
    expect(tpl).not.toContain('logger.error(')
    expect(tpl).not.toContain('\u2014')
    expect(tpl.indexOf('lifecycle?.attachServer(listener)')).toBeLessThan(
      tpl.indexOf('listener.listen(port'),
    )
  })

  it('parses quoted, typed, and template-literal branding constants and escapes XML/HTML in generate-icons.mjs.tpl', () => {
    const tpl = readFileSync(
      new URL('../../../templates/app/shared/generate-icons.mjs.tpl', import.meta.url),
      'utf8',
    )
    const fnMatch = tpl.match(/function readConst\(name, fallback\) \{[\s\S]*?\n\}/)
    expect(fnMatch).not.toBeNull()
    const runReadConst = new Function(
      'brandingText',
      'name',
      'fallback',
      `${fnMatch![0]}; return readConst(name, fallback);`,
    ) as (brandingText: string, name: string, fallback: string) => string
    expect(runReadConst('export const APP_NAME = "Inkwell Blog"', 'APP_NAME', 'App')).toBe(
      'Inkwell Blog',
    )
    expect(runReadConst("export const APP_NAME = 'Inkwell\\'s Blog'", 'APP_NAME', 'App')).toBe(
      "Inkwell's Blog",
    )
    expect(runReadConst('export const APP_NAME: string = `A & B`', 'APP_NAME', 'App')).toBe('A & B')
    expect(runReadConst('export const OTHER = "x"', 'APP_NAME', 'App')).toBe('App')
    expect(tpl).toContain('escapeXml(appName)')
    expect(tpl).toContain('escapeXml(appDescription)')
    expect(tpl).toContain('(_, before, after) => `${before}${escapeXml(value)}${after}`')
  })

  it('catches undeclared runtime package imports in api/app src and missing query-cache clear in multi-test App suites', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'demo-api',
        dependencies: {
          '@molecule/api-database': '1.0.0',
          '@molecule/api-resource': '1.0.0',
          express: '5.3.0',
          cors: '2.8.5',
        },
      }),
      'api/src/handlers/items.ts':
        "import { z } from 'zod'\nimport type { Request } from 'express'\nexport const s = z.object({})\nexport type R = Request\n",
      'app/package.json': JSON.stringify({
        name: 'demo-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-react': '5.0.0',
          '@molecule/app-query': '1.0.0',
          react: '19.0.0',
        },
      }),
      'app/src/App.tsx': 'export function App() { return null }\n',
      'app/src/__tests__/App.test.tsx': [
        "import { MemoryRouter } from 'react-router'",
        "import { describe, expect, it } from 'vitest'",
        "import { App } from '../App.js'",
        "describe('App', () => {",
        "  it('loads', () => { expect(<MemoryRouter><App /></MemoryRouter>).toBeTruthy() })",
        "  it('handles error', () => { expect(<MemoryRouter><App /></MemoryRouter>).toBeTruthy() })",
        '})',
      ].join('\n'),
    })

    const apiRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(apiRes.errors.some((e) => e.includes("Imports 'zod' without declaring it"))).toBe(true)

    const appRes = runStaticQualityChecks(root, join(root, 'app'))
    expect(
      appRes.errors.some((e) =>
        e.includes('without clearing the shared @molecule/app-query cache'),
      ),
    ).toBe(true)
  })

  it('scopes git repos with a scaffold baseline commit to files changed since baseline (even when clean)', async () => {
    const { execFileSync } = await import('node:child_process')
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'template-api',
        dependencies: {
          '@molecule/api-database': '1.0.0',
          '@molecule/api-resource': '1.0.0',
          express: '5.3.0',
          cors: '2.8.5',
        },
      }),
      // Pre-existing template handler with deliberate violation (undeclared dep + 204.json).
      'api/src/handlers/habits.ts':
        "import { z } from 'zod'\nexport const list = (res: { status: (c: number) => { json: (b: unknown) => void } }) => { z.string(); res.status(204).json({}) }\n",
    })
    const git = (args: string[]): Buffer =>
      execFileSync('git', args, {
        cwd: root,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Test',
          GIT_AUTHOR_EMAIL: 'test@example.com',
          GIT_COMMITTER_NAME: 'Test',
          GIT_COMMITTER_EMAIL: 'test@example.com',
        },
      })
    git(['init'])
    git(['add', '.'])
    git(['commit', '-m', 'Initial scaffold'])

    // Clean untouched scaffold/template must produce 0 errors (not fall back to full-repo scan).
    const cleanRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(cleanRes.errors).toEqual([])

    // Adding a new file and committing it on top of Initial scaffold still flags ONLY the new file.
    writeFileSync(
      join(root, 'api/src/handlers/extra.ts'),
      "import { z } from 'zod'\nexport const listExtra = () => z.string()\n",
    )
    git(['add', 'api/src/handlers/extra.ts'])
    git(['commit', '-m', 'feat: add extra handler'])

    const afterCommitRes = runStaticQualityChecks(root, join(root, 'api'))
    expect(afterCommitRes.errors.some((e) => e.includes('handlers/extra.ts'))).toBe(true)
    expect(afterCommitRes.errors.some((e) => e.includes('handlers/habits.ts'))).toBe(false)
  })

  it('warns on unused installed @molecule/* packages and unbonded cores without false-positiving on peers, locales, or Vite PWA bundles', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'custom-app',
        dependencies: {
          '@molecule/app-bond': '1.0.0',
          '@molecule/app-react': '5.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '4.0.0',
          '@molecule/app-locales-common': '1.0.0',
          '@molecule/app-pwa-default': '1.0.0',
          '@molecule/app-version': '1.0.0',
          '@molecule/app-relative-time-react': '1.0.0',
          '@molecule/app-keyboard-shortcuts': '1.0.0',
        },
        devDependencies: {
          '@molecule/app-vite-config-default': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "import { Button } from '@molecule/app-ui-react'\nexport const routes = [{ path: '/', element: <Button>Hi</Button> }, { path: '*', element: null }]\n",
      'app/src/__tests__/app.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { expect, it } from 'vitest'\nit('mounts', () => { const el = document.createElement('div'); const r = createRoot(el); el.querySelector('button')?.click(); r.unmount(); expect(1).toBe(1) })\n",
    })

    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors).toEqual([])
    const unusedWarn = res.warnings.find((w) => w.includes('never imported in this workspace'))
    expect(unusedWarn).toBeDefined()
    expect(unusedWarn).toContain('@molecule/app-relative-time-react')
    expect(unusedWarn).toContain('@molecule/app-keyboard-shortcuts')
    expect(unusedWarn).toContain('remove --unused')
    // Must not false-positive on used packages, their peers, locales, or Vite-injected PWA/version packages.
    expect(unusedWarn).not.toContain('@molecule/app-ui')
    expect(unusedWarn).not.toContain('@molecule/app-locales-common')
    expect(unusedWarn).not.toContain('@molecule/app-pwa-default')
    expect(unusedWarn).not.toContain('@molecule/app-version')

    const unbondedWarn = res.warnings.find((w) => w.includes('installed without a provider bond'))
    expect(unbondedWarn).toBeDefined()
    expect(unbondedWarn).toContain('@molecule/app-keyboard-shortcuts')
    expect(unbondedWarn).toContain('@molecule/app-keyboard-shortcuts-hotkeys --inject')
  })

  it('skips unused-package warnings when a workspace uses a bonds-default bundle', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'bundle-app',
        dependencies: {
          '@molecule/app-bonds-default-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '4.0.0',
          '@molecule/app-relative-time-react': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "import { Button } from '@molecule/app-ui-react'\nexport const routes = [{ path: '/', element: <Button>Hi</Button> }, { path: '*', element: null }]\n",
      'app/src/__tests__/app.test.tsx':
        "import { createRoot } from 'react-dom/client'\nimport { expect, it } from 'vitest'\nit('mounts', () => { const el = document.createElement('div'); const r = createRoot(el); el.querySelector('button')?.click(); r.unmount(); expect(1).toBe(1) })\n",
    })

    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors).toEqual([])
    expect(res.warnings.some((w) => w.includes('never imported'))).toBe(false)
    expect(res.warnings.some((w) => w.includes('without a provider bond'))).toBe(false)
  })

  it('catches untouched placeholder README and stale template refs on static/app projects without api/', () => {
    const root = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'project',
        scripts: { dev: 'vite', build: 'vite build', test: 'vitest run' },
      }),
      'README.md': '# project\n\nSet `VITE_POSTHOG_KEY` and put posts in `app/content/`.\n',
      'app/package.json': JSON.stringify({
        name: 'my-static-blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '4.0.0',
        },
      }),
      'app/src/pages/Home.tsx': 'export function Home() { return <main>Hi</main> }\n',
      'app/src/__tests__/app.test.tsx':
        "import { expect, it } from 'vitest'\nit('ok', () => { expect(1).toBe(1) })\n",
    })

    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors.some((e) => e.includes("untouched '# project'"))).toBe(true)
    expect(res.errors.some((e) => e.includes('VITE_POSTHOG_KEY'))).toBe(true)
    expect(res.errors.some((e) => e.includes('app/content/'))).toBe(true)
    expect(res.errors.some((e) => e.includes("placeholder name 'project'"))).toBe(true)
  })

  it('does not flag api/src/types/contracts.ts as unused when handlers only wrap @molecule/api-resource-* packages', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'resource-blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-article': '1.0.0',
        },
      }),
      'api/src/types/contracts.ts': 'export interface HealthCheck { ok: boolean }\n',
      'api/src/handlers/articles.ts':
        "import { createArticle } from '@molecule/api-resource-article'\nexport const handler = createArticle\n",
    })

    const res = runStaticQualityChecks(root, join(root, 'api'))
    expect(res.errors.some((e) => e.includes('api/src/types/contracts.ts is unused'))).toBe(false)
  })

  it('flags shared beforeAll() DB setup on the first check even with 2-3 API tests', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/posts.ts': "import { Router } from 'express'\nexport const r = Router()\n",
      'api/src/__tests__/api.test.ts': `
        import { beforeAll, it, expect } from 'vitest'
        beforeAll(async () => { await create(0) })
        it('a', async () => { const res = await fetch('/api/posts'); expect(res.status).toBe(200) })
        it('b', async () => { const res = await fetch('/api/posts'); expect(res.status).toBe(200) })
        it('c', async () => { const res = await fetch('/api/posts'); expect(res.status).toBe(200) })
      `,
    })
    const res = runStaticQualityChecks(root, join(root, 'api'))
    expect(res.errors.some((e) => e.includes('shares one beforeAll() database/server'))).toBe(true)
  })

  it('recognizes routed helper calls like open("/route") wrapping initialEntries in UI route coverage', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/pages/Home.tsx': 'export function Home() { return <section /> }\n',
      'app/src/pages/ArticleDetail.tsx': 'export function ArticleDetail() { return <section /> }\n',
      'app/src/pages/Editor.tsx': 'export function Editor() { return <section /> }\n',
      'app/src/pages/Tags.tsx': 'export function Tags() { return <section /> }\n',
      'app/src/pages/Search.tsx': 'export function Search() { return <section /> }\n',
      'app/src/__tests__/app.test.tsx': `
        import { it, expect } from 'vitest'
        import { MemoryRouter } from '@molecule/app-routing-react-router'
        import { App } from '../App.js'
        import { renderApp } from '../test-utils/renderApp.js'
        async function open(path: string) {
          return renderApp(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
        }
        it('a', async () => { await open('/articles/hello'); expect(1).toBe(1) })
        it('b', async () => { await open('/editor'); expect(1).toBe(1) })
        it('c', async () => { await open('/tags'); expect(1).toBe(1) })
        it('d', async () => { await open('/search'); expect(1).toBe(1) })
      `,
    })
    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(false)
  })

  it('does not flag pathname === "/login" comparisons in Header.tsx as duplicate auth links, while still flagging real auth links beside UserMenu', () => {
    const cleanRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/components/Header.tsx': `
        export function Header({ pathname }: { pathname: string }) {
          const onAuthPage = pathname === '/login' || pathname === '/signup'
          return <AppHeader userMenu={<UserMenu />} actions={onAuthPage ? null : <button>Write</button>} />
        }
      `,
    })
    const cleanRes = runStaticQualityChecks(cleanRoot, join(cleanRoot, 'app'))
    expect(cleanRes.errors.some((e) => e.includes('duplicates auth links'))).toBe(false)

    const badRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/components/Header.tsx': `
        export function Header() {
          return <AppHeader userMenu={<UserMenu />} navigation={{ label: 'Main', links: { '/login': { children: 'Log in' } } }} />
        }
      `,
    })
    const badRes = runStaticQualityChecks(badRoot, join(badRoot, 'app'))
    expect(badRes.errors.some((e) => e.includes('duplicates auth links'))).toBe(true)

    // Mutually exclusive signed-in UserMenu vs signed-out /login & /signup links must NOT false-positive.
    const gatedRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/components/Header.tsx': `
        export function Header({ isAuthenticated }: { isAuthenticated: boolean }) {
          return <header><nav>{isAuthenticated ? <UserMenu /> : <Link to="/login">Log in</Link>}</nav></header>
        }
      `,
    })
    const gatedRes = runStaticQualityChecks(gatedRoot, join(gatedRoot, 'app'))
    expect(gatedRes.errors.some((e) => e.includes('duplicates auth links'))).toBe(false)
  })

  it('recognizes routed test helpers imported from app/src/test-utils without matching unimported same-name helpers', () => {
    const importedRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Feed.tsx': 'export const Feed = () => <section><h1>Feed</h1></section>\n',
      'app/src/pages/Editor.tsx':
        'export const Editor = () => <section><h1>Editor</h1></section>\n',
      'app/src/pages/Tags.tsx': 'export const Tags = () => <section><h1>Tags</h1></section>\n',
      'app/src/test-utils/renderApp.tsx': `
        import { MemoryRouter } from '@molecule/app-routing-react-router'
        import { createRoot } from 'react-dom/client'
        import { App } from '../App.js'
        export async function openRoute(path: string) {
          const root = createRoot(document.createElement('div'))
          root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
          return root
        }
      `,
      'app/src/__tests__/routes.test.tsx': `
        import { openRoute } from '../test-utils/renderApp.js'
        it('feed', async () => { await openRoute('/feed'); document.body.click(); expect(1).toBe(1) })
        it('editor', async () => { await openRoute('/editor'); expect(1).toBe(1) })
        it('tags', async () => { await openRoute('/tags'); expect(1).toBe(1) })
        it('err', async () => { await fetch('/api/feed'); expect(500).toBe(500) })
      `,
    })
    const importedRes = runStaticQualityChecks(importedRoot, join(importedRoot, 'app'))
    expect(importedRes.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(false)

    const unimportedRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Feed.tsx': 'export const Feed = () => <section><h1>Feed</h1></section>\n',
      'app/src/pages/Editor.tsx':
        'export const Editor = () => <section><h1>Editor</h1></section>\n',
      'app/src/pages/Tags.tsx': 'export const Tags = () => <section><h1>Tags</h1></section>\n',
      'app/src/test-utils/renderApp.tsx': `
        import { MemoryRouter } from '@molecule/app-routing-react-router'
        import { createRoot } from 'react-dom/client'
        import { App } from '../App.js'
        export async function openRoute(path: string) {
          const root = createRoot(document.createElement('div'))
          root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
          return root
        }
      `,
      'app/src/__tests__/routes.test.tsx': `
        const openRoute = (p: string) => p
        it('feed', async () => { openRoute('/feed'); document.body.click(); expect(1).toBe(1) })
        it('editor', async () => { openRoute('/editor'); expect(1).toBe(1) })
        it('tags', async () => { openRoute('/tags'); expect(1).toBe(1) })
        it('err', async () => { await fetch('/api/feed'); expect(500).toBe(500) })
      `,
    })
    const unimportedRes = runStaticQualityChecks(unimportedRoot, join(unimportedRoot, 'app'))
    expect(unimportedRes.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(
      true,
    )

    // Unrelated file exporting a same-named non-routed helper must not satisfy coverage;
    // aliased import from the real helper file must satisfy it.
    const aliasedRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Feed.tsx': 'export const Feed = () => <section><h1>Feed</h1></section>\n',
      'app/src/pages/Editor.tsx':
        'export const Editor = () => <section><h1>Editor</h1></section>\n',
      'app/src/pages/Tags.tsx': 'export const Tags = () => <section><h1>Tags</h1></section>\n',
      'app/src/test-utils/renderApp.tsx': `
        import { MemoryRouter } from '@molecule/app-routing-react-router'
        import { createRoot } from 'react-dom/client'
        import { App } from '../App.js'
        export async function openRoute(path: string) {
          const root = createRoot(document.createElement('div'))
          root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
          return root
        }
      `,
      'app/src/test-utils/unrelated.tsx': 'export const openRoute = (p: string) => p\n',
      'app/src/__tests__/routes.test.tsx': `
        import { openRoute as go } from '../test-utils/renderApp.js'
        it('feed', async () => { await go('/feed'); document.body.click(); expect(1).toBe(1) })
        it('editor', async () => { await go('/editor'); expect(1).toBe(1) })
        it('tags', async () => { await go('/tags'); expect(1).toBe(1) })
        it('err', async () => { await fetch('/api/feed'); expect(500).toBe(500) })
      `,
    })
    const aliasedRes = runStaticQualityChecks(aliasedRoot, join(aliasedRoot, 'app'))
    expect(aliasedRes.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(false)

    const wrongModuleRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/Feed.tsx': 'export const Feed = () => <section><h1>Feed</h1></section>\n',
      'app/src/pages/Editor.tsx':
        'export const Editor = () => <section><h1>Editor</h1></section>\n',
      'app/src/pages/Tags.tsx': 'export const Tags = () => <section><h1>Tags</h1></section>\n',
      'app/src/test-utils/renderApp.tsx': `
        import { MemoryRouter } from '@molecule/app-routing-react-router'
        import { createRoot } from 'react-dom/client'
        import { App } from '../App.js'
        export async function openRoute(path: string) {
          const root = createRoot(document.createElement('div'))
          root.render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
          return root
        }
      `,
      'app/src/test-utils/unrelated.tsx': 'export const openRoute = (p: string) => p\n',
      'app/src/__tests__/routes.test.tsx': `
        import { openRoute } from '../test-utils/unrelated.js'
        it('feed', async () => { openRoute('/feed'); document.body.click(); expect(1).toBe(1) })
        it('editor', async () => { openRoute('/editor'); expect(1).toBe(1) })
        it('tags', async () => { openRoute('/tags'); expect(1).toBe(1) })
        it('err', async () => { await fetch('/api/feed'); expect(500).toBe(500) })
      `,
    })
    const wrongModuleRes = runStaticQualityChecks(wrongModuleRoot, join(wrongModuleRoot, 'app'))
    expect(wrongModuleRes.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(
      true,
    )
  })

  it('checks every TagInput occurrence and accepts useId() htmlFor associations', () => {
    const okRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-tag-input-react': '1.0.0',
        },
      }),
      'app/src/pages/Editor.tsx': `
        import { useId } from 'react'
        import { Label } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Editor() {
          const tagId = useId()
          return <section><Label htmlFor={tagId}>Tags</Label><TagInput id={tagId} value={[]} onChange={() => {}} /></section>
        }
      `,
    })
    expect(
      runStaticQualityChecks(okRoot, join(okRoot, 'app')).errors.some((e) =>
        e.includes('<TagInput> omits an accessible label'),
      ),
    ).toBe(false)

    const secondMissingRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-tag-input-react': '1.0.0',
        },
      }),
      'app/src/pages/Editor.tsx': `
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Editor() {
          return (
            <section>
              <TagInput aria-label="Primary tags" value={[]} onChange={() => {}} />
              <TagInput value={[]} onChange={() => {}} />
            </section>
          )
        }
      `,
    })
    expect(
      runStaticQualityChecks(secondMissingRoot, join(secondMissingRoot, 'app')).errors.some((e) =>
        e.includes('<TagInput> omits an accessible label'),
      ),
    ).toBe(true)
  })

  it('allows devDependencies imports in __tests__/, tests/, and test-utils/ while rejecting them in runtime files and ignoring unused API helpers', () => {
    const helperDirsRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          express: '5.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource': '1.0.0',
        },
        devDependencies: {
          vitest: '4.0.0',
          '@molecule/api-testing': '1.0.0',
        },
      }),
      'api/src/test-utils/testServer.ts':
        "import { createTestApp } from '@molecule/api-testing'\nexport const boot = createTestApp\n",
      'api/src/tests/helpers.ts':
        "import { createTestApp } from '@molecule/api-testing'\nexport const make = createTestApp\n",
      'api/src/__tests__/setup.ts':
        "import { createTestApp } from '@molecule/api-testing'\nexport const setup = createTestApp\n",
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          react: '19.0.0',
          'react-dom': '19.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
        devDependencies: {
          vitest: '4.0.0',
          '@testing-library/react': '16.0.0',
        },
      }),
      'app/src/test-utils/renderApp.tsx':
        "import { render } from '@testing-library/react'\nexport const renderApp = render\n",
      'app/src/tests/fixtures.ts':
        "import { render } from '@testing-library/react'\nexport const fixture = render\n",
    })

    const apiHelperRes = runStaticQualityChecks(helperDirsRoot, join(helperDirsRoot, 'api'))
    expect(apiHelperRes.errors.some((e) => e.includes("Imports '@molecule/api-testing'"))).toBe(
      false,
    )
    const appHelperRes = runStaticQualityChecks(helperDirsRoot, join(helperDirsRoot, 'app'))
    expect(appHelperRes.errors.some((e) => e.includes("Imports '@testing-library/react'"))).toBe(
      false,
    )

    // Counterexample: runtime code importing a devDependency MUST still fail.
    const runtimeImportRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        dependencies: {
          express: '5.0.0',
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-resource': '1.0.0',
        },
        devDependencies: {
          '@molecule/api-testing': '1.0.0',
        },
      }),
      'api/src/handlers/posts.ts':
        "import { createTestApp } from '@molecule/api-testing'\nexport const bad = createTestApp\n",
    })
    const runtimeRes = runStaticQualityChecks(runtimeImportRoot, join(runtimeImportRoot, 'api'))
    expect(
      runtimeRes.errors.some((e) =>
        e.includes(
          "Imports '@molecule/api-testing' without declaring it in api/package.json dependencies",
        ),
      ),
    ).toBe(true)

    // Counterexample: HTTP helper exists in test-utils/, but no test file imports/uses it.
    const unusedHelperRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts': "router.post('/logout', () => {})\n",
      'api/src/handlers/posts.ts': "router.get('/', () => {})\n",
      'api/src/test-utils/httpHelper.ts': [
        "import { create } from '../server.js'",
        'export async function runAll() {',
        '  await create(0)',
        '  await fetch("/api/users/log-in")',
        '  await fetch("/api/users/logout", { method: "POST" })',
        '  await fetch("/api/users/me", { headers: { Authorization: "Bearer x" } })',
        '  return [400, 401, 403]',
        '}',
      ].join('\n'),
      'api/src/__tests__/math.test.ts':
        "import { it, expect } from 'vitest'\nit('adds', () => { expect(1 + 1).toBe(2) })\n",
    })
    const unusedHelperRes = runStaticQualityChecks(unusedHelperRoot, join(unusedHelperRoot, 'api'))
    expect(
      unusedHelperRes.errors.some((e) => e.includes('never exercise POST /api/users/log-in')),
    ).toBe(true)
    expect(unusedHelperRes.errors.some((e) => e.includes('never assert 401 Unauthorized'))).toBe(
      true,
    )
    expect(
      unusedHelperRes.errors.some((e) =>
        e.includes('never exercise logout and server-side token revocation'),
      ),
    ).toBe(true)
  })

  it('accepts pre-logout captured-credential clients (regardless of variable name) and revocation helpers while rejecting naive cookie-jar logout', () => {
    const makeApiLogoutWorkspace = (testBody: string): string =>
      makeWorkspace({
        'api/package.json': JSON.stringify({
          name: 'blog-api',
          scripts: { test: 'vitest run' },
          dependencies: {
            '@molecule/api-database-sqlite': '1.0.0',
            '@molecule/api-resource-user': '1.0.0',
          },
          devDependencies: {
            '@molecule/api-testing': '1.0.0',
            vitest: '4.0.0',
          },
        }),
        'api/src/handlers/auth.ts': "router.post('/logout', () => {})\n",
        'api/src/handlers/posts.ts': "router.get('/', () => {})\n",
        'api/src/test-utils/testServer.ts':
          "import { create } from '../server.js'\nimport { closeDefaultPool } from '@molecule/api-database-sqlite'\nexport const startTestApi = async () => ({ app: await create(0), closeDefaultPool })\n",
        'api/src/__tests__/auth.test.ts': [
          "import { it, expect } from 'vitest'",
          "import { startTestApi } from '../test-utils/testServer.js'",
          "it('auth', async () => {",
          '  const api = await startTestApi()',
          "  await api.post('/api/users/log-in', {})",
          '  expect(400).toBe(400); expect(403).toBe(403)',
          testBody,
          '  await api.restart()',
          '})',
          "it('b', () => expect(1).toBe(1))",
          "it('c', () => expect(1).toBe(1))",
          "it('d', () => expect(1).toBe(1))",
        ].join('\n'),
      })

    const hasLogoutError = (body: string): string | undefined => {
      const root = makeApiLogoutWorkspace(body)
      const res = runStaticQualityChecks(root, join(root, 'api'))
      return res.errors.find((e) =>
        e.includes('never exercise logout and server-side token revocation'),
      )
    }

    // 1. Captured-credential client created BEFORE logout with unrelated variable name -> PASS
    expect(
      hasLogoutError(`
        const { accessToken } = await api.signupUser({ email: 'a@b.com', password: 'Password123!' })
        const staleSession = api.createClient({
          headers: { Authorization: \`Bearer \${accessToken}\` },
          cookies: false,
        })
        expect((await staleSession.get('/api/users/me')).status).toBe(200)
        expect((await api.post('/api/users/logout')).status).toBe(200)
        expect((await staleSession.get('/api/users/me')).status).toBe(401)
      `),
    ).toBeUndefined()

    // 2. Identical test with completely arbitrary variable name -> PASS (no identifier spelling bias)
    expect(
      hasLogoutError(`
        const { accessToken: tok } = await api.signupUser({ email: 'a@b.com', password: 'Password123!' })
        const qz9 = api.createClient({ headers: { Authorization: \`Bearer \${tok}\` }, cookies: false })
        expect((await api.post('/api/users/logout')).status).toBe(200)
        expect((await qz9.get('/api/users/me')).status).toBe(401)
      `),
    ).toBeUndefined()

    // 3. Explicit revocation helpers -> PASS
    expect(hasLogoutError('await api.assertLogoutRevokes(accessToken)')).toBeUndefined()
    expect(hasLogoutError('await verifyLogoutRevokes(api, accessToken)')).toBeUndefined()

    // 4. Negative: naive cookie-jar-only logout (even when signupUser destructured accessToken) -> FAIL
    const naiveErr = hasLogoutError(`
      const { accessToken } = await api.signupUser({ email: 'a@b.com', password: 'Password123!' })
      expect(accessToken).toBeTruthy()
      expect((await api.post('/api/users/logout')).status).toBe(200)
      expect((await api.get('/api/users/me')).status).toBe(401)
    `)
    expect(naiveErr).toBeDefined()
    expect(naiveErr).not.toContain('—')

    // 5. Negative: naive isolated cookie-jar createClient() without captured headers -> FAIL
    expect(
      hasLogoutError(`
        const userSession = api.createClient()
        await userSession.post('/api/users', { email: 'a@b.com', password: 'Password123!' })
        await userSession.post('/api/users/logout')
        expect((await userSession.get('/api/users/me')).status).toBe(401)
      `),
    ).toBeDefined()

    // 6. Negative: declared credentialed client before logout but mistakenly re-checked cookie jar api.get() -> FAIL
    expect(
      hasLogoutError(`
        const staleSession = api.createClient({ headers: { Authorization: \`Bearer \${tok}\` }, cookies: false })
        void staleSession
        await api.post('/api/users/logout')
        expect((await api.get('/api/users/me')).status).toBe(401)
      `),
    ).toBeDefined()

    // 7. Negative: tautological literal 401 assertions must NOT count as a valid post-logout 401 check -> FAIL
    for (const tautology of [
      'expect(401).toBe(401)',
      'expect(401).toEqual(401)',
      'expect(401).toStrictEqual(401)',
      'assert.strictEqual(401, 401)',
    ]) {
      expect(
        hasLogoutError(`
          const staleSession = api.createClient({ headers: { Authorization: \`Bearer \${tok}\` }, cookies: false })
          await api.post('/api/users/logout')
          await staleSession.get('/api/users/me')
          ${tautology}
        `),
        tautology,
      ).toBeDefined()
    }

    // 8. Negative: mentioning Authorization / token / /api/users/me after logout WITHOUT sending a post-logout HTTP request -> FAIL
    const noPostRequestErr = hasLogoutError(`
      await api.post('/api/users/logout')
      const authHeader = \`Bearer \${token}\`
      const endpoint = '/api/users/me'
      const revokedStatus = Number('401')
      expect(authHeader).toBeTruthy()
      expect(endpoint).toBe('/api/users/me')
      expect(revokedStatus).toBe(401)
    `)
    expect(noPostRequestErr).toBeDefined()
    expect(noPostRequestErr).toContain('rule: logout-revocation')
    expect(noPostRequestErr).not.toContain('—')

    // 9. Positive: real post-logout HTTP request passing revoked Authorization Bearer header returning 401 -> PASS
    expect(
      hasLogoutError(`
        await api.post('/api/users/logout')
        const meAfter = await api.get('/api/users/me', { headers: { Authorization: \`Bearer \${accessToken}\` } })
        expect(meAfter.status).toBe(401)
      `),
    ).toBeUndefined()
  })

  it('ignores comments and ordinary dark token names for themeToggle={null} while flagging real dark-mode selectors', () => {
    const checkThemeToggle = (themeCss: string): string | undefined => {
      const root = makeWorkspace({
        'app/package.json': JSON.stringify({
          name: 'blog-app',
          dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
        }),
        'app/src/theme.css': themeCss,
        'app/src/App.tsx':
          "export const App = () => [{ path: '/' }, { path: '/studio' }, { path: '/editor' }, { path: '*' }]\n",
        'app/src/components/Header.tsx':
          "export const Header = () => <AppHeader navigation={{ label: 'Main', links: {} }} themeToggle={null} />\n",
      })
      return runStaticQualityChecks(root, join(root, 'app')).errors.find((e) =>
        e.includes('disables themeToggle={null}'),
      )
    }

    // Comment-only dark-theme example (e.g. THEME_CSS_HEADER_CUSTOM) -> PASS
    expect(
      checkThemeToggle(
        "/*\n * [data-mol-mode='dark'] { --color-primary: #42a5f5; }\n * .dark { --bg: #000; }\n */\n:root { --color-primary: #1565c0; }\n",
      ),
    ).toBeUndefined()

    // Ordinary color token names and unrelated classes containing 'dark' -> PASS
    expect(
      checkThemeToggle(
        ':root { --color-dark-ink: #111827; --dark-border: #333; }\n.dark-mode-toggle { color: darkblue; }\n',
      ),
    ).toBeUndefined()

    // Real switchable dark-theme selectors -> FAIL (with clear em-dash-free guidance)
    for (const darkCss of [
      "[data-mol-mode='dark'] { --color-primary: #42a5f5; }\n",
      '[data-theme="dark"] { --color-primary: #42a5f5; }\n',
      '.dark { --color-background: #000; }\n',
      'html.dark { --color-background: #000; }\n',
      '@media (prefers-color-scheme: dark) { :root { --color-background: #000; } }\n',
    ]) {
      const err = checkThemeToggle(darkCss)
      expect(err, darkCss).toBeDefined()
      expect(err).not.toContain('—')
    }
  })

  it('points missing API test diagnostics at startTestApi() when test-utils/testServer.ts exists', () => {
    const withHelper = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/test-utils/testServer.ts': 'export async function startTestApi() { return {} }\n',
      'api/src/handlers/articles.ts': "import { Router } from 'express'\nexport default Router()\n",
    })
    const errWithHelper = runStaticQualityChecks(withHelper, join(withHelper, 'api')).errors.find(
      (e) => e.includes('No API unit/integration test files found'),
    )
    expect(errWithHelper).toBeDefined()
    expect(errWithHelper).toContain('startTestApi() from ../test-utils/testServer.js')
    expect(errWithHelper).not.toContain('create(0)')
    expect(errWithHelper).not.toContain('—')

    const withoutHelper = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'blog-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/articles.ts': "import { Router } from 'express'\nexport default Router()\n",
    })
    const errWithoutHelper = runStaticQualityChecks(
      withoutHelper,
      join(withoutHelper, 'api'),
    ).errors.find((e) => e.includes('No API unit/integration test files found'))
    expect(errWithoutHelper).toBeDefined()
    expect(errWithoutHelper).toContain('create(0) from ../server.js')
    expect(errWithoutHelper).not.toContain('—')
  })

  it('enforces per-sink dangerouslySetInnerHTML sanitization across static markdown sites and DOMPurify files (rule: safe-html)', () => {
    const makeMarkdownWorkspace = (
      files: Record<string, string>,
      opts: { isStatic?: boolean; deps?: Record<string, string> } = {},
    ): StaticQualityResult => {
      const root = makeWorkspace({
        'package.json': JSON.stringify({
          name: 'md-check',
          workspaces: ['app'],
          ...(opts.isStatic ? { molecule: { projectType: 'static' } } : {}),
        }),
        'app/package.json': JSON.stringify({
          name: 'md-check-app',
          scripts: { test: 'vitest run' },
          dependencies: {
            '@molecule/app-react': '1.0.0',
            '@molecule/app-ui': '1.0.0',
            ...(opts.deps ?? {}),
          },
          devDependencies: { vitest: '4.0.0' },
          ...(opts.isStatic ? { molecule: { projectType: 'static' } } : {}),
        }),
        ...files,
      })
      return runStaticQualityChecks(root, join(root, 'app'))
    }

    const safeHtmlErrors = (res: StaticQualityResult): string[] =>
      res.errors.filter((e) => e.includes('dangerouslySetInnerHTML') || e.includes('safe-html'))

    // 1. Direct sanitized markdown render passes.
    expect(
      safeHtmlErrors(
        makeMarkdownWorkspace(
          {
            'app/src/pages/Post.tsx': [
              "import { provider as markdown } from '@molecule/app-markdown-marked'",
              'export function Post({ body }: { body: string }) {',
              '  const rendered = markdown.render(body)',
              '  return <div dangerouslySetInnerHTML={{ __html: rendered.html }} />',
              '}',
            ].join('\n'),
          },
          { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
        ),
      ),
    ).toEqual([])

    // 2. sanitize: false fails immediately with rule: safe-html and zero em-dashes.
    const unsafeSanitizeErrs = safeHtmlErrors(
      makeMarkdownWorkspace(
        {
          'app/src/pages/Post.tsx': [
            "import { provider as markdown } from '@molecule/app-markdown-marked'",
            'export function Post({ body }: { body: string }) {',
            '  const rendered = markdown.render(body, { sanitize: false })',
            '  return <div dangerouslySetInnerHTML={{ __html: rendered.html }} />',
            '}',
          ].join('\n'),
        },
        { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
      ),
    )
    expect(unsafeSanitizeErrs.length).toBeGreaterThan(0)
    expect(unsafeSanitizeErrs[0]).toContain('sanitize: false')
    expect(unsafeSanitizeErrs[0]).toContain('rule: safe-html')
    expect(unsafeSanitizeErrs[0]).not.toContain('—')

    // 3. Unrelated raw HTML sink in the same file as a sanitized markdown render MUST fail.
    const mixedMdErrs = safeHtmlErrors(
      makeMarkdownWorkspace(
        {
          'app/src/pages/Post.tsx': [
            "import { provider as markdown } from '@molecule/app-markdown-marked'",
            'export function Post({ body, rawUserHtml }: { body: string; rawUserHtml: string }) {',
            '  const rendered = markdown.render(body)',
            '  return (',
            '    <div>',
            '      <article dangerouslySetInnerHTML={{ __html: rendered.html }} />',
            '      <aside dangerouslySetInnerHTML={{ __html: rawUserHtml }} />',
            '    </div>',
            '  )',
            '}',
          ].join('\n'),
        },
        { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
      ),
    )
    expect(mixedMdErrs).toHaveLength(1)
    expect(mixedMdErrs[0]).toContain(':7:')
    expect(mixedMdErrs[0]).toContain('rule: safe-html')
    expect(mixedMdErrs[0]).not.toContain('—')

    // 4. DOMPurify sanitizer applied to variable A does NOT exempt variable B.
    const varABErrs = safeHtmlErrors(
      makeMarkdownWorkspace(
        {
          'app/src/pages/Bio.tsx': [
            "import DOMPurify from 'dompurify'",
            'export function Bio({ a, b }: { a: string; b: string }) {',
            '  const safeA = DOMPurify.sanitize(a)',
            '  return (',
            '    <div>',
            '      <section dangerouslySetInnerHTML={{ __html: safeA }} />',
            '      <section dangerouslySetInnerHTML={{ __html: b }} />',
            '    </div>',
            '  )',
            '}',
          ].join('\n'),
        },
        { deps: { dompurify: '3.5.1' } },
      ),
    )
    expect(varABErrs).toHaveLength(1)
    expect(varABErrs[0]).toContain(':7:')
    expect(varABErrs[0]).toContain('rule: safe-html')
    expect(varABErrs[0]).not.toContain('—')

    // 5. Template interpolation `${...}` and string concatenation `+` fail even in static sites.
    for (const badExpr of ['`<p>${query}</p>`', "'<p>' + query + '</p>'"]) {
      const interpErrs = safeHtmlErrors(
        makeMarkdownWorkspace(
          {
            'app/src/content-loader.ts':
              "import { provider as markdown } from '@molecule/app-markdown-marked'\nexport const renderPost = (md: string) => markdown.render(md)\n",
            'app/src/pages/Post.tsx': `export function Post({ query }: { query: string }) { return <div dangerouslySetInnerHTML={{ __html: ${badExpr} }} /> }\n`,
          },
          { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
        ),
      )
      expect(interpErrs.length, badExpr).toBeGreaterThan(0)
      expect(interpErrs[0]).toContain('rule: safe-html')
      expect(interpErrs[0]).not.toContain('—')
    }

    // 6. Build-time prerendered `post.html` in a static site with verified @molecule/app-markdown-marked pipeline passes,
    //    while a static site that merely declares @molecule/app-markdown-marked in package.json fails.
    expect(
      safeHtmlErrors(
        makeMarkdownWorkspace(
          {
            'app/src/content-loader.ts':
              "import { provider as markdown } from '@molecule/app-markdown-marked'\nexport const renderPost = (md: string) => markdown.render(md)\n",
            'app/src/content.ts':
              "import { renderPost } from './content-loader.js'\nexport const findPost = (slug: string) => ({ slug, html: renderPost('# Hi').html })\n",
            'app/src/pages/Post.tsx': [
              "import { findPost } from '../content.js'",
              'export function Post({ slug }: { slug: string }) {',
              '  const post = findPost(slug)',
              '  return <article dangerouslySetInnerHTML={{ __html: post.html }} />',
              '}',
            ].join('\n'),
          },
          { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
        ),
      ),
    ).toEqual([])

    const unusedDepErrs = safeHtmlErrors(
      makeMarkdownWorkspace(
        {
          'app/src/pages/Post.tsx':
            'export function Post({ post }: { post: { html: string } }) { return <article dangerouslySetInnerHTML={{ __html: post.html }} /> }\n',
        },
        { isStatic: true, deps: { '@molecule/app-markdown-marked': '1.2.0' } },
      ),
    )
    expect(unusedDepErrs.length).toBeGreaterThan(0)
    expect(unusedDepErrs[0]).toContain('rule: safe-html')
  })

  it('validates <TagInput> labeling via TypeScript JSX AST and rejects adversarial FormField, empty label, multi-child, wrapping <label>, unrelated htmlFor, and string-literal spoofs', () => {
    const checkTagInput = (tsx: string): boolean => {
      const root = makeWorkspace({
        'app/package.json': JSON.stringify({
          name: 'blog-app',
          dependencies: {
            '@molecule/app-ui': '1.0.0',
            '@molecule/app-ui-react': '1.0.0',
            '@molecule/app-tag-input-react': '1.0.0',
          },
        }),
        'app/src/pages/Studio.tsx': tsx,
      })
      return runStaticQualityChecks(root, join(root, 'app')).errors.some((e) =>
        e.includes('<TagInput> omits an accessible label'),
      )
    }

    // Valid: sole child of <FormField label={...}>, directly or through Fragment/div.
    expect(
      checkTagInput(`
        import { FormField } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio({ t }: { t: (k: string) => string }) {
          return (
            <section>
              <FormField label={t('tags')}>
                <TagInput value={[]} onChange={() => {}} />
              </FormField>
              <FormField label="More tags">
                <>
                  <TagInput value={[]} onChange={() => {}} />
                </>
              </FormField>
              <FormField label="Wrapped tags">
                <div>
                  <TagInput value={[]} onChange={() => {}} />
                </div>
              </FormField>
            </section>
          )
        }
      `),
    ).toBe(false)

    // Invalid: wrapping <label><TagInput /></label> associates with the first chip remove <button>.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return (
            <label>
              Extra tags
              <TagInput value={[]} onChange={() => {}} />
            </label>
          )
        }
      `),
    ).toBe(true)

    // Invalid: <FormField data-label="Tags"> (wrong attribute name).
    expect(
      checkTagInput(`
        import { FormField } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <FormField data-label="Tags"><TagInput value={[]} onChange={() => {}} /></FormField>
        }
      `),
    ).toBe(true)

    // Invalid: empty / falsy label props on <FormField>.
    for (const badLabel of [
      'label=""',
      'label={""}',
      'label={undefined}',
      'label={false}',
      'label={null}',
    ]) {
      expect(
        checkTagInput(`
          import { FormField } from '@molecule/app-ui-react'
          import { TagInput } from '@molecule/app-tag-input-react'
          export function Studio() {
            return <FormField ${badLabel}><TagInput value={[]} onChange={() => {}} /></FormField>
          }
        `),
        badLabel,
      ).toBe(true)
    }

    // Invalid: multiple children inside <FormField> break React single-child connectField.
    expect(
      checkTagInput(`
        import { FormField } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <FormField label="Tags"><span /><TagInput value={[]} onChange={() => {}} /></FormField>
        }
      `),
    ).toBe(true)

    // Invalid: unrelated htmlFor target.
    expect(
      checkTagInput(`
        import { Label } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><Label htmlFor="other-field">Other</Label><TagInput id="tags" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Invalid: fake <label> / <FormField> inside a string literal.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const fake = '<FormField label="Tags"><label htmlFor="tags">'
          return <section data-note={fake}><TagInput id="tags" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Invalid: sibling after closed FormField and unlabeled FormField.
    expect(
      checkTagInput(`
        import { FormField, Input } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return (
            <section>
              <FormField label="Title"><Input value="" onChange={() => {}} /></FormField>
              <TagInput value={[]} onChange={() => {}} />
            </section>
          )
        }
      `),
    ).toBe(true)

    expect(
      checkTagInput(`
        import { FormField } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <FormField><TagInput value={[]} onChange={() => {}} /></FormField>
        }
      `),
    ).toBe(true)

    // Invalid (M10 Round 2): empty <label htmlFor="t" /> / <Label htmlFor="t" /> / whitespace-only label.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t" /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { Label } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><Label htmlFor="t">   </Label><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Invalid (M10 Round 2): unrelated component-local `const id = useId()` with identical identifier name.
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        function OtherComponent() {
          const id = useId()
          return <label htmlFor={id}>Unrelated</label>
        }
        export function Studio() {
          const id = useId()
          return <section><OtherComponent /><TagInput id={id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Valid (M10 Round 2): same lexical binding inside same component (even inside .map callback).
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { Label } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio({ rows }: { rows: string[] }) {
          const id = useId()
          return (
            <section>
              <Label htmlFor={id}>Tags</Label>
              {rows.map((r) => <TagInput key={r} id={id} value={[]} onChange={() => {}} />)}
            </section>
          )
        }
      `),
    ).toBe(false)

    // Invalid (M10 Round 3/4): empty nested elements, JSX expression wrapping empty element, and
    // aria-hidden text inside <label> MUST FAIL.
    for (const badLabelBody of [
      '<span />',
      '<span></span>',
      '<span>   </span>',
      '{<span />}',
      '<span aria-hidden="true">Tags</span>',
      '<span aria-hidden={true}>Tags</span>',
      '<span aria-hidden>Tags</span>',
    ]) {
      expect(
        checkTagInput(`
          import { TagInput } from '@molecule/app-tag-input-react'
          export function Studio() {
            return <section><label htmlFor="t">${badLabelBody}</label><TagInput id="t" value={[]} onChange={() => {}} /></section>
          }
        `),
        badLabelBody,
      ).toBe(true)
    }

    // Valid (M10 Round 3): nested element providing visible text or explicit aria-label MUST PASS.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t"><span>Tags</span></label><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t"><span aria-label="Tags" /></label><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)

    // Invalid (M10 Round 3): shared module-level identifier or property access MUST NOT associate
    // unrelated components in the same file.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        const TAGS_ID = 'tags'
        function OtherComponent() {
          return <label htmlFor={TAGS_ID}>Unrelated</label>
        }
        export function Studio() {
          return <section><OtherComponent /><TagInput id={TAGS_ID} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        const IDS = { tags: 'tags' }
        function OtherComponent() {
          return <label htmlFor={IDS.tags}>Unrelated</label>
        }
        export function Studio() {
          return <section><OtherComponent /><TagInput id={IDS.tags} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Valid (M10 Round 3): module-level identifier used for BOTH label and TagInput inside the SAME component.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        const TAGS_ID = 'tags'
        export function Studio() {
          return <section><label htmlFor={TAGS_ID}>Tags</label><TagInput id={TAGS_ID} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)

    // Invalid (M10 Round 4): nested memo() / React.memo() / forwardRef() components MUST NOT
    // supply an unrelated label across component boundaries.
    expect(
      checkTagInput(`
        import { memo } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const Inner = memo(() => <label htmlFor="t">Tags</label>)
          return <section><Inner /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import React from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const Inner = React.memo(React.forwardRef((_props, _ref) => <label htmlFor="t">Tags</label>))
          return <section><Inner /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Invalid (M10 Round 4): `children={<span />}` and `children={<span aria-hidden="true">Tags</span>}`
    // on <label> MUST FAIL; valid text/element `children` prop MUST PASS.
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t" children={<span />} /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t" children={<span aria-hidden="true">Tags</span>} /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t" children={<span>Tags</span>} /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)

    // Invalid (M10 Round 5): TypeScript type assertions MUST NOT bypass nested memo() isolation
    // or empty `<span />` label detection.
    expect(
      checkTagInput(`
        import { memo, type FC } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const Inner = memo((() => <label htmlFor="t">Tags</label>) as FC)
          return <section><Inner /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import type { ReactNode } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t">{<span /> as ReactNode}</label><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import type { ReactNode } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t" children={<span /> as ReactNode} /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    // Invalid (M10 Round 6): `memo(renderLabel as FC)` with a lowercase named callback MUST isolate
    // its label so it cannot satisfy an unrelated `<TagInput>` in the enclosing component.
    expect(
      checkTagInput(`
        import { memo, type FC } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          function renderLabel() {
            return <label htmlFor="t">Tags</label>
          }
          const LabelComp = memo(renderLabel as FC)
          return <section><LabelComp /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { memo, type FC } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const renderLabel = () => <label htmlFor="t">Tags</label>
          const LabelComp = memo(renderLabel as FC)
          return <section><LabelComp /><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Dynamic template-literal and `+` concatenation `htmlFor`/`id` association parity with
    // `molecule-dev`: matching dynamic IDs pass; mismatched or differently scoped IDs fail.
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const id = useId()
          return <section><label htmlFor={\`tags-\${id}\`}>Tags</label><TagInput id={\`tags-\${id}\`} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const id = useId()
          return <section><label htmlFor={'tags-' + id}>Tags</label><TagInput id={'tags-' + id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const id = useId()
          return <section><label htmlFor={\`a-\${id}\`}>Tags</label><TagInput id={\`b-\${id}\`} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          const id = useId()
          return <section><label htmlFor={'a-' + id}>Tags</label><TagInput id={'b-' + id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Member-expression Label components (`<UI.Label htmlFor={id}>Tags</UI.Label>`) MUST match
    // `molecule-dev` parity (pass when non-empty & matching; fail when empty or mismatched).
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio({ UI }: { UI: { Label: React.FC<{ htmlFor?: string; children?: React.ReactNode }> } }) {
          const id = useId()
          return <section><UI.Label htmlFor={id}>Tags</UI.Label><TagInput id={id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)
    expect(
      checkTagInput(`
        import { useId } from 'react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio({ UI }: { UI: { Label: React.FC<{ htmlFor?: string; children?: React.ReactNode }> } }) {
          const id = useId()
          return <section><UI.Label htmlFor={id} /><TagInput id={id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)

    // Round-26 MEDIUM 4: Member-expression `<UI.TagInput id={id} />` parity with `molecule-dev`:
    // unlabeled `<UI.TagInput>` MUST FAIL, while `<UI.Label htmlFor={id}>` or `<UI.FormField label="Tags">` MUST PASS!
    expect(
      checkTagInput(`
        import { useId } from 'react'
        export function Studio({ UI }: { UI: { TagInput: React.FC<{ id?: string; value: string[]; onChange: () => void }> } }) {
          const id = useId()
          return <section><UI.TagInput id={id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { useId } from 'react'
        export function Studio({ UI }: { UI: { Label: React.FC<{ htmlFor?: string; children?: React.ReactNode }>; TagInput: React.FC<{ id?: string; value: string[]; onChange: () => void }> } }) {
          const id = useId()
          return <section><UI.Label htmlFor={id}>Tags</UI.Label><UI.TagInput id={id} value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(false)
    expect(
      checkTagInput(`
        export function Studio({ UI }: { UI: { FormField: React.FC<{ label?: string; children?: React.ReactNode }>; TagInput: React.FC<{ value: string[]; onChange: () => void }> } }) {
          return <section><UI.FormField label="Tags"><UI.TagInput value={[]} onChange={() => {}} /></UI.FormField></section>
        }
      `),
    ).toBe(false)

    // Cross-harness parity (Round-24):
    // 1. Statically empty/falsy label child `{false && "Tags"}` MUST FAIL as unlabeled!
    // 2. Conditional `<FormField label="Tags">{ready && <TagInput />}</FormField>` MUST PASS!
    expect(
      checkTagInput(`
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio() {
          return <section><label htmlFor="t">{false && 'Tags'}</label><TagInput id="t" value={[]} onChange={() => {}} /></section>
        }
      `),
    ).toBe(true)
    expect(
      checkTagInput(`
        import { FormField } from '@molecule/app-ui-react'
        import { TagInput } from '@molecule/app-tag-input-react'
        export function Studio({ ready }: { ready: boolean }) {
          return <section><FormField label="Tags">{ready && <TagInput value={[]} onChange={() => {}} />}</FormField></section>
        }
      `),
    ).toBe(false)
  })

  it('checks length-gated <Pagination> via TypeScript JSX AST across operator precedence, fragments, apostrophes, and nullish coalescing', () => {
    const runPaginationErrors = (body: string): string[] => {
      const root = makeWorkspace({
        'app/package.json': JSON.stringify({
          name: 'blog-app',
          dependencies: {
            '@molecule/app-ui': '1.0.0',
            '@molecule/app-ui-react': '1.0.0',
            '@molecule/app-routing-react-router': '1.0.0',
          },
        }),
        'app/src/pages/Home.tsx': `
          import { Pagination } from '@molecule/app-ui-react'
          import { useListRoute } from '@molecule/app-routing-react-router'
          function A() { return <div /> }
          export function Home({ xs, ready, a, b, totalPages }: { xs: Array<{ id: string }>; ready: boolean; a?: string; b: string; totalPages: number }) {
            const { page, setPage } = useListRoute({ filters: {} })
            const meta = new Map<string, number>()
            const fakeParams = new Map<string, number>()
            return (
              <section>
                ${body}
              </section>
            )
          }
        `,
      })
      return runStaticQualityChecks(root, join(root, 'app')).errors
    }
    const checkPaginationGated = (body: string): boolean =>
      runPaginationErrors(body).some((e) =>
        e.includes('Pagination / Previous-page controls are gated inside'),
      )

    // Sibling after closed && or ternary MUST PASS.
    expect(
      checkPaginationGated(`
        {xs.length > 0 && (
          <div>{xs.map((s) => <article key={s.id}>{s.id}</article>)}</div>
        )}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)
    expect(
      checkPaginationGated(`
        {xs.length > 0 ? (<div>{xs.length}</div>) : (<p>Empty</p>)}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)

    // Astra M11 reproducer #1 (chained &&): MUST FAIL.
    expect(
      checkPaginationGated(
        '{xs.length > 0 && (ready) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      ),
    ).toBe(true)

    // Astra M11 reproducer #2 (fragment inside ternary whenTrue): MUST FAIL.
    expect(
      checkPaginationGated(
        '{xs.length > 0 ? <>Results: <Pagination page={page} totalPages={totalPages} onChange={setPage} /></> : null}',
      ),
    ).toBe(true)

    // Astra M11 reproducer #3 (apostrophe in JSX text before sibling Pagination): MUST PASS.
    expect(
      checkPaginationGated(`
        {xs.length > 0 && <p>You're done</p>}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)

    // Astra M11 reproducer #4 (nullish coalescing in ternary whenTrue, Pagination in whenFalse): MUST PASS.
    expect(
      checkPaginationGated(
        '{xs.length > 0 ? a ?? b : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      ),
    ).toBe(false)

    // Astra M11 reproducer #5 (|| lower precedence than &&, Pagination on RHS of ||): MUST PASS.
    expect(
      checkPaginationGated(
        '{xs.length > 0 && <A /> || <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      ),
    ).toBe(false)

    // Direct gated Pagination inside &&: MUST FAIL.
    expect(
      checkPaginationGated(`
        {xs.length > 0 && (
          <div>
            {xs.map((s) => <article key={s.id}>{s.id}</article>)}
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        )}
      `),
    ).toBe(true)

    // Round-2 M11: inverted empty checks, truthy length, and bracketed length access MUST FAIL.
    for (const expr of [
      '{!(xs.length === 0) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length !== 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length >= 1 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : null}',
      '{xs.length === 0 ? <p>Empty</p> : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{!xs.length ? <p>Empty</p> : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      "{xs['length'] > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}",
    ]) {
      expect(checkPaginationGated(expr), expr).toBe(true)
    }

    // Round-2 M11: unrelated non-interactive gated page caption MUST PASS (no false alarm).
    expect(
      checkPaginationGated(`
        {xs.length > 0 && (
          <div>
            {list.page > 1 && <span>Page {list.page}</span>}
            {xs.map((s) => <article key={s.id}>{s.id}</article>)}
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)

    // Round-3/4 M11: compound empty-list conditions (Kleene 3-valued logic on empty Page 2+).
    for (const badCompound of [
      '{!ready && xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{ready || xs.length === 0 ? <p>Empty</p> : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{!(ready || xs.length === 0) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length === 0 && page > 1 ? <p>Empty</p> : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{!(xs.length === 0 && page > 1) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{(xs.length > 0 || page === 1) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
    ]) {
      expect(checkPaginationGated(badCompound), badCompound).toBe(true)
    }

    for (const safeCompound of [
      '{(xs.length > 0 || page > 1) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length === 0 && page === 1 ? <p>Empty</p> : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{!(xs.length === 0 && page === 1) && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
    ]) {
      expect(checkPaginationGated(safeCompound), safeCompound).toBe(false)
    }

    // Round-3/4 M11: unparenthesized length-gated Previous buttons and wrapped text MUST FAIL.
    for (const badPrev of [
      '{xs.length > 0 && list.page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length > 0 && page > 1 && <button onClick={() => setPage(page - 1)}>Prev</button>}',
      '{xs.length > 0 && <button onClick={() => setPage(page - 1)}><span>Previous</span></button>}',
      '{xs.length > 0 && <button><span>Previous</span></button>}',
    ]) {
      expect(checkPaginationGated(badPrev), badPrev).toBe(true)
    }

    // Round-4 M11 counterexamples: unrelated non-interactive caption, carousel Previous button,
    // and unrelated Download button following `page > 1` MUST PASS.
    expect(
      checkPaginationGated(`
        {xs.length > 0 && list.page > 1 && <span>Page {list.page}</span>}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)
    expect(
      checkPaginationGated(`
        {slides.length > 0 && <button onClick={prevSlide}>Previous</button>}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toBe(false)
    expect(
      runPaginationErrors(`
        {xs.length > 0 && page > 1 && <button onClick={downloadCsv}>Download</button>}
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      `),
    ).toEqual([])
    // Round-6/7/8 M11: reading or transforming `page` inside an unrelated action callback
    // (`downloadCsv(page)`, `downloadCsv(page - 1)`, `downloadCsv(page + 1)`), even with labels
    // containing "previous" / "next" such as `Download previous CSV` or `Download next CSV`, is
    // NOT a pagination navigation control and MUST produce zero pagination diagnostics.
    for (const [label, cb] of [
      ['Download', '() => downloadCsv(page)'],
      ['Download', '() => downloadCsv(page - 1)'],
      ['Download', '() => downloadCsv(page + 1)'],
      ['Download previous CSV', '() => downloadCsv(page - 1)'],
      ['Download next CSV', '() => downloadCsv(page + 1)'],
      ['Download previous CSV', '() => downloadCsv(page)'],
      ['Download next CSV', '() => downloadCsv(page)'],
    ] as const) {
      expect(
        runPaginationErrors(`
          {xs.length > 0 && page > 1 && <button onClick={${cb}}>${label}</button>}
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        `),
        `${label} (${cb})`,
      ).toEqual([])
    }
    // Counterexample: actual pagination setter `() => setPage(page - 1)` MUST still be flagged.
    expect(
      checkPaginationGated(
        '{xs.length > 0 && page > 1 && <button onClick={() => setPage(page - 1)}>Go</button>}',
      ),
    ).toBe(true)
    // Round-6 M11: case-insensitive `currentpage > 1` MUST still be detected.
    expect(
      checkPaginationGated(
        '{xs.length > 0 && currentpage > 1 && <button onClick={() => setPage(currentpage - 1)}>Previous</button>}',
      ),
    ).toBe(true)
    expect(
      runPaginationErrors(
        '{currentpage > 1 && <Pagination page={currentpage} totalPages={totalPages} onChange={setPage} />}',
      ).some((e) => e.includes('<Pagination> is gated on page > 1')),
    ).toBe(true)
    // Round-27 MEDIUM 7: Member-expression `<UI.Pagination ... />` MUST be detected on both
    // `page > 1` gating and `xs.length > 0` gating!
    expect(
      runPaginationErrors(
        '{page > 1 && <UI.Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      ).some((e) => e.includes('<Pagination> is gated on page > 1')),
    ).toBe(true)
    expect(
      checkPaginationGated(
        '{xs.length > 0 && <UI.Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      ),
    ).toBe(true)

    // Round-20 MEDIUM 7: Ternary whose alternate branch renders an enabled interactive pagination
    // recovery control on empty Page 2+ (`page > 1 && <button onClick={...}>Previous</button>`)
    // MUST NOT false-positive, while disabled / page===1 / totalPages>1 / Next-only fallbacks MUST FAIL!
    for (const safeFallback of [
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => void setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev - 1)}>Previous</button>}',
      '{!xs.length ? (page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>) : <Pagination page={page} totalPages={totalPages} onChange={setPage} />}',
      '{xs.length > 0 ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : <div><p>Empty</p>{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}</div>}',
    ]) {
      expect(checkPaginationGated(safeFallback), safeFallback).toBe(false)
    }
    for (const unsafeFallback of [
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button disabled onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button disabled={xs.length === 0} onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page === 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : totalPages > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page + 1)}>Next</button>}',
      // Round-21/22 MEDIUM 7/3: Inert/hidden/forward-incrementing Previous buttons MUST NOT count as recovery controls!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={undefined}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={null}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => {}}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => void 0}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button hidden onClick={goBack}>Previous</button>}',
      "{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button style={{ display: 'none' }} onClick={goBack}>Previous</button>}",
      "{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button style={{ visibility: 'hidden' }} onClick={goBack}>Previous</button>}",
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button aria-hidden="true" onClick={goBack}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <div hidden><button onClick={goBack}>Previous</button></div>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page + 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((p) => p + 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev + 1)}>Previous</button>}',
      // Round-23 MEDIUM 9B: Postfix `prev--` / `page--` returns the UNCHANGED page value -> MUST FAIL!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev--)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => { return prev-- })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page--)}>Previous</button>}',
      // Round-24 MEDIUM 3: `setPage(page)` (current page unchanged) and `setPage(prev => Math.max(1, prev--))`
      // (postfix `prev--` evaluates to unchanged `prev`) MUST FAIL!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(list.page)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => Math.max(1, prev--))}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(Math.max(1, page--))}>Previous</button>}',
      // Round-25 MEDIUM 4: `Math.max(1, prev)` (no decrement) and static `<a href="?page=2">`
      // / `<a href="/posts?page=2">` / `setPage(2)` MUST FAIL on empty Page 2!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => Math.max(1, prev))}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(Math.max(1, page))}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(2)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=2">Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="/posts?page=2">Previous</a>}',
      // Cross-harness parity: commutative `1 + page` forward-only and `+ 0` / `- 0` no-ops MUST FAIL!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(1 + page)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev + 0)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => prev - 0)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => 0 + prev)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((page) => page - 0)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page - 0)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page + 0)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(0 + page)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(Math.max(1, page - 0))}>Previous</button>}',
      // Round-26/27 MEDIUM 3 & 4: Static `<a href="?page=2">` with non-setter `track()` /
      // `track(page - 1)` MUST FAIL!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=2" onClick={() => track()}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=2" onClick={() => track(page - 1)}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => track()}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1">Export CSV</a>}',
      // Round-30 MEDIUM 2: Object keys or argument payloads named `previousPage`/`prevPage`/`setPage`
      // inside non-navigation analytics callbacks (`track({ previousPage: page })`) MUST NOT count as recovery!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => track({ previousPage: page })}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => track({ previousPage: page })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => sendMetrics({ previousPage: page })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => log({ prevPage: page - 1 })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=2" onClick={() => track({ setPage: page - 1 })}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => dataLayer.push({ prevPage: page })}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => dataLayer.push({ prevPage: page })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => Object.assign(meta, { previousPage: page })}>Previous</button>}',
      // Round-31 MEDIUM 2: Mutating a Map (`meta.set('page', page - 1)`) or an uncommitted local
      // `new URLSearchParams()` MUST NOT count as pagination recovery, nor `list.href({ page: 2 })`!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => meta.set("page", page - 1)}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => fakeParams.set("page", page - 1)}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => meta.set("page", page - 1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => { const p = new URLSearchParams(); p.set("page", String(page - 1)) }}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => { const searchParams = new URLSearchParams(); searchParams.set("page", String(page - 1)) }}>Export CSV</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href={list.href({ page: 2 })}>Previous</a>}',
      // Round-27 MEDIUM 5 + parity: disabled `<fieldset>` disables buttons AND `<Pagination>`,
      // parenthesized `page - (0)` is a no-op, and `xs?.length ?? <a ...>` NEVER renders RHS on `0`!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><button onClick={() => setPage(page - 1)}>Previous</button></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><Pagination page={page} totalPages={totalPages} onChange={setPage} /></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><UI.Pagination page={page} totalPages={totalPages} onChange={setPage} /></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><legend>Nav</legend><legend><button onClick={() => setPage(page - 1)}>Previous</button></legend></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(page - (0))}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : (xs?.length ?? <a href="?page=1">Previous</a>)}',
      '{(xs.length === 0 || <Pagination page={page} totalPages={totalPages} onChange={setPage} />) || <a href="?page=1">Previous</a>}',
    ]) {
      expect(checkPaginationGated(unsafeFallback), unsafeFallback).toBe(true)
    }

    // Round-23/24/25/26/27: Valid recovery controls (including `<fieldset disabled>` around `<a>`,
    // first `<legend>`, and `(xs.length > 0 && <Pagination ... />) || <a href="?page=1">Previous</a>`)
    // ALL PASS!
    for (const safeSiblingOrPrefix of [
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => --prev)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => { prev--; return prev })}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage((prev) => Math.max(1, prev - 1))}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => setPage(1)}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=1">Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="/">Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href={`?page=${page - 1}`}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href="?page=2" onClick={(e) => { e.preventDefault(); setPage(page - 1) }}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download={false} href="?page=1">Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={() => setPage(page - 1)}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={prevPage}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => prevPage()}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a download href="/reports/export.csv?page=1" onClick={prevPage}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => navigate("/posts")}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => router.back()}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => router.push("/posts?page=1")}>Previous</button>}',
      // Round-31 MEDIUM 2: Molecule `list.href({ page: 1 })` / `list.href({ page: page - 1 })`
      // and committed `URLSearchParams` + `setSearchParams(next)` MUST PASS as valid recovery!
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href={list.href({ page: 1 })}>Go to page 1</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <a href={list.href({ page: page - 1 })}>Previous</a>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <Link to={list.href({ offset: 0 })}>First page</Link>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <button onClick={() => { const next = new URLSearchParams(searchParams); next.set("page", String(page - 1)); setSearchParams(next) }}>Previous</button>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><legend><button onClick={() => setPage(page - 1)}>Previous</button></legend></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : page > 1 && <fieldset disabled><a href="?page=1">Previous</a></fieldset>}',
      '{xs.length ? <Pagination page={page} totalPages={totalPages} onChange={setPage} /> : (xs?.length || <a href="?page=1">Previous</a>)}',
      '{(xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />) || <a href="?page=1">Previous</a>}',
      `
        {xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
        {xs.length === 0 && page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}
      `,
      `
        {xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
        {!xs.length && page > 1 && <button onClick={() => setPage((prev) => prev - 1)}>Previous</button>}
      `,
    ]) {
      expect(checkPaginationGated(safeSiblingOrPrefix), safeSiblingOrPrefix).toBe(false)
    }
    for (const unsafeSibling of [
      `
        {xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
        {xs.length === 0 && page > 1 && <button disabled onClick={() => setPage(page - 1)}>Previous</button>}
      `,
      `
        {xs.length > 0 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
        {xs.length === 0 && page > 1 && <button onClick={() => setPage((prev) => prev--)}>Previous</button>}
      `,
      `
        {xs.length > 0 && (
          <div>
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}
          </div>
        )}
      `,
    ]) {
      expect(checkPaginationGated(unsafeSibling), unsafeSibling).toBe(true)
    }
  })

  it('delivers the complete URL-backed useListRoute + Pagination composition in the first pagination diagnostic and compiles cleanly (P0.2)', () => {
    // 1. Hand-rolled Previous/Next + local useState(1) gets complete URL-backed fix in ONE pass.
    const badRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/EquipmentList.tsx': [
        "import { useState } from 'react'",
        "import { Button } from '@molecule/app-ui-react'",
        'export function EquipmentList({ total }: { total: number }) {',
        '  const [page, setPage] = useState(1)',
        '  return (',
        '    <div>',
        '      <Button onClick={() => setPage(page - 1)}>Prev</Button>',
        '      <span>{page} / {total}</span>',
        '      <Button onClick={() => setPage(page + 1)}>Next</Button>',
        '    </div>',
        '  )',
        '}',
      ].join('\n'),
    })
    const firstPass = runStaticQualityChecks(badRoot, join(badRoot, 'app'))
    const handRolledDiag = firstPass.errors.find((m) =>
      m.includes('hand-rolls Previous/Next pagination controls'),
    )
    expect(handRolledDiag).toBeDefined()
    expect(handRolledDiag).toContain("useListRoute({ pageSize: 20, pageParam: 'page' })")
    expect(handRolledDiag).toContain('@molecule/app-routing-react-router')
    expect(handRolledDiag).toContain(
      '<Pagination page={list.page} totalPages={Math.ceil(total / list.pageSize)} onChange={list.setPage} />',
    )
    expect(handRolledDiag).not.toContain('\u2014')

    // 2. Applying the exact recommended composition passes BOTH pagination rules immediately.
    const fixedRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
          '@molecule/app-react': '1.0.0',
        },
      }),
      'app/src/pages/EquipmentList.tsx': [
        "import { useListRoute } from '@molecule/app-routing-react-router'",
        "import { Pagination } from '@molecule/app-ui-react'",
        'export function EquipmentList({ total }: { total: number }) {',
        "  const list = useListRoute({ pageSize: 20, pageParam: 'page' })",
        '  return (',
        '    <Pagination',
        '      page={list.page}',
        '      totalPages={Math.ceil(total / list.pageSize)}',
        '      onChange={list.setPage}',
        '    />',
        '  )',
        '}',
      ].join('\n'),
    })
    const secondPass = runStaticQualityChecks(fixedRoot, join(fixedRoot, 'app'))
    expect(
      secondPass.errors.filter((m) => /Pagination|useState\(1\)|useListRoute/.test(m)),
    ).toEqual([])

    // 3. When @molecule/app-ui-react is absent, hand-rolled pagination + useState(1) still flags URL state on pass 1.
    const routerOnlyRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-routing-react-router': '1.0.0',
        },
      }),
      'app/src/pages/EquipmentList.tsx': [
        "import { useState } from 'react'",
        'export function EquipmentList() {',
        '  const [page, setPage] = useState(1)',
        '  return <div><button onClick={() => setPage(page - 1)}>Prev</button><button onClick={() => setPage(page + 1)}>Next</button></div>',
        '}',
      ].join('\n'),
    })
    const routerOnlyPass = runStaticQualityChecks(routerOnlyRoot, join(routerOnlyRoot, 'app'))
    const urlStateDiag = routerOnlyPass.errors.find((m) =>
      m.includes('stores page number in local useState(1)'),
    )
    expect(urlStateDiag).toBeDefined()
    expect(urlStateDiag).toContain("useListRoute({ pageSize: 20, pageParam: 'page' })")
    expect(urlStateDiag).not.toContain('\u2014')

    // 4. AGENTS.md.tpl has zero em-dashes, no invalid <Form initial={record} />, and accurate conditional principal contract.
    const agentsTpl = readFileSync(
      new URL('../../../templates/shared/AGENTS.md.tpl', import.meta.url),
      'utf8',
    )
    expect(agentsTpl).not.toContain('\u2014')
    expect(agentsTpl).not.toContain('<Form key={record.id} initial={record}')
    expect(agentsTpl).not.toContain('initial={record}')
    expect(agentsTpl).toContain('<RecordEditor key={record.id} record={record} />')
    expect(agentsTpl).toContain('<Form noValidate onFormSubmit={...}>')
    expect(agentsTpl).not.toContain('`principal` is ALWAYS required')
    expect(agentsTpl).toMatch(/`principal`[^\n]*`keepPreviousData`/)
    expect(agentsTpl).toContain("'anonymous'")

    // 5. Compile the exact recommended useListRoute + Pagination composition against installed packages.
    const recipeFile = join(import.meta.dirname, '__pagination-recipe__.tsx')
    const recipeSource = [
      "import { useListRoute } from '@molecule/app-routing-react-router'",
      "import { Pagination } from '@molecule/app-ui-react'",
      'export function EquipmentList({ total }: { total: number }) {',
      "  const list = useListRoute({ pageSize: 20, pageParam: 'page' })",
      '  return (',
      '    <Pagination',
      '      page={list.page}',
      '      totalPages={Math.ceil(total / list.pageSize)}',
      '      onChange={list.setPage}',
      '    />',
      '  )',
      '}',
      '',
    ].join('\n')
    const compilerOpts: ts.CompilerOptions = {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      types: [],
    }
    const host = ts.createCompilerHost(compilerOpts)
    const origGetSourceFile = host.getSourceFile.bind(host)
    host.getSourceFile = (fileName, languageVersion, onError, shouldCreateNew) =>
      fileName === recipeFile
        ? ts.createSourceFile(fileName, recipeSource, languageVersion, true, ts.ScriptKind.TSX)
        : origGetSourceFile(fileName, languageVersion, onError, shouldCreateNew)
    const recipeErrors = ts
      .getPreEmitDiagnostics(ts.createProgram([recipeFile], compilerOpts, host))
      .filter((d) => d.file?.fileName === recipeFile)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    expect(recipeErrors).toEqual([])
  })

  it('attributes local pagination, hand-rolled pagination, search state, and missing Pagination diagnostics to the actual source line rather than line 1, while allowing local pagination in non-route components', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        dependencies: {
          '@molecule/app-ui': '1.26.0',
          '@molecule/app-ui-react': '4.20.0',
          '@molecule/app-routing-react-router': '1.11.0',
        },
      }),
      // Local useState(1) sits on line 7 (NOT line 1).
      'app/src/pages/Equipment.tsx': [
        "import { useState } from 'react'",
        "import { Pagination } from '@molecule/app-ui-react'",
        '',
        'export function EquipmentPage({ total }: { total: number }) {',
        '  const pageSize = 20',
        '  const totalPages = Math.max(1, Math.ceil(total / pageSize))',
        '  const [page, setPage] = useState(1)',
        '  return <Pagination page={page} totalPages={totalPages} onChange={setPage} />',
        '}',
      ].join('\n'),
      // Hand-rolled pagination with useState(1) sits on line 6 (NOT line 1).
      'app/src/pages/Bookings.tsx': [
        "import { useState } from 'react'",
        '',
        'export function BookingsPage() {',
        '  const heading = "Bookings"',
        '  const subtitle = "Upcoming"',
        '  const [currentPage, setCurrentPage] = useState(1)',
        '  return <div><h1>{heading}</h1><p>{subtitle}</p><button onClick={() => setCurrentPage(currentPage - 1)}>Prev</button><button onClick={() => setCurrentPage(currentPage + 1)}>Next</button></div>',
        '}',
      ].join('\n'),
      // Search page with local useState sits on line 5 (NOT line 1).
      'app/src/pages/Catalog.tsx': [
        "import { useState } from 'react'",
        "import { useQuery } from '@molecule/app-query-react'",
        '',
        'export function CatalogPage() {',
        "  const [query, setQuery] = useState('')",
        "  const res = useQuery({ key: ['catalog', query], principal: 'public', fetch: async () => [] })",
        '  return <form role="search"><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /><span>{res.status}</span></form>',
        '}',
      ].join('\n'),
      // useListRoute without Pagination sits on line 5 (NOT line 1).
      'app/src/pages/Rooms.tsx': [
        "import { useListRoute } from '@molecule/app-routing-react-router'",
        '',
        'export function RoomsPage() {',
        '  const title = "Rooms"',
        '  const list = useListRoute({ filters: { q: {} } })',
        '  return <section><h1>{title}</h1><span>{list.page}</span></section>',
        '}',
      ].join('\n'),
      // Counterexample: embedded non-route component with local useState(1) stays valid.
      'app/src/components/EmbeddedPager.tsx': [
        "import { useState } from 'react'",
        "import { Pagination } from '@molecule/app-ui-react'",
        '',
        'export function EmbeddedPager({ totalPages }: { totalPages: number }) {',
        '  const [page, setPage] = useState(1)',
        '  return <Pagination page={page} totalPages={totalPages} onChange={setPage} />',
        '}',
      ].join('\n'),
    })

    const res = runStaticQualityChecks(root, join(root, 'app'))

    const equipmentDiag = res.errors.find((m) => m.includes('Equipment.tsx'))
    expect(equipmentDiag).toBeDefined()
    expect(equipmentDiag).toContain('Equipment.tsx:7:')
    expect(equipmentDiag).not.toContain('Equipment.tsx:1:')
    expect(equipmentDiag).not.toContain('\u2014')

    const bookingsDiag = res.errors.find(
      (m) => m.includes('Bookings.tsx') && m.includes('hand-rolls Previous/Next'),
    )
    expect(bookingsDiag).toBeDefined()
    expect(bookingsDiag).toContain('Bookings.tsx:6:')
    expect(bookingsDiag).not.toContain('Bookings.tsx:1:')

    const catalogDiag = res.errors.find(
      (m) => m.includes('Catalog.tsx') && m.includes('local useState instead of URL search params'),
    )
    expect(catalogDiag).toBeDefined()
    expect(catalogDiag).toContain('Catalog.tsx:5:')
    expect(catalogDiag).not.toContain('Catalog.tsx:1:')
    expect(catalogDiag).not.toContain('\u2014')

    const roomsDiag = res.errors.find(
      (m) => m.includes('Rooms.tsx') && m.includes('without rendering Pagination'),
    )
    expect(roomsDiag).toBeDefined()
    expect(roomsDiag).toContain('Rooms.tsx:5:')
    expect(roomsDiag).not.toContain('Rooms.tsx:1:')

    // Non-route embedded component must NOT be flagged.
    expect(res.errors.filter((m) => m.includes('EmbeddedPager.tsx'))).toEqual([])
  })

  it('does not flag URLSearchParams/Map/Set/cache .delete() as HTTP DELETE while catching untested real HTTP DELETE', () => {
    const cleanRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'filters-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/pages/Catalog.tsx': [
        'export const Catalog = () => {',
        '  const params = new URLSearchParams(window.location.search)',
        "  const searchParams = new URLSearchParams('')",
        '  const headers = new Headers()',
        '  const cache = new Map<string, string>()',
        '  const draft = new Set<string>()',
        "  params.delete('tag')",
        "  searchParams.delete('/articles')",
        "  headers.delete('/x-custom')",
        "  cache.delete('/articles')",
        "  draft.delete('/id')",
        "  new URLSearchParams().delete('q')",
        '  return <main />',
        '}',
      ].join('\n'),
      'app/src/pages/Catalog.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Catalog } from './Catalog'",
        "it('renders catalog', () => { createRoot(document.body).render(<Catalog />); document.body.click() })",
      ].join('\n'),
    })
    const cleanRes = runStaticQualityChecks(cleanRoot, join(cleanRoot, 'app'))
    expect(
      cleanRes.errors.some((m) => m.includes('HTTP DELETE actions that are never exercised')),
    ).toBe(false)
    for (const err of cleanRes.errors) expect(err).not.toContain('\u2014')

    // Negative control: real client.delete('/api/...') without UI/E2E coverage IS caught.
    const realDelRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'del-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/pages/Catalog.tsx': [
        'export const Catalog = () => {',
        '  const remove = async (id: string) => {',
        '    try { await http.delete(`/api/items/${id}`) } catch { /* noop */ }',
        '  }',
        '  return <ConfirmButton onConfirm={() => void remove("1")} />',
        '}',
      ].join('\n'),
      'app/src/pages/Catalog.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Catalog } from './Catalog'",
        "it('renders catalog', () => { createRoot(document.body).render(<Catalog />); document.body.click() })",
      ].join('\n'),
    })
    const realDelRes = runStaticQualityChecks(realDelRoot, join(realDelRoot, 'app'))
    expect(
      realDelRes.errors.some((m) => m.includes('HTTP DELETE actions that are never exercised')),
    ).toBe(true)
    for (const err of realDelRes.errors) expect(err).not.toContain('\u2014')
  })

  it('unifies Playwright E2E specs with Vitest unit tests for UI DELETE, AuthGuard, 500/Retry, and page coverage checks', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'unified-e2e-app',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/components/AuthGuard.tsx': 'export const AuthGuard = () => null\n',
      'app/src/pages/Home.tsx': [
        "import { useQuery } from '@molecule/app-query-react'",
        "export const Home = () => { const q = useQuery({ key: ['home'], principal: 'public', fetch: async () => [] }); return <main>{q.status}</main> }",
      ].join('\n'),
      'app/src/pages/Studio.tsx': 'export const Studio = () => <main />\n',
      'app/src/pages/Editor.tsx': [
        'export const Editor = ({ http }: { http: { delete: (u: string) => Promise<void> } }) => {',
        '  const onRemove = async () => { try { await http.delete("/api/articles/1") } catch {} }',
        '  return <ConfirmButton onConfirm={() => void onRemove()} />',
        '}',
      ].join('\n'),
      // Minimal Vitest unit test mounts only Studio (no <App />, no 500 stub, no delete flow).
      'app/src/__tests__/smoke.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Studio } from '../pages/Studio'",
        'globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 200 })',
        "it('mounts studio', () => { createRoot(document.body).render(<Studio />); document.body.click() })",
      ].join('\n'),
      // Real Playwright E2E spec covers Home, /studio, /editor, AuthGuard /login redirect, 500 Retry, and Delete confirmation!
      'e2e/app.spec.ts': [
        "import { test, expect } from '@playwright/test'",
        "test('exercises routing, auth guard, 500 retry, and delete confirm', async ({ page }) => {",
        "  await page.goto('/')",
        "  await page.goto('/editor')",
        '  await expect(page).toHaveURL(/\\/login/)',
        "  await page.route('**/api/articles', (route) => route.fulfill({ status: 500 }))",
        "  await page.goto('/studio')",
        "  await page.getByRole('button', { name: 'Delete' }).click()",
        "  await page.getByRole('button', { name: 'Confirm' }).click()",
        "  await page.goto('/editor')",
        "  await expect(page.getByRole('heading', { name: 'Editor' })).toBeVisible()",
        '})',
      ].join('\n'),
    })

    const res = runStaticQualityChecks(root, join(root, 'app'))
    expect(res.errors.some((m) => m.includes('cover only'))).toBe(false)
    expect(res.errors.some((m) => m.includes('Home.tsx is a primary data-fetching page'))).toBe(
      false,
    )
    expect(res.errors.some((m) => m.includes('never simulate an API 500/network failure'))).toBe(
      false,
    )
    expect(res.errors.some((m) => m.includes('mount isolated pages without <App />'))).toBe(false)
    expect(res.errors.some((m) => m.includes('HTTP DELETE actions that are never exercised'))).toBe(
      false,
    )

    // Also verify package-local `app/e2e/*.spec.ts` is discovered alongside root `e2e/`.
    const appLocalE2eRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'app-local-e2e',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
        },
      }),
      'app/src/components/AuthGuard.tsx': 'export const AuthGuard = () => null\n',
      'app/src/pages/Studio.tsx': 'export const Studio = () => <main />\n',
      'app/src/pages/Editor.tsx':
        'export const Editor = () => { const rm = () => http.delete("/api/items/1"); return <ConfirmButton onConfirm={rm} /> }\n',
      'app/src/__tests__/smoke.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it } from 'vitest'",
        "import { Studio } from '../pages/Studio'",
        "it('mounts studio', () => { createRoot(document.body).render(<Studio />); document.body.click() })",
      ].join('\n'),
      'app/e2e/flow.spec.ts': [
        "import { test, expect } from '@playwright/test'",
        "test('covers routes, auth guard, and delete flow', async ({ page }) => {",
        "  await page.goto('/editor')",
        '  await expect(page).toHaveURL(/\\/login/)',
        "  await page.goto('/studio')",
        "  await page.getByRole('button', { name: 'Delete' }).click()",
        "  await page.getByRole('button', { name: 'Confirm' }).click()",
        "  await page.goto('/editor')",
        "  await expect(page.getByRole('heading', { name: 'Editor' })).toBeVisible()",
        '})',
      ].join('\n'),
    })
    const appLocalRes = runStaticQualityChecks(appLocalE2eRoot, join(appLocalE2eRoot, 'app'))
    expect(appLocalRes.errors.some((m) => m.includes('cover only'))).toBe(false)
    expect(appLocalRes.errors.some((m) => m.includes('mount isolated pages without <App />'))).toBe(
      false,
    )
    expect(
      appLocalRes.errors.some((m) => m.includes('HTTP DELETE actions that are never exercised')),
    ).toBe(false)
  })

  it('allows 2 thorough multi-step API HTTP tests without arbitrary < 4 it() count rejection while keeping behavioral and 0-case checks', () => {
    const root = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'compact-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/auth.ts': "export const logoutRoute = '/api/users/logout'\n",
      'api/src/handlers/items.ts': [
        'export const mount = (r: { post: Function; put: Function; delete: Function }) => {',
        "  r.post('/items', () => {})",
        "  r.put('/items/:id', () => {})",
        "  r.delete('/items/:id', () => {})",
        '}',
      ].join('\n'),
      'api/src/test-utils/testServer.ts': [
        "import { closeDefaultPool } from '@molecule/api-database-sqlite'",
        "import { create } from '../server.js'",
        'export async function startTestApi() {',
        '  await create(0)',
        '  return { restart: async () => { await closeDefaultPool() }, assertLogoutRevokes: async (_t: string) => {} }',
        '}',
      ].join('\n'),
      'api/src/__tests__/items.test.ts': [
        "import { it, expect } from 'vitest'",
        "import { startTestApi } from '../test-utils/testServer.js'",
        "it('covers auth, validation, logout revocation, and CRUD', async () => {",
        '  const api = await startTestApi()',
        "  const bad = await fetch('/api/users/log-in', { method: 'POST' })",
        '  expect(bad.status).toBe(400)',
        "  const unauth = await fetch('/api/items')",
        '  expect(unauth.status).toBe(401)',
        "  await api.assertLogoutRevokes('tok')",
        "  await fetch('/api/items/1', { method: 'PUT' })",
        "  await fetch('/api/items/1', { method: 'DELETE' })",
        '})',
        "it('covers cross-user 403 and restart persistence', async () => {",
        '  const api = await startTestApi()',
        "  const forbidden = await fetch('/api/items/1', { method: 'DELETE' })",
        '  expect(forbidden.status).toBe(403)',
        '  await api.restart()',
        '})',
      ].join('\n'),
    })

    const res = runStaticQualityChecks(root, join(root, 'api'))
    expect(res.errors.some((m) => m.includes('API HTTP test suite has only'))).toBe(false)
    expect(res.errors.some((m) => m.includes('declares zero it()/test() cases'))).toBe(false)
    expect(res.errors.some((m) => m.includes('never assert 403'))).toBe(false)
    expect(res.errors.some((m) => m.includes('never exercise logout'))).toBe(false)

    // Negative control: test file with 0 it()/test() cases IS rejected.
    const emptyTestRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'empty-api',
        scripts: { test: 'vitest run' },
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
        },
      }),
      'api/src/handlers/items.ts': 'export const mount = () => {}\n',
      'api/src/__tests__/items.test.ts':
        "import { create } from '../server.js'\nexport async function unusedHelper() { await create(0); await fetch('/api/users/log-in') }\n",
    })
    const emptyRes = runStaticQualityChecks(emptyTestRoot, join(emptyTestRoot, 'api'))
    expect(emptyRes.errors.some((m) => m.includes('declares zero it()/test() cases'))).toBe(true)
    for (const err of emptyRes.errors) expect(err).not.toContain('\u2014')
  })

  it('counts it.each/test.each suites, requires real query-client isolation, and recognizes renderRoute for routed <App /> coverage', () => {
    const basePkg = JSON.stringify({
      name: 'blog-app',
      dependencies: {
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-ui-react': '1.0.0',
        '@molecule/app-react': '5.0.0',
        '@molecule/app-query': '1.0.0',
        react: '19.0.0',
      },
    })

    // 1. One it() + one it.each() mounting <App> with only an unrelated map.clear() MUST fail query-cache isolation.
    const unrelatedClearRoot = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/App.tsx': 'export function App() { return null }\n',
      'app/src/__tests__/routes.test.tsx': [
        "import { MemoryRouter } from '@molecule/app-routing-react-router'",
        "import { expect, it } from 'vitest'",
        "import { App } from '../App.js'",
        "import { renderApp } from '../test-utils/renderApp.js'",
        'const seen = new Set<string>()',
        "it('mounts home', async () => { seen.clear(); await renderApp(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>); document.body.click(); expect(1).toBe(1) })",
        "it.each(['/a', '/b'])('mounts %s', async (p) => { await renderApp(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>); expect(1).toBe(1) })",
      ].join('\n'),
    })
    const unrelatedRes = runStaticQualityChecks(unrelatedClearRoot, join(unrelatedClearRoot, 'app'))
    expect(
      unrelatedRes.errors.some((e) =>
        e.includes('without clearing the shared @molecule/app-query cache'),
      ),
    ).toBe(true)

    // 2. Standalone test.each(['/a', '/b']) with unrelated form.reset() MUST also fail query-cache isolation.
    const standaloneEachRoot = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/App.tsx': 'export function App() { return null }\n',
      'app/src/__tests__/each.test.tsx': [
        "import { MemoryRouter } from '@molecule/app-routing-react-router'",
        "import { expect, test } from 'vitest'",
        "import { App } from '../App.js'",
        "import { renderApp } from '../test-utils/renderApp.js'",
        "test.each(['/a', '/b'])('visits %s', async (p) => {",
        '  const form = document.createElement("form"); form.reset()',
        '  await renderApp(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>)',
        '  document.body.click(); expect(1).toBe(1)',
        '})',
      ].join('\n'),
    })
    const standaloneRes = runStaticQualityChecks(
      standaloneEachRoot,
      join(standaloneEachRoot, 'app'),
    )
    expect(
      standaloneRes.errors.some((e) =>
        e.includes('without clearing the shared @molecule/app-query cache'),
      ),
    ).toBe(true)

    // 3. Real query-client isolation (getQueryClient().clear()) passes cleanly.
    const queryClearRoot = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/App.tsx': 'export function App() { return null }\n',
      'app/src/__tests__/clean.test.tsx': [
        "import { getQueryClient } from '@molecule/app-query'",
        "import { MemoryRouter } from '@molecule/app-routing-react-router'",
        "import { beforeEach, expect, it } from 'vitest'",
        "import { App } from '../App.js'",
        "import { renderApp } from '../test-utils/renderApp.js'",
        'beforeEach(() => { getQueryClient().clear() })',
        "it.each(['/a', '/b'])('visits %s', async (p) => {",
        '  await renderApp(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>)',
        '  document.body.click(); expect(1).toBe(1)',
        '})',
      ].join('\n'),
    })
    const queryClearRes = runStaticQualityChecks(queryClearRoot, join(queryClearRoot, 'app'))
    expect(
      queryClearRes.errors.some((e) =>
        e.includes('without clearing the shared @molecule/app-query cache'),
      ),
    ).toBe(false)

    // 4. Calling renderRoute() from test-utils/renderApp.js satisfies routed <App />, AuthGuard/RouteAccess,
    // Home.tsx coverage, domain route coverage, AND query-cache isolation.
    const renderRouteHelper = [
      "import { MemoryRouter } from '@molecule/app-routing-react-router'",
      "import { createRoot } from 'react-dom/client'",
      "import { App, AppRoot, routes } from '../App.js'",
      "import { RouteAccess } from '../components/AuthGuard.js'",
      "export async function renderRoute(initialPath = '/') {",
      '  const root = createRoot(document.createElement("div"))',
      '  root.render(<MemoryRouter initialEntries={[initialPath]}><AppRoot><RouteAccess routes={routes}><App /></RouteAccess></AppRoot></MemoryRouter>)',
      '  return root',
      '}',
    ].join('\n')

    const renderRoutePassRoot = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/App.tsx': 'export const routes = []; export function App() { return null }\n',
      'app/src/components/AuthGuard.tsx': 'export const RouteAccess = () => null\n',
      'app/src/pages/Home.tsx':
        "import { useQuery } from '@molecule/app-query-react'\nexport function Home() { useQuery({ key: ['h'], fetch: async () => [] }); return <main /> }\n",
      'app/src/pages/Articles.tsx': 'export const Articles = () => <main />\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main />\n',
      'app/src/test-utils/renderApp.tsx': renderRouteHelper,
      'app/src/__tests__/app.test.tsx': [
        "import { expect, it } from 'vitest'",
        "import { renderRoute } from '../test-utils/renderApp.js'",
        "it('renders home and articles', async () => {",
        "  await renderRoute('/')",
        "  await renderRoute('/articles')",
        '  document.body.click()',
        '  expect(1).toBe(1)',
        '})',
        "it('renders editor', async () => {",
        "  await renderRoute('/editor')",
        '  expect(1).toBe(1)',
        '})',
      ].join('\n'),
    })
    const renderRoutePassRes = runStaticQualityChecks(
      renderRoutePassRoot,
      join(renderRoutePassRoot, 'app'),
    )
    expect(
      renderRoutePassRes.errors.some((e) =>
        e.includes('without clearing the shared @molecule/app-query cache'),
      ),
    ).toBe(false)
    expect(
      renderRoutePassRes.errors.some((e) => e.includes('Frontend unit tests mount isolated pages')),
    ).toBe(false)
    expect(
      renderRoutePassRes.errors.some((e) => e.includes('Frontend unit tests cover only')),
    ).toBe(false)
    expect(renderRoutePassRes.errors.some((e) => e.includes('Home.tsx is a primary'))).toBe(false)

    // 5. Counterexample: defining renderRoute in test-utils/renderApp.tsx WITHOUT calling it in any test
    // MUST still fail the isolated-pages / AuthGuard gate.
    const unusedHelperRoot = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/App.tsx': 'export const routes = []; export function App() { return null }\n',
      'app/src/components/AuthGuard.tsx': 'export const RouteAccess = () => null\n',
      'app/src/pages/Articles.tsx': 'export const Articles = () => <main />\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main />\n',
      'app/src/test-utils/renderApp.tsx': renderRouteHelper,
      'app/src/__tests__/isolated.test.tsx': [
        "import { expect, it } from 'vitest'",
        "import { Articles } from '../pages/Articles.js'",
        "import { Editor } from '../pages/Editor.js'",
        "import { renderApp } from '../test-utils/renderApp.js'",
        "it('isolated pages only', async () => {",
        '  await renderApp(<Articles />)',
        '  await renderApp(<Editor />)',
        '  document.body.click()',
        '  expect(1).toBe(1)',
        '})',
      ].join('\n'),
    })
    const unusedHelperRes = runStaticQualityChecks(unusedHelperRoot, join(unusedHelperRoot, 'app'))
    expect(
      unusedHelperRes.errors.some((e) => e.includes('Frontend unit tests mount isolated pages')),
    ).toBe(true)
  })

  it('recognizes CSS @import and url() package references so CSS-consumed font packages are not flagged unused', () => {
    const usedCssRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-react': '5.0.0',
          '@molecule/app-fonts': '1.0.0',
          '@molecule/app-fonts-newsreader': '1.1.1',
        },
      }),
      'app/src/App.tsx':
        "import { getClassMap } from '@molecule/app-ui'\nimport { useTranslation } from '@molecule/app-react'\nexport function App() { const cm = getClassMap(); const { t } = useTranslation(); return <div className={cm.surface}>{t('a')}</div> }\n",
      'app/src/theme.css':
        "@font-face { font-family: 'Newsreader'; src: url('@molecule/app-fonts-newsreader/fonts/newsreader-latin.woff2?v=1') format('woff2'); }\n",
    })
    const usedRes = runStaticQualityChecks(usedCssRoot, join(usedCssRoot, 'app'))
    expect(usedRes.warnings.join('\n')).not.toContain('@molecule/app-fonts-newsreader')

    // Counterexample: commented-out CSS and external https:// / data: URLs still flag the font package as unused.
    const commentedCssRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-react': '5.0.0',
          '@molecule/app-fonts': '1.0.0',
          '@molecule/app-fonts-newsreader': '1.1.1',
        },
      }),
      'app/src/App.tsx':
        "import { getClassMap } from '@molecule/app-ui'\nimport { useTranslation } from '@molecule/app-react'\nexport function App() { const cm = getClassMap(); const { t } = useTranslation(); return <div className={cm.surface}>{t('a')}</div> }\n",
      'app/src/theme.css': [
        "/* @import '@molecule/app-fonts-newsreader/fonts.css'; */",
        "/* src: url('@molecule/app-fonts-newsreader/fonts/newsreader.woff2'); */",
        "@font-face { font-family: 'Remote'; src: url('https://cdn.example.com/@molecule/app-fonts-newsreader/fonts/newsreader.woff2') format('woff2'); }",
        "@font-face { font-family: 'Inline'; src: url('data:font/woff2;base64,AAA') format('woff2'); }",
      ].join('\n'),
    })
    const commentedRes = runStaticQualityChecks(commentedCssRoot, join(commentedCssRoot, 'app'))
    expect(commentedRes.warnings.join('\n')).toContain('@molecule/app-fonts-newsreader')
  })

  it('M1 CSS parity: enforces CSS policy whenever any @molecule/app-ui*, @molecule/app-styling*, or UI bond package is installed', () => {
    for (const dep of [
      '@molecule/app-ui-react',
      '@molecule/app-ui-vue',
      '@molecule/app-styling-tailwind',
      '@molecule/app-bonds-default-react',
    ]) {
      const badRoot = makeWorkspace({
        'app/package.json': JSON.stringify({
          name: 'ui-parity-app',
          dependencies: { [dep]: '1.0.0' },
        }),
        'app/src/index.css': '[data-card]{display:grid}\n',
      })
      const badRes = runStaticQualityChecks(badRoot, join(badRoot, 'app'))
      expect(
        badRes.errors.some((e) => e.includes('[data-card]')),
        `expected ${dep} to reject [data-card]`,
      ).toBe(true)
    }

    // Also applies when a UI bond file wires @molecule/app-ui-* in app/src/bonds/.
    const bondRoot = makeWorkspace({
      'app/package.json': JSON.stringify({ name: 'ui-bond-app', dependencies: {} }),
      'app/src/bonds/ui.ts':
        "import { classMap } from '@molecule/app-ui-tailwind'\nexport { classMap }\n",
      'app/src/index.css': '[data-card]{display:grid}\n',
    })
    const bondRes = runStaticQualityChecks(bondRoot, join(bondRoot, 'app'))
    expect(bondRes.errors.some((e) => e.includes('[data-card]'))).toBe(true)

    // Positive control: clean theme.css tokens with only @molecule/app-ui-react pass cleanly.
    const cleanRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'ui-parity-clean',
        dependencies: { '@molecule/app-ui-react': '1.0.0' },
      }),
      'app/src/theme.css': ':root {\n  --color-primary: #2563eb;\n}\n',
    })
    const cleanRes = runStaticQualityChecks(cleanRoot, join(cleanRoot, 'app'))
    expect(cleanRes.errors).toEqual([])
  })

  it('M8/L1: performs true per-handler search usage analysis and derives resource ownership dynamically', () => {
    const baseSearchApiPkg = (extraDeps: Record<string, string> = {}): string =>
      JSON.stringify({
        name: 'search-parity-api',
        dependencies: {
          '@molecule/api-database-sqlite': '1.0.0',
          '@molecule/api-resource-user': '1.0.0',
          '@molecule/api-search-sqlite': '1.0.0',
          ...extraDeps,
        },
      })
    const searchBondFile =
      "import { setProvider } from '@molecule/api-search'\nexport const wire = setProvider\n"

    // (a1) Unrelated handler in another file using @molecule/api-search does NOT excuse
    //      another handler doing raw SQL LIKE search (even with unrelated @molecule/api-resource-* installed).
    const crossFileRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg({
        '@molecule/api-resource-device': '1.0.0',
        '@molecule/api-resource-comment': '1.0.0',
      }),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/handlers/comments.ts':
        "import { createCommentRouter } from '@molecule/api-resource-comment/express'\nexport default createCommentRouter()\n",
      'api/src/handlers/catalog.ts': [
        "import { Router } from 'express'",
        "import { search } from '@molecule/api-search'",
        'const r = Router()',
        "r.get('/search', async (req, res) => {",
        "  const q = String(req.query.q ?? '')",
        "  res.json(await search('catalog', { text: q }))",
        '})',
        'export default r',
      ].join('\n'),
      'api/src/handlers/inventory.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        'const r = Router()',
        "r.get('/', async (req, res) => {",
        "  const q = String(req.query.q ?? '')",
        "  const rows = await query('SELECT * FROM inventory WHERE LOWER(name) LIKE ?', ['%' + q + '%'])",
        '  res.json(rows)',
        '})',
        'export default r',
      ].join('\n'),
    })
    const crossFileRes = runStaticQualityChecks(crossFileRoot, join(crossFileRoot, 'api'))
    expect(
      crossFileRes.errors.some(
        (e) => e.includes('Search provider bond') && e.includes('handlers/inventory.ts'),
      ),
    ).toBe(true)
    expect(
      crossFileRes.errors.some(
        (e) => e.includes('Search provider bond') && e.includes('handlers/catalog.ts'),
      ),
    ).toBe(false)

    // (a2) Unrelated route or dead helper inside the SAME handler file calling @molecule/api-search
    //      does NOT excuse another route doing raw SQL LIKE search.
    const sameFileRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg(),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/handlers/items.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        "import { search } from '@molecule/api-search'",
        'const r = Router()',
        "function deadHelper(q: string) { return search('items', { text: q }) }",
        'void deadHelper',
        "r.get('/indexed', async (req, res) => {",
        "  res.json(await search('items', { text: String(req.query.q ?? '') }))",
        '})',
        "r.get('/raw', async (req, res) => {",
        "  const q = String(req.query.q ?? '')",
        "  res.json(await query('SELECT * FROM items WHERE title LIKE ?', ['%' + q + '%']))",
        '})',
        'export default r',
      ].join('\n'),
    })
    const sameFileRes = runStaticQualityChecks(sameFileRoot, join(sameFileRoot, 'api'))
    const rawSearchErrs = sameFileRes.errors.filter((e) => e.includes('Search provider bond'))
    expect(rawSearchErrs).toHaveLength(1)
    expect(rawSearchErrs[0]).toContain('GET /raw')

    // (b) Unused named/aliased/namespace imports, String.prototype.search(), shadowed local
    //     search functions, comments, and @molecule/api-resource-user helper imports NEVER excuse a search handler.
    const unusedImportRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg(),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/handlers/inventory.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        "import { getPublicProfiles } from '@molecule/api-resource-user'",
        "import { search as ftsSearch } from '@molecule/api-search'",
        "import * as searchNs from '@molecule/api-search'",
        "// unrelated comment: from '@molecule/api-resource-article'",
        'void ftsSearch',
        'void searchNs',
        'const r = Router()',
        "r.get('/search', async (req, res) => {",
        "  const q = String(req.query.q ?? '')",
        '  // await ftsSearch("inventory", { text: q })',
        '  const idx = q.search(/abc/)',
        '  const search = (term: string) => query("SELECT * FROM inventory WHERE name LIKE ?", [term])',
        '  const profiles = await getPublicProfiles([])',
        '  res.json({ rows: await search(q), idx, profiles })',
        '})',
        'export default r',
      ].join('\n'),
    })
    const unusedImportRes = runStaticQualityChecks(unusedImportRoot, join(unusedImportRoot, 'api'))
    expect(unusedImportRes.errors.some((e) => e.includes('Search provider bond'))).toBe(true)

    // (c) Summary-only / aggregate / non-search handlers are NEVER falsely flagged
    //     (both on /summary and mounted at /, with or without resource packages).
    const summaryOnlyRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg({ '@molecule/api-resource-article': '1.0.0' }),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/handlers/articles.ts':
        "import { createArticleRouter } from '@molecule/api-resource-article/express'\nexport default createArticleRouter()\n",
      'api/src/handlers/summary.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        'const r = Router()',
        "r.get('/summary', async (_req, res) => {",
        "  const rows = await query('SELECT COUNT(*) AS total, SUM(views) AS views FROM articles')",
        '  res.json(rows[0] ?? { total: 0, views: 0 })',
        '})',
        "r.get('/', async (_req, res) => {",
        "  const rows = await query('SELECT COUNT(*) AS active FROM articles WHERE status = ?', ['published'])",
        '  res.json({ active: rows[0]?.active ?? 0 })',
        '})',
        'export default r',
      ].join('\n'),
    })
    const summaryOnlyRes = runStaticQualityChecks(summaryOnlyRoot, join(summaryOnlyRoot, 'api'))
    expect(summaryOnlyRes.errors.some((e) => e.includes('Search provider bond'))).toBe(false)

    // Also summary-only WITHOUT any @molecule/api-resource-* domain packages installed.
    const standaloneSummaryRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg(),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/handlers/metrics.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        'const r = Router()',
        "r.get('/counts', async (_req, res) => {",
        "  const rows = await query('SELECT COUNT(*) AS count FROM events')",
        '  res.json(rows[0])',
        '})',
        'export default r',
      ].join('\n'),
    })
    const standaloneSummaryRes = runStaticQualityChecks(
      standaloneSummaryRoot,
      join(standaloneSummaryRoot, 'api'),
    )
    expect(standaloneSummaryRes.errors.some((e) => e.includes('Search provider bond'))).toBe(false)

    // (d) Handlers actually invoking imported @molecule/api-search (named, namespace, local helper,
    //     or imported repository helper, including with a LIKE degradation fallback) PASS cleanly.
    const validSearchRoot = makeWorkspace({
      'api/package.json': baseSearchApiPkg(),
      'api/src/bonds/api-search-sqlite.ts': searchBondFile,
      'api/src/repositories/inventory.ts': [
        "import * as searchApi from '@molecule/api-search'",
        "export const findInventory = (text: string) => searchApi.search('inventory', { text })",
      ].join('\n'),
      'api/src/handlers/inventory.ts': [
        "import { Router } from 'express'",
        "import { query } from '@molecule/api-database'",
        "import { hasProvider, search as ftsSearch } from '@molecule/api-search'",
        "import { findInventory } from '../repositories/inventory.js'",
        'const r = Router()',
        "async function runLocalSearch(q: string) { return ftsSearch('inventory', { text: q }) }",
        "r.get('/direct', async (req, res) => {",
        "  const q = String(req.query.q ?? '')",
        '  if (hasProvider()) {',
        "    return res.json(await ftsSearch('inventory', { text: q }))",
        '  }',
        "  res.json(await query('SELECT * FROM inventory WHERE name LIKE ?', ['%' + q + '%']))",
        '})',
        "r.get('/via-helper', async (req, res) => {",
        "  res.json(await runLocalSearch(String(req.query.q ?? '')))",
        '})',
        "r.get('/via-repo', async (req, res) => {",
        "  res.json(await findInventory(String(req.query.q ?? '')))",
        '})',
        'export default r',
      ].join('\n'),
    })
    const validSearchRes = runStaticQualityChecks(validSearchRoot, join(validSearchRoot, 'api'))
    expect(validSearchRes.errors.some((e) => e.includes('Search provider bond'))).toBe(false)

    // (e) L1: resource-wrapper exemption in UI PUT/PATCH/DELETE coverage is derived dynamically
    //     from installed @molecule/api-resource-* packages + AST imports (zero hardcoded filenames).
    const genericUiRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'generic-api',
        dependencies: { '@molecule/api-resource-booking': '1.0.0' },
      }),
      'api/src/handlers/bookings.ts':
        "import { createBookingRouter } from '@molecule/api-resource-booking/express'\nexport default createBookingRouter()\n",
      'api/src/handlers/articles.ts':
        "import { Router } from 'express'\nconst r = Router()\nr.patch('/:id', (_req, res) => res.json({}))\nexport default r\n",
      'app/package.json': JSON.stringify({
        name: 'generic-app',
        dependencies: { '@molecule/app-ui-react': '1.0.0', '@molecule/app-react': '5.0.0' },
      }),
      'app/src/App.tsx':
        "export const routes = [{ path: '/', element: null }, { path: '*', element: null }]\n",
    })
    const genericUiRes = runStaticQualityChecks(genericUiRoot, join(genericUiRoot, 'app'))
    expect(
      genericUiRes.errors.some((e) => e.includes('API handler articles.ts exposes PUT/PATCH')),
    ).toBe(true)
    expect(genericUiRes.errors.some((e) => e.includes('API handler bookings.ts'))).toBe(false)

    // (f) Round 5/6 parity: exported raw SQL search handler (direct export OR separate `export { fn }`)
    //     registered in server.ts MUST still be flagged even when it imports a used OR unused @molecule/api-resource-* helper!
    for (const exportStyle of ['direct', 'named'] as const) {
      for (const useHelper of [false, true]) {
        const exportedHandlerRoot = makeWorkspace({
          'api/package.json': baseSearchApiPkg({ '@molecule/api-resource-article': '1.0.0' }),
          'api/src/bonds/api-search-sqlite.ts': searchBondFile,
          'api/src/server.ts': [
            "import express from 'express'",
            "import { searchCatalog } from './handlers/catalog.js'",
            'const app = express()',
            "app.get('/api/catalog', searchCatalog)",
          ].join('\n'),
          'api/src/handlers/catalog.ts': [
            "import { query } from '@molecule/api-database'",
            "import { getArticleBySlug } from '@molecule/api-resource-article'",
            `${exportStyle === 'direct' ? 'export ' : ''}async function searchCatalog(req: { query: { q?: string } }, res: { json: (v: unknown) => void }) {`,
            "  const q = String(req.query.q ?? '')",
            useHelper ? '  const meta = await getArticleBySlug(q)' : '',
            "  const rows = await query('SELECT * FROM catalog WHERE title LIKE ?', ['%' + q + '%'])",
            useHelper ? '  res.json({ meta, rows })' : '  res.json({ rows })',
            '}',
            exportStyle === 'named' ? 'export { searchCatalog }' : '',
          ]
            .filter(Boolean)
            .join('\n'),
        })
        const exportedRes = runStaticQualityChecks(
          exportedHandlerRoot,
          join(exportedHandlerRoot, 'api'),
        )
        expect(
          exportedRes.errors.some((e) => e.includes('Search provider bond')),
          `exportStyle=${exportStyle} useHelper=${String(useHelper)}`,
        ).toBe(true)
      }
    }
  })

  it('uses TypeScript JSX AST traversal for repeated .map() action buttons without false-positiving on buttons after .map()', () => {
    const basePkg = JSON.stringify({
      dependencies: {
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-ui-react': '1.0.0',
        '@molecule/app-react': '1.0.0',
      },
    })

    // 1. Unrelated single <Button> and <ConfirmButton /> inside a <Form> AFTER .map() (like Studio.tsx:180)
    //    and non-JSX data .map() MUST PASS.
    const unrelatedAfterMap = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/Studio.tsx': [
        'export const Studio = ({ tags, items, onPublish, onCancel, onDeleteDraft }: any) => {',
        '  const ids = items.map((item: any) => item.id)',
        '  return (',
        '    <div>',
        '      <ul>',
        '        {tags.map((tg: string) => (',
        '          <li key={tg}>{tg}</li>',
        '        ))}',
        '      </ul>',
        '      <Form onFormSubmit={onPublish}>',
        '        <Button onClick={onCancel}>Cancel</Button>',
        '        <Button onClick={onPublish}>Publish</Button>',
        '        <ConfirmButton label="Delete" confirmLabel="Confirm" onConfirm={onDeleteDraft} />',
        '      </Form>',
        '      <span>{ids.length}</span>',
        '    </div>',
        '  )',
        '}',
      ].join('\n'),
    })
    const unrelatedRes = runStaticQualityChecks(unrelatedAfterMap, join(unrelatedAfterMap, 'app'))
    expect(
      unrelatedRes.errors.some((e) =>
        e.includes('inside .map() omits a disambiguating aria-label'),
      ),
    ).toBe(false)

    // 2. Genuinely repeated <Button> and self-closing <ConfirmButton /> inside .map() WITHOUT aria-label
    //    MUST FAIL with exact 1-based line numbers.
    const unlabeledMap = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/Articles.tsx': [
        'export const Articles = ({ items, onEdit, onDelete }: any) => (',
        '  <div>',
        '    {items.map((item: any) => (',
        '      <div key={item.id}>',
        '        <Button onClick={() => onEdit(item.id)}>Edit</Button>',
        '        <ConfirmButton',
        '          label="Delete"',
        '          confirmLabel="Confirm"',
        '          onConfirm={() => onDelete(item.id)}',
        '        />',
        '      </div>',
        '    ))}',
        '  </div>',
        ')',
      ].join('\n'),
    })
    const unlabeledRes = runStaticQualityChecks(unlabeledMap, join(unlabeledMap, 'app'))
    expect(
      unlabeledRes.errors.some(
        (e) =>
          e.includes('Articles.tsx:5:') &&
          e.includes(
            'Repeated row/card action button inside .map() omits a disambiguating aria-label',
          ),
      ),
    ).toBe(true)
    expect(
      unlabeledRes.errors.some(
        (e) =>
          e.includes('Articles.tsx:6:') &&
          e.includes('Repeated <ConfirmButton /> inside .map() omits a disambiguating aria-label'),
      ),
    ).toBe(true)

    // 3. Repeated buttons inside .map() WITH disambiguating aria-label (or type="submit") MUST PASS,
    //    while empty aria-label="" STILL FAILS.
    const labeledMap = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/Labeled.tsx': [
        'export const Labeled = ({ items, onEdit, onDelete }: any) => (',
        '  <div>',
        '    {items.map((item: any) => (',
        '      <div key={item.id}>',
        '        <Button aria-label={`Edit ${item.title}`} onClick={() => onEdit(item.id)}>Edit</Button>',
        '        <Button type="submit">Publish</Button>',
        '        <ConfirmButton aria-label={`Delete ${item.title}`} label="Delete" confirmLabel="Confirm" onConfirm={() => onDelete(item.id)} />',
        '      </div>',
        '    ))}',
        '  </div>',
        ')',
      ].join('\n'),
      'app/src/pages/EmptyLabel.tsx': [
        'export const EmptyLabel = ({ items, onDelete }: any) => (',
        '  <div>{items.map((item: any) => <Button key={item.id} aria-label="" onClick={() => onDelete(item.id)}>Delete</Button>)}</div>',
        ')',
      ].join('\n'),
    })
    const labeledRes = runStaticQualityChecks(labeledMap, join(labeledMap, 'app'))
    expect(
      labeledRes.errors.some(
        (e) =>
          e.includes('Labeled.tsx') &&
          e.includes('inside .map() omits a disambiguating aria-label'),
      ),
    ).toBe(false)
    expect(
      labeledRes.errors.some(
        (e) =>
          e.includes('EmptyLabel.tsx:2:') &&
          e.includes(
            'Repeated row/card action button inside .map() omits a disambiguating aria-label',
          ),
      ),
    ).toBe(true)

    // 4. Nested .map(), conditional returns, and returned local JSX variables are caught once at
    //    their exact lines; unreturned dead local JSX is ignored.
    const nestedConditional = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/Nested.tsx': [
        'export const Nested = ({ groups, onRemove, onRevoke }: any) => (',
        '  <div>',
        '    {groups.map((group: any) => {',
        '      const unused = <Button onClick={() => {}}>Delete</Button>',
        '      void unused',
        '      if (!group.visible) return null',
        '      const groupAction = group.canRevoke ? (',
        '        <Button onClick={() => onRevoke(group.id)}>Revoke</Button>',
        '      ) : null',
        '      return (',
        '        <section key={group.id}>',
        '          {groupAction}',
        '          {group.items.map((item: any) => (',
        '            <div key={item.id}>',
        '              {item.canDelete && (',
        '                <ConfirmButton label="Remove" confirmLabel="Confirm" onConfirm={() => onRemove(item.id)} />',
        '              )}',
        '            </div>',
        '          ))}',
        '        </section>',
        '      )',
        '    })}',
        '  </div>',
        ')',
      ].join('\n'),
    })
    const nestedRes = runStaticQualityChecks(nestedConditional, join(nestedConditional, 'app'))
    const nestedMapErrors = nestedRes.errors.filter((e) =>
      e.includes('inside .map() omits a disambiguating aria-label'),
    )
    expect(nestedMapErrors).toHaveLength(2)
    expect(nestedMapErrors.some((e) => e.includes('Nested.tsx:8:'))).toBe(true)
    expect(nestedMapErrors.some((e) => e.includes('Nested.tsx:16:'))).toBe(true)
    expect(nestedMapErrors.some((e) => e.includes('Nested.tsx:4:'))).toBe(false)

    // 5. Generic `.map<ReactNode>(...)`, bracket `['map'](...)`, and post-declaration JSX
    //    assignment MUST be caught, while JSX comments containing action words (e.g. `{/* delete */}`)
    //    and case-insensitive `type="SUBMIT"` MUST NOT produce false positives.
    const parityCases = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/GenericMap.tsx': [
        "import type { ReactNode } from 'react'",
        'export const GenericMap = ({ items, onDelete, onEdit }: any) => (',
        '  <div>',
        '    {items.map<ReactNode>((item: any) => {',
        '      let action: ReactNode = null',
        '      action = <Button onClick={() => onDelete(item.id)}>Delete</Button>',
        '      return <div key={item.id}>{action}</div>',
        '    })}',
        "    {items['map']((item: any) => (",
        '      <ConfirmButton key={item.id} label="Remove" confirmLabel="Yes" onConfirm={() => onEdit(item.id)} />',
        '    ))}',
        '  </div>',
        ')',
      ].join('\n'),
      'app/src/pages/CommentOnly.tsx': [
        'export const CommentOnly = ({ items, onView }: any) => (',
        '  <div>',
        '    {items.map((item: any) => (',
        '      <div key={item.id}>',
        '        <Button onClick={() => onView(item.id)}>{/* delete comment */}View</Button>',
        '        <Button onClick={() => onView(item.id)}>{item.active ? /* remove */ "Open" : "Inspect"}</Button>',
        '        <Button type="SUBMIT">Publish</Button>',
        '      </div>',
        '    ))}',
        '  </div>',
        ')',
      ].join('\n'),
    })
    const parityRes = runStaticQualityChecks(parityCases, join(parityCases, 'app'))
    const parityMapErrors = parityRes.errors.filter((e) =>
      e.includes('inside .map() omits a disambiguating aria-label'),
    )
    expect(parityMapErrors).toHaveLength(2)
    expect(parityMapErrors.some((e) => e.includes('GenericMap.tsx:6:'))).toBe(true)
    expect(parityMapErrors.some((e) => e.includes('GenericMap.tsx:10:'))).toBe(true)
    expect(parityMapErrors.some((e) => e.includes('CommentOnly.tsx'))).toBe(false)

    // 6. HTML character entities encoding whitespace (`&nbsp;`, `&#32;`, `&#160;`, `&#x20;`,
    //    `&#xa0;`, `&ensp;`, `&emsp;`, `&thinsp;`) MUST be decoded before checking non-empty
    //    accessible labels (matching IDE `check-quality-script.ts`), while real text with HTML
    //    entities (e.g. `Edit &amp; save`) remains valid!
    const encodedWhitespace = makeWorkspace({
      'app/package.json': basePkg,
      'app/src/pages/EncodedWhitespace.tsx': [
        'export const EncodedWhitespace = ({ items, onDelete, value, onChange }: any) => (',
        '  <div>',
        '    {items.map((item: any) => (',
        '      <div key={item.id}>',
        '        <Button aria-label="&nbsp;" onClick={() => onDelete(item.id)}>Delete</Button>',
        '        <Button aria-label="&#32;" onClick={() => onDelete(item.id)}>Remove</Button>',
        '        <Button aria-label="&#160;" onClick={() => onDelete(item.id)}>Edit</Button>',
        '        <Button aria-label="&#x20;" onClick={() => onDelete(item.id)}>Cancel</Button>',
        '        <Button aria-label="&#xa0;" onClick={() => onDelete(item.id)}>Publish</Button>',
        '        <Button aria-label="Edit &amp; save" onClick={() => onDelete(item.id)}>Edit</Button>',
        '      </div>',
        '    ))}',
        '    <label htmlFor="tag-nbsp">&nbsp;</label>',
        '    <TagInput id="tag-nbsp" value={value} onChange={onChange} />',
        '    <FormField label="&#160;"><TagInput value={value} onChange={onChange} /></FormField>',
        '    <label htmlFor="tag-real">Tags &amp; labels</label>',
        '    <TagInput id="tag-real" value={value} onChange={onChange} />',
        '  </div>',
        ')',
      ].join('\n'),
    })
    const encodedRes = runStaticQualityChecks(encodedWhitespace, join(encodedWhitespace, 'app'))
    const encodedMapErrors = encodedRes.errors.filter((e) =>
      e.includes('inside .map() omits a disambiguating aria-label'),
    )
    expect(encodedMapErrors).toHaveLength(5)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:5:'))).toBe(true)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:6:'))).toBe(true)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:7:'))).toBe(true)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:8:'))).toBe(true)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:9:'))).toBe(true)
    expect(encodedMapErrors.some((e) => e.includes('EncodedWhitespace.tsx:10:'))).toBe(false)

    const encodedTagErrors = encodedRes.errors.filter((e) => e.includes('<TagInput>'))
    expect(encodedTagErrors).toHaveLength(2)
    expect(encodedTagErrors.some((e) => e.includes('EncodedWhitespace.tsx:14:'))).toBe(true)
    expect(encodedTagErrors.some((e) => e.includes('EncodedWhitespace.tsx:15:'))).toBe(true)
    expect(encodedTagErrors.some((e) => e.includes('EncodedWhitespace.tsx:17:'))).toBe(false)
  })

  it('Wave 26 P1.6: domain-page coverage diagnostic concisely names uncovered page files and remaining count while keeping the gate intact', () => {
    const root = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '1.0.0' },
      }),
      'app/src/pages/Home.tsx': 'export const Home = () => <main>Home</main>\n',
      'app/src/pages/ArticleDetail.tsx': 'export const ArticleDetail = () => <main>Detail</main>\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main>Editor</main>\n',
      'app/src/pages/Profile.tsx': 'export const Profile = () => <main>Profile</main>\n',
      'app/src/__tests__/app.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { expect, it } from 'vitest'",
        "import { ArticleDetail } from '../pages/ArticleDetail.js'",
        "it('covers only ArticleDetail', () => {",
        '  const el = document.createElement("div")',
        '  const root = createRoot(el)',
        '  root.render(<ArticleDetail />)',
        '  el.querySelector("button")?.click()',
        '  expect(ArticleDetail).toBeDefined()',
        '  root.unmount()',
        '})',
      ].join('\n'),
    })
    const res = runStaticQualityChecks(root, join(root, 'app'))
    const covErr = res.errors.find((e) =>
      e.includes('Frontend unit tests cover only 1 of 3 domain pages'),
    )
    expect(covErr).toBeDefined()
    expect(covErr).toContain('uncovered: pages/Editor.tsx, pages/Profile.tsx')
    expect(covErr).not.toContain('pages/ArticleDetail.tsx')
    expect(covErr).toContain('at least 3 total')
    expect(covErr).not.toContain('\u2014')
    expect(covErr!.length).toBeLessThan(260)
  })

  it('accepts READMEs that accurately distinguish local :3000 from labeled sandbox/preview :5173 while still catching wrong local :5173 startup instructions', () => {
    const baseFiles = {
      'package.json': JSON.stringify({
        name: 'catalog-app',
        scripts: { dev: 'concurrently', build: 'tsc', start: 'node api/dist/server.js' },
      }),
      'api/package.json': JSON.stringify({
        name: 'catalog-api',
        dependencies: { '@molecule/api-database-sqlite': '1.0.0' },
      }),
      'api/src/handlers/items.ts': 'export const list = () => []\n',
      'app/package.json': JSON.stringify({
        name: 'catalog-web',
        dependencies: { '@molecule/app-react': '1.0.0', '@molecule/app-ui': '1.0.0' },
      }),
      'app/vite.config.ts': 'export default { server: { port: 3000 } }\n',
    }

    // 1. Accurately distinguished local :3000 vs explicitly labeled sandbox/preview :5173 is accepted.
    const accurateRoot = makeWorkspace({
      ...baseFiles,
      'README.md': [
        '# Catalog',
        '',
        '## Local development',
        '',
        'Run `npm run dev`. The web app runs locally at `http://localhost:3000` (API at `http://localhost:4000`).',
        'In a hosted sandbox/preview environment (`VITE_PORT=5173`), the preview runs at `http://localhost:5173`.',
        '',
        '## Production',
        '',
        'Run `npm run build` and `NODE_ENV=production npm start`.',
        '',
      ].join('\n'),
    })
    const accurateRes = runStaticQualityChecks(accurateRoot, join(accurateRoot, 'app'))
    expect(accurateRes.errors.filter((e) => e.includes('5173'))).toEqual([])

    // 2. Wrong local startup instruction claiming :5173 is rejected.
    const wrongLocalRoot = makeWorkspace({
      ...baseFiles,
      'README.md': [
        '# Catalog',
        '',
        '## Local development',
        '',
        'Run `npm run dev` and open `http://localhost:5173`.',
        '',
        '## Production',
        '',
        'Run `npm run build` and `NODE_ENV=production npm start`.',
        '',
      ].join('\n'),
    })
    const wrongLocalRes = runStaticQualityChecks(wrongLocalRoot, join(wrongLocalRoot, 'app'))
    expect(wrongLocalRes.errors.some((e) => e.includes('sandbox-only port 5173'))).toBe(true)

    // 3. Mentioning :3000 elsewhere does NOT excuse claiming local Vite runs on :5173.
    const contradictoryRoot = makeWorkspace({
      ...baseFiles,
      'README.md': [
        '# Catalog',
        '',
        'Default port 3000 is configured in Vite, or local dev runs on http://localhost:5173 in preview.',
        '',
        'Run `npm run build` and `NODE_ENV=production npm start`.',
        '',
      ].join('\n'),
    })
    const contradictoryRes = runStaticQualityChecks(
      contradictoryRoot,
      join(contradictoryRoot, 'app'),
    )
    expect(contradictoryRes.errors.some((e) => e.includes('sandbox-only port 5173'))).toBe(true)

    // 4. Explicit port: 5173 in app/vite.config.ts allows documenting :5173.
    const custom5173Root = makeWorkspace({
      ...baseFiles,
      'app/vite.config.ts': 'export default { server: { port: 5173 } }\n',
      'README.md':
        '# Catalog\n\nRun `npm run dev` at `http://localhost:5173`.\n\nRun `npm run build` and `NODE_ENV=production npm start`.\n',
    })
    const custom5173Res = runStaticQualityChecks(custom5173Root, join(custom5173Root, 'app'))
    expect(custom5173Res.errors.filter((e) => e.includes('5173'))).toEqual([])
  })

  it('flags populated .mol-scratch/ generated build artifacts non-destructively while ignoring empty/README-only scratch and .cache/summaries.json', () => {
    // 1. Populated .mol-scratch/ with generated HTML/JS/dist tree emits a clear warning advising /tmp/mol-scratch and leaves files intact.
    const dirtyRoot = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'docs-site',
        dependencies: { '@molecule/api-static-site': '1.0.0' },
      }),
      'src/index.ts': 'export const ok = true\n',
      '.mol-scratch/README.md': '# .mol-scratch\n',
      '.mol-scratch/dist/index.html': '<!doctype html><h1>Build</h1>\n',
      '.mol-scratch/bundle.js': 'console.log(1)\n',
    })
    const dirtyRes = runStaticQualityChecks(dirtyRoot, dirtyRoot)
    const scratchWarnings = dirtyRes.warnings.filter((w) => w.includes('.mol-scratch/'))
    expect(scratchWarnings).toHaveLength(1)
    expect(scratchWarnings[0]).toContain('/tmp/mol-scratch')
    expect(scratchWarnings[0]).toContain('dist/index.html')
    expect(scratchWarnings[0]).toContain('bundle.js')
    expect(scratchWarnings[0]).not.toContain('\u2014')
    // Non-destructive: generated files remain untouched on disk.
    expect(readFileSync(join(dirtyRoot, '.mol-scratch', 'bundle.js'), 'utf8')).toContain(
      'console.log(1)',
    )

    // 2. Empty or README-only .mol-scratch/ + legitimate .cache/summaries.json emit zero scratch warnings.
    const cleanRoot = makeWorkspace({
      'package.json': JSON.stringify({
        name: 'docs-site',
        dependencies: { '@molecule/api-static-site': '1.0.0' },
      }),
      'src/index.ts': 'export const ok = true\n',
      '.mol-scratch/README.md': '# .mol-scratch\n',
      '.cache/summaries.json': JSON.stringify({ version: 1, entries: {} }),
    })
    const cleanRes = runStaticQualityChecks(cleanRoot, cleanRoot)
    expect(cleanRes.warnings.filter((w) => w.includes('.mol-scratch/'))).toEqual([])
    expect(cleanRes.errors.filter((e) => e.includes('.mol-scratch/'))).toEqual([])
  })

  it('Wave 31: recognizes direct provider injection, setProvider, bond(), and type-only imports without false unbonded-core warnings while still warning on genuinely unbonded cores', () => {
    const baseDeps = {
      '@molecule/api-bond': '1.0.0',
      '@molecule/api-database-sqlite': '1.0.0',
      '@molecule/api-http': '1.0.0',
      '@molecule/api-text-provenance': '1.0.0',
    }
    const basePkg = JSON.stringify({ name: 'editorial-site', dependencies: baseDeps })

    // 1. Direct inline `provider:` injection (e.g. `createPublishedProvenance({ paragraphs, sessions, provider: exactTranscriptMatch })`)
    //    paired with pure helper `projectPublishedProvenance(dto)` emits ZERO unbonded-core warning.
    const directInjectedRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { createPublishedProvenance, projectPublishedProvenance } from '@molecule/api-text-provenance'",
        'const exactTranscriptMatch = { attribute: () => ({ paragraphs: [], words: 0, aiWords: 0, aiShare: 0, prompts: [] }) }',
        'export function buildProvenance(paragraphs: string[]) {',
        '  const dto = createPublishedProvenance({ paragraphs, sessions: [], provider: exactTranscriptMatch })',
        '  return projectPublishedProvenance(dto)',
        '}',
      ].join('\n'),
    })
    const directRes = runStaticQualityChecks(directInjectedRoot, join(directInjectedRoot, 'api'))
    expect(directRes.warnings.filter((w) => w.includes('@molecule/api-text-provenance'))).toEqual(
      [],
    )

    // 2. Explicit `setProvider(customImpl)` call in production code satisfies the core.
    const setProviderRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { attributeText, setProvider } from '@molecule/api-text-provenance'",
        'setProvider({ attribute: () => ({ paragraphs: [], words: 0, aiWords: 0, aiShare: 0, prompts: [] }) })',
        'export const run = (paragraphs: string[]) => attributeText({ paragraphs, sessions: [] })',
      ].join('\n'),
    })
    const setProviderRes = runStaticQualityChecks(setProviderRoot, join(setProviderRoot, 'api'))
    expect(
      setProviderRes.warnings.filter((w) => w.includes('@molecule/api-text-provenance')),
    ).toEqual([])

    // 3. Explicit `bond('text-provenance', customImpl)` via `@molecule/api-bond` satisfies the core.
    const bondCallRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { bond } from '@molecule/api-bond'",
        "import { attributeText } from '@molecule/api-text-provenance'",
        "bond('text-provenance', { attribute: () => ({ paragraphs: [], words: 0, aiWords: 0, aiShare: 0, prompts: [] }) })",
        'export const run = (paragraphs: string[]) => attributeText({ paragraphs, sessions: [] })',
      ].join('\n'),
    })
    const bondCallRes = runStaticQualityChecks(bondCallRoot, join(bondCallRoot, 'api'))
    expect(bondCallRes.warnings.filter((w) => w.includes('@molecule/api-text-provenance'))).toEqual(
      [],
    )

    // 4. Type-only import (`import type { ... }`) never triggers a runtime missing-bond warning.
    const typeOnlyRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import type { PublishedProvenance } from '@molecule/api-text-provenance'",
        'export type StoredProvenance = PublishedProvenance',
      ].join('\n'),
    })
    const typeOnlyRes = runStaticQualityChecks(typeOnlyRoot, join(typeOnlyRoot, 'api'))
    expect(typeOnlyRes.warnings.filter((w) => w.includes('@molecule/api-text-provenance'))).toEqual(
      [],
    )

    // 5. Negative control A: uninjected `createPublishedProvenance({ paragraphs, sessions })` MUST warn loudly!
    const uninjectedRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { createPublishedProvenance } from '@molecule/api-text-provenance'",
        'export const run = (paragraphs: string[]) => createPublishedProvenance({ paragraphs, sessions: [] })',
      ].join('\n'),
    })
    const uninjectedRes = runStaticQualityChecks(uninjectedRoot, join(uninjectedRoot, 'api'))
    expect(
      uninjectedRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 6. Negative control B: `provider: undefined` MUST still warn loudly!
    const undefinedProviderRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { createPublishedProvenance } from '@molecule/api-text-provenance'",
        'export const run = (paragraphs: string[]) => createPublishedProvenance({ paragraphs, sessions: [], provider: undefined })',
      ].join('\n'),
    })
    const undefRes = runStaticQualityChecks(
      undefinedProviderRoot,
      join(undefinedProviderRoot, 'api'),
    )
    expect(
      undefRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 7. Negative control C: global `getProvider()` without `setProvider` MUST still warn loudly!
    const getProviderRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { getProvider } from '@molecule/api-text-provenance'",
        'export const active = () => getProvider()',
      ].join('\n'),
    })
    const getProvRes = runStaticQualityChecks(getProviderRoot, join(getProviderRoot, 'api'))
    expect(
      getProvRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 8. Negative control D: mixed injected + uninjected call to same function MUST still warn loudly!
    const mixedRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { createPublishedProvenance } from '@molecule/api-text-provenance'",
        'const matcher = { attribute: () => ({ paragraphs: [], words: 0, aiWords: 0, aiShare: 0, prompts: [] }) }',
        'export const ok = (p: string[]) => createPublishedProvenance({ paragraphs: p, sessions: [], provider: matcher })',
        'export const bad = (p: string[]) => createPublishedProvenance({ paragraphs: p, sessions: [] })',
      ].join('\n'),
    })
    const mixedRes = runStaticQualityChecks(mixedRoot, join(mixedRoot, 'api'))
    expect(
      mixedRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 9. Negative control E: `setProvider(...)` ONLY inside a test file MUST NOT silence missing production bond!
    const testOnlySetRoot = makeWorkspace({
      'api/package.json': basePkg,
      'api/src/provenance.ts': [
        "import { attributeText } from '@molecule/api-text-provenance'",
        'export const run = (paragraphs: string[]) => attributeText({ paragraphs, sessions: [] })',
      ].join('\n'),
      'api/src/__tests__/provenance.test.ts': [
        "import { setProvider } from '@molecule/api-text-provenance'",
        'setProvider({ attribute: () => ({ paragraphs: [], words: 0, aiWords: 0, aiShare: 0, prompts: [] }) })',
      ].join('\n'),
    })
    const testOnlyRes = runStaticQualityChecks(testOnlySetRoot, join(testOnlySetRoot, 'api'))
    expect(
      testOnlyRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)
  })

  it('credits root route coverage when a custom domain page replaces Home.tsx, while keeping Home.tsx excluded', () => {
    const appPkg = JSON.stringify({
      name: 'catalog-app',
      dependencies: {
        '@molecule/app-react': '1.0.0',
        '@molecule/app-routing-react-router': '1.0.0',
      },
    })
    const makeApp = (includeHome: boolean): string =>
      makeWorkspace({
        'app/package.json': appPkg,
        'app/src/App.tsx': [
          "import { Discovery } from './pages/Discovery.js'",
          "import { Studio } from './pages/Studio.js'",
          "import { Detail } from './pages/Detail.js'",
          'export const App = () => [Discovery, Studio, Detail]',
        ].join('\n'),
        ...(includeHome ? { 'app/src/pages/Home.tsx': 'export const Home = () => <main />' } : {}),
        'app/src/pages/Discovery.tsx': 'export const Discovery = () => <main>Discovery</main>',
        'app/src/pages/Studio.tsx': 'export const Studio = () => <main>Studio</main>',
        'app/src/pages/Detail.tsx': 'export const Detail = () => <main>Detail</main>',
        'app/src/__tests__/app.test.tsx': [
          "import { renderRoute } from '../test-utils/renderApp.js'",
          "it('covers root and studio', async () => {",
          "  const r1 = await renderRoute('/')",
          '  r1.container.querySelector("button")?.click()',
          "  const r2 = await renderRoute('/studio')",
          '  expect(r2).toBeDefined()',
          '})',
        ].join('\n'),
      })

    const customRootRes = runStaticQualityChecks(makeApp(false), join(makeApp(false), 'app'))
    expect(customRootRes.errors.some((e) => e.includes('Frontend unit tests cover only'))).toBe(
      false,
    )

    const withHomeRoot = makeApp(true)
    const withHomeRes = runStaticQualityChecks(withHomeRoot, join(withHomeRoot, 'app'))
    expect(
      withHomeRes.errors.some((e) => e.includes('Frontend unit tests cover only 1 of 3')),
    ).toBe(true)
  })

  it('evaluates each query binding independently via AST for useQuery, useListQuery, generated resource hooks, aliases, shadowing, and QueryContent', () => {
    const appPkg = JSON.stringify({
      name: 'blog-app',
      dependencies: {
        '@molecule/app-react': '1.0.0',
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-ui-react': '1.0.0',
        '@molecule/app-query-react': '1.0.0',
        '@molecule/app-routing-react-router': '1.0.0',
      },
    })

    // 1. Positive fixtures: QueryContent with error + retry, detail page with missing + error,
    //    explicit branches (status, isError, error, derived, negated, switch, destructured, aliased),
    //    same-file helper delegation, useListQuery, generated hooks, and custom hook wrapper.
    const goodRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/resources/articles.ts': [
        "import { useQuery } from '@molecule/app-query-react'",
        "export function useArticles() { return useQuery({ key: ['a'], fetch: (signal) => fetch('/api/articles', { signal }) }) }",
        "export function useArticlesPage() { return useQuery({ key: ['ap'], fetch: (signal) => fetch('/api/articles', { signal }) }) }",
        "export function useArticle(slug: string | null) { return useQuery(slug ? { key: ['a', slug], fetch: (signal) => fetch('/api/articles/' + slug, { signal }) } : null) }",
        "export function useArticleTags() { return useQuery({ key: ['tags'], fetch: (signal) => fetch('/api/articles/tags', { signal }) }) }",
      ].join('\n'),
      'app/src/resources/comments.ts': [
        "import { useQuery } from '@molecule/app-query-react'",
        "export function useComments(t: string, id: string) { return useQuery({ key: ['c', t, id], fetch: (signal) => fetch('/api/comments', { signal }) }) }",
        "export function useCommentCount(t: string, id: string) { return useQuery({ key: ['cc', t, id], fetch: (signal) => fetch('/api/comments/count', { signal }) }) }",
      ].join('\n'),
      'app/src/pages/ArticlePage.tsx': [
        "import { useParams } from '@molecule/app-routing-react-router'",
        "import { QueryContent } from '@molecule/app-query-react'",
        "import { Alert, Button, LoadErrorBanner, Spinner } from '@molecule/app-ui-react'",
        "import { useArticle } from '../resources/articles.js'",
        'export function ArticlePage() {',
        '  const { slug } = useParams()',
        '  const articleQuery = useArticle(slug ?? null)',
        '  return (',
        '    <QueryContent',
        '      query={articleQuery}',
        '      pending={<Spinner />}',
        '      missing={<p>Article not found</p>}',
        '      error={(err) => (',
        '        <LoadErrorBanner message={err.message} onRetry={() => void articleQuery.refetch()} />',
        '      )}',
        '    >',
        '      {(article) => <article><h1>{String(article)}</h1><Alert /></article>}',
        '    </QueryContent>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/Editor.tsx': [
        "import { useParams } from '@molecule/app-routing-react-router'",
        "import { QueryContent as QC } from '@molecule/app-query-react'",
        "import { Alert, Button } from '@molecule/app-ui-react'",
        "import { useArticle } from '../resources/articles.js'",
        'export function Editor() {',
        '  const { slug } = useParams()',
        '  const existingQuery = useArticle(slug ?? null)',
        '  const active = existingQuery',
        '  const retryLoad = () => { void active.refetch() }',
        '  const renderErr = () => <Alert><Button onClick={retryLoad}>Retry</Button></Alert>',
        '  if (!slug) return <main>Create</main>',
        '  return (',
        '    <QC query={active} missing={<p>Not found</p>} error={renderErr}>',
        '      {(doc) => <main>{String(doc)}</main>}',
        '    </QC>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/ExplicitPatterns.tsx': [
        "import { useCallback } from 'react'",
        "import { useListQuery, useQuery } from '@molecule/app-query-react'",
        "import { useListRoute } from '@molecule/app-routing-react-router'",
        "import { Alert, Button } from '@molecule/app-ui-react'",
        "import { useArticlesPage, useArticleTags } from '../resources/articles.js'",
        "function useWrappedArticles() { return useQuery({ key: ['w'], fetch: (signal) => fetch('/api/w', { signal }) }) }",
        'function DelegatedQuery({ query }: { query: ReturnType<typeof useArticleTags> }) {',
        "  if (query.status === 'error') return <Alert><Button onClick={() => void query.refetch()}>Retry</Button></Alert>",
        '  return <div>{String(query.data)}</div>',
        '}',
        'export function ExplicitPatterns() {',
        '  const list = useListRoute({ pageSize: 20 })',
        '  const listQ = useListQuery(list, { viewer: "public" }, (_v, l) => ({ key: ["p", l.offset], fetch: (signal) => fetch("/api/p", { signal }) }))',
        '  const { status: pageStatus, refetch: retryPage } = useArticlesPage()',
        '  const tagsQ = useArticleTags()',
        '  const wrappedQ = useWrappedArticles()',
        '  const retryList = useCallback(() => { void listQ.refetch() }, [listQ])',
        '  const wrappedFailed = Boolean(wrappedQ.error)',
        "  if (pageStatus !== 'error') {",
        '    return (',
        '      <main>',
        "        {listQ.status === 'error' ? <Alert><Button onClick={retryList}>Retry</Button></Alert> : null}",
        '        {wrappedFailed && <Alert><Button onClick={() => void wrappedQ.refetch()}>Retry</Button></Alert>}',
        '        <DelegatedQuery query={tagsQ} />',
        '      </main>',
        '    )',
        '  }',
        '  return <Alert><Button onClick={() => void retryPage()}>Retry</Button></Alert>',
        '}',
      ].join('\n'),
      'app/src/components/Comments.tsx': [
        "import * as QR from '@molecule/app-query-react'",
        "import { Alert, Button } from '@molecule/app-ui-react'",
        "import { useCommentCount, useComments } from '../resources/comments.js'",
        'export function Comments({ id }: { id: string }) {',
        "  const commentsQuery = useComments('article', id)",
        "  const countQuery = useCommentCount('article', id)",
        "  if (commentsQuery.status === 'error' || countQuery.status === 'error') {",
        '    return (',
        '      <Alert>',
        '        <Button onClick={() => { void commentsQuery.refetch(); void countQuery.refetch() }}>Retry</Button>',
        '      </Alert>',
        '    )',
        '  }',
        '  return (',
        '    <QR.QueryContent query={commentsQuery} error={() => <Alert><Button onClick={commentsQuery.refetch}>Retry</Button></Alert>}>',
        '      {(rows) => <div>{String(rows)} ({String(countQuery.data)})</div>}',
        '    </QR.QueryContent>',
        '  )',
        '}',
      ].join('\n'),
    })

    const goodRes = runStaticQualityChecks(goodRoot, join(goodRoot, 'app'))
    const goodQueryErrs = goodRes.errors.filter(
      (e) =>
        e.includes('[query-error-state]') ||
        e.includes('[query-error-retry]') ||
        e.includes('distinguishing HTTP 404'),
    )
    expect(goodQueryErrs).toEqual([])
    expect(
      (goodRes.diagnostics ?? []).filter(
        (d) => d.ruleId === 'query-error-state' || d.ruleId === 'query-error-retry',
      ),
    ).toEqual([])

    // 2. Negative fixtures: bare QueryContent, missing retry, wrong query's refetch,
    //    unhandled secondary query, shadowing, sibling component isolation, conjunctive gate,
    //    unhandled useListQuery, and unhandled generated resource hook.
    const badRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/BareQueryContent.tsx': [
        "import { QueryContent } from '@molecule/app-query-react'",
        "import { useArticlesPage } from '../resources/articles.js'",
        'export function BareQueryContent() {',
        '  const articlesQuery = useArticlesPage()',
        '  const save = async () => { await articlesQuery.refetch() }',
        '  return <QueryContent query={articlesQuery}>{(p) => <button onClick={save}>{String(p)}</button>}</QueryContent>',
        '}',
      ].join('\n'),
      'app/src/pages/MissingRetry.tsx': [
        "import { QueryContent } from '@molecule/app-query-react'",
        "import { Alert } from '@molecule/app-ui-react'",
        "import { useArticles } from '../resources/articles.js'",
        'export function MissingRetry() {',
        '  const listQuery = useArticles()',
        '  const refreshAfterCreate = () => { void listQuery.refetch() }',
        '  return (',
        '    <QueryContent query={listQuery} error={(err) => <Alert>{err.message}</Alert>}>',
        '      {(rows) => <button onClick={refreshAfterCreate}>{String(rows)}</button>}',
        '    </QueryContent>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/SecondaryAndWrongRefetch.tsx': [
        "import { QueryContent } from '@molecule/app-query-react'",
        "import { Alert, Button } from '@molecule/app-ui-react'",
        "import { useCommentCount as useCount, useComments } from '../resources/comments.js'",
        "import * as articlesApi from '../resources/articles.js'",
        'export function SecondaryAndWrongRefetch({ id }: { id: string }) {',
        "  const commentsQuery = useComments('article', id)",
        "  const countQuery = useCount('article', id)",
        '  const articleQuery = articlesApi.useArticle(id)',
        '  return (',
        '    <main>',
        '      <QueryContent',
        '        query={commentsQuery}',
        '        error={() => <Alert><Button onClick={() => void commentsQuery.refetch()}>Retry</Button></Alert>}',
        '      >',
        '        {(rows) => <div>{String(rows)}</div>}',
        '      </QueryContent>',
        '      <QueryContent',
        '        query={articleQuery}',
        '        error={() => <Alert><Button onClick={() => void commentsQuery.refetch()}>Retry</Button></Alert>}',
        '      >',
        '        {(a) => <div>{String(a)}</div>}',
        '      </QueryContent>',
        '      <span>{String(countQuery.data)}</span>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/ShadowingAndGates.tsx': [
        "import { useListQuery, useQuery } from '@molecule/app-query-react'",
        "import { Alert, Button } from '@molecule/app-ui-react'",
        'const QueryContent = (_p: { query: unknown; error?: () => unknown; children?: unknown }) => null',
        'export function HandledComp() {',
        "  const q = useQuery({ key: ['ok'], fetch: (signal) => fetch('/api/ok', { signal }) })",
        "  if (q.status === 'error') return <Alert><Button onClick={() => void q.refetch()}>Retry</Button></Alert>",
        '  return <div>{String(q.data)}</div>',
        '}',
        'export function UnhandledSiblingAndShadow({ list }: { list: { canLoad: boolean; filters: Record<string, never>; pageSize: number; offset: number } }) {',
        "  const q = useQuery({ key: ['shadow'], fetch: (signal) => fetch('/api/s', { signal }) })",
        "  const { error, refetch } = useQuery({ key: ['catch'], fetch: (signal) => fetch('/api/c', { signal }) })",
        "  const listQ = useListQuery(list, { viewer: 'public' }, () => ({ key: ['l'], fetch: (signal) => fetch('/api/l', { signal }) }))",
        '  const fakeRender = (q: { status: string; refetch: () => void }) =>',
        "    q.status === 'error' ? <Button onClick={() => void q.refetch()}>Retry</Button> : null",
        '  try {',
        '    void fakeRender',
        '  } catch (error) {',
        '    if (error) return <Alert><Button onClick={() => void refetch()}>Retry</Button></Alert>',
        '  }',
        '  if (q.status === "error" && listQ.status === "error") {',
        '    return <Alert><Button onClick={() => { void q.refetch(); void listQ.refetch() }}>Retry</Button></Alert>',
        '  }',
        '  return <QueryContent query={q} error={() => <Alert><Button onClick={() => void q.refetch()}>Retry</Button></Alert>}>{String(error)}</QueryContent>',
        '}',
      ].join('\n'),
      'app/src/components/NullErrorUi.tsx': [
        "import { useQuery } from '@molecule/app-query-react'",
        'export function NullErrorUi() {',
        "  const q = useQuery({ key: ['n'], fetch: (signal) => fetch('/api/n', { signal }) })",
        "  if (q.status === 'error') { void q.refetch(); return null }",
        '  return <div>{String(q.data)}</div>',
        '}',
      ].join('\n'),
    })

    const badRes = runStaticQualityChecks(badRoot, join(badRoot, 'app'))
    // Bare QueryContent fails with query-error-state on articlesQuery at line 4
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BareQueryContent.tsx:4:') &&
          e.includes('[query-error-state]') &&
          e.includes('`articlesQuery`') &&
          e.includes('not a node_modules ESLint rule'),
      ),
    ).toBe(true)
    // Missing retry in QueryContent error callback fails with query-error-retry on listQuery at line 5
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('MissingRetry.tsx:5:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`listQuery`') &&
          e.includes('listQuery.refetch()'),
      ),
    ).toBe(true)
    // commentsQuery is handled, countQuery fails with query-error-state (line 7), articleQuery fails with query-error-retry (line 8) because it called commentsQuery.refetch()!
    expect(badRes.errors.some((e) => e.includes('`commentsQuery`'))).toBe(false)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('SecondaryAndWrongRefetch.tsx:7:') &&
          e.includes('[query-error-state]') &&
          e.includes('`countQuery`'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('SecondaryAndWrongRefetch.tsx:8:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`articleQuery`'),
      ),
    ).toBe(true)
    // Shadowing & sibling isolation: HandledComp (line 5) is clean; UnhandledSiblingAndShadow catches q (line 10), destructured catch-shadowed query (line 11), and listQ (line 12).
    expect(badRes.errors.some((e) => e.includes('ShadowingAndGates.tsx:5:'))).toBe(false)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('ShadowingAndGates.tsx:10:') &&
          e.includes('[query-error-state]') &&
          e.includes('`q`'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) => e.includes('ShadowingAndGates.tsx:11:') && e.includes('[query-error-state]'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('ShadowingAndGates.tsx:12:') &&
          e.includes('[query-error-state]') &&
          e.includes('`listQ`'),
      ),
    ).toBe(true)
    // Returning null on error fails even when q.refetch() is called
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('NullErrorUi.tsx:3:') &&
          e.includes('[query-error-state]') &&
          e.includes('`q`'),
      ),
    ).toBe(true)
    // Structured diagnostics are populated with source, ruleId, file, line, binding, remedy, remediationKey and zero em-dashes
    expect(badRes.diagnostics).toBeDefined()
    const queryErrorDiags = badRes.diagnostics!.filter((d) => d.severity === 'error')
    expect(queryErrorDiags.length).toBeGreaterThanOrEqual(7)
    for (const d of queryErrorDiags) {
      expect(d.source).toBe('molecule-static-quality')
      expect(['query-error-state', 'query-error-retry']).toContain(d.ruleId)
      expect(d.severity).toBe('error')
      expect(d.line).toBeGreaterThan(0)
      expect(d.remediationKey).toBeTruthy()
      expect(d.binding).toBeTruthy()
      expect(d.remedy).toBeTruthy()
      expect(d.message).not.toContain('\u2014')
      expect(d.remedy).not.toContain('\u2014')
    }
  })

  it('Wave 34 P0.4: recognizes verified QueryContent (err, retry) + LoadErrorBanner onRetry and per-form Form noValidate while keeping all negative controls strict', () => {
    const appPkg = JSON.stringify({
      name: 'billing-app',
      dependencies: {
        '@molecule/app-react': '1.0.0',
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-ui-react': '1.0.0',
        '@molecule/app-query-react': '1.0.0',
        '@molecule/app-routing-react-router': '1.0.0',
      },
    })

    // 1. Positive fixtures across unrelated product domain (invoices/billing):
    //    - QueryContent error={(err, retry) => <LoadErrorBanner message={...} onRetry={retry} />}
    //    - Extracted renderError(err, retry) helper & aliased/re-exported QueryContent/LoadErrorBanner
    //    - Explicit LoadErrorBanner with onRetry={query.refetch}
    //    - JS-validated <Form noValidate onFormSubmit={(data, meta) => ...}> alongside native <Form action="/search" method="get">
    const goodRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/components/shared-ui.ts': [
        "export { QueryContent as SafeQueryContent } from '@molecule/app-query-react'",
        "export { LoadErrorBanner as RetryBanner } from '@molecule/app-ui-react'",
      ].join('\n'),
      'app/src/pages/InvoicesPage.tsx': [
        "import { useState } from 'react'",
        "import { QueryContent, useQuery } from '@molecule/app-query-react'",
        "import { Form, FormField, Input, LoadErrorBanner } from '@molecule/app-ui-react'",
        "import { RetryBanner, SafeQueryContent } from '../components/shared-ui.js'",
        'export function InvoicesPage() {',
        "  const [skuError, setSkuError] = useState('')",
        "  const invoicesQuery = useQuery({ key: ['invoices'], fetch: (signal) => fetch('/api/invoices', { signal }) })",
        "  const summaryQuery = useQuery({ key: ['summary'], fetch: (signal) => fetch('/api/summary', { signal }) })",
        "  const directQuery = useQuery({ key: ['direct'], fetch: (signal) => fetch('/api/direct', { signal }) })",
        '  const renderSummaryError = (err: Error, retry?: () => Promise<unknown>) => (',
        '    <RetryBanner message={err.message} onRetry={retry} />',
        '  )',
        "  if (directQuery.status === 'error') {",
        '    return <LoadErrorBanner message="Direct failed" onRetry={directQuery.refetch} />',
        '  }',
        '  return (',
        '    <main>',
        '      <Form action="/invoices/search" method="get">',
        '        <Input name="q" required />',
        '      </Form>',
        '      <Form',
        '        noValidate',
        '        onFormSubmit={(data) => {',
        "          if (!String(data.sku ?? '').trim()) setSkuError('SKU is required')",
        '        }}',
        '      >',
        '        <FormField label="SKU" required error={skuError}>',
        '          <Input name="sku" required />',
        '        </FormField>',
        '      </Form>',
        '      <QueryContent',
        '        query={invoicesQuery}',
        '        pending={<p role="status">Loading...</p>}',
        '        error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}',
        '      >',
        '        {(rows) => <div>{String(rows)}</div>}',
        '      </QueryContent>',
        '      <SafeQueryContent query={summaryQuery} error={renderSummaryError}>',
        '        {(summary) => <div>{String(summary)}</div>}',
        '      </SafeQueryContent>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
    })
    const goodRes = runStaticQualityChecks(goodRoot, join(goodRoot, 'app'))
    const relevantGoodErrs = goodRes.errors.filter(
      (e) =>
        e.includes('[query-error-state]') ||
        e.includes('[query-error-retry]') ||
        e.includes("mixes JS validation with native HTML 'required'"),
    )
    expect(relevantGoodErrs).toEqual([])

    // 2. Negative controls:
    //    - LoadErrorBanner missing onRetry
    //    - LoadErrorBanner typo prop `retry={retry}` instead of `onRetry={retry}`
    //    - Passing `retry` to display prop `message={String(retry)}`
    //    - Stripped `{ data, status, error }` object literal omitting `refetch`
    //    - Wrong query's refetch inside LoadErrorBanner
    //    - Shadowed local QueryContent
    //    - `<Form noValidate={false} onFormSubmit={...}><Input required /></Form>`
    //    - Multi-form file where Form 1 has `noValidate` and Form 2 omits `noValidate`
    const badRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/BadRetries.tsx': [
        "import { QueryContent, useQuery } from '@molecule/app-query-react'",
        "import { LoadErrorBanner } from '@molecule/app-ui-react'",
        'export function BadRetries() {',
        "  const qMissingOnRetry = useQuery({ key: ['a'], fetch: (signal) => fetch('/a', { signal }) })",
        "  const qWrongProp = useQuery({ key: ['b'], fetch: (signal) => fetch('/b', { signal }) })",
        "  const qStringified = useQuery({ key: ['c'], fetch: (signal) => fetch('/c', { signal }) })",
        "  const qStripped = useQuery({ key: ['d'], fetch: (signal) => fetch('/d', { signal }) })",
        "  const qWrongRefetch = useQuery({ key: ['e'], fetch: (signal) => fetch('/e', { signal }) })",
        '  return (',
        '    <main>',
        '      <QueryContent query={qMissingOnRetry} error={(err, _retry) => <LoadErrorBanner message={err.message} />}>',
        '        {(x) => <div>{String(x)}</div>}',
        '      </QueryContent>',
        '      <QueryContent query={qWrongProp} error={(err, retry) => <LoadErrorBanner message={err.message} retry={retry} />}>',
        '        {(x) => <div>{String(x)}</div>}',
        '      </QueryContent>',
        '      <QueryContent query={qStringified} error={(_err, retry) => <LoadErrorBanner message={String(retry)} />}>',
        '        {(x) => <div>{String(x)}</div>}',
        '      </QueryContent>',
        '      <QueryContent',
        '        query={{ data: qStripped.data, status: qStripped.status, error: qStripped.error }}',
        '        error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}',
        '      >',
        '        {(x) => <div>{String(x)}</div>}',
        '      </QueryContent>',
        '      <QueryContent',
        '        query={qWrongRefetch}',
        '        error={(err) => <LoadErrorBanner message={err.message} onRetry={qMissingOnRetry.refetch} />}',
        '      >',
        '        {(x) => <div>{String(x)}</div>}',
        '      </QueryContent>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
      'app/src/pages/BadForms.tsx': [
        "import { useState } from 'react'",
        "import { Form, Input, Textarea } from '@molecule/app-ui-react'",
        'export function BadFormExplicitFalse() {',
        "  const [, setErr] = useState('')",
        '  return (',
        "    <Form noValidate={false} onFormSubmit={() => setErr('bad')}>",
        '      <Input name="sku" required />',
        '    </Form>',
        '  )',
        '}',
        'export function BadSecondForm() {',
        "  const [, setNoteErr] = useState('')",
        '  return (',
        '    <section>',
        "      <Form noValidate onFormSubmit={() => setNoteErr('')}>",
        '        <Input name="ok" required />',
        '      </Form>',
        "      <Form onFormSubmit={() => setNoteErr('missing')}>",
        '        <Textarea name="note" required />',
        '      </Form>',
        '    </section>',
        '  )',
        '}',
      ].join('\n'),
    })
    const badRes = runStaticQualityChecks(badRoot, join(badRoot, 'app'))

    // Every bad retry case fails with [query-error-retry] at its exact query declaration line
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadRetries.tsx:4:') &&
          e.includes('[query-error-retry]') &&
          e.includes('LoadErrorBanner') &&
          e.includes('qMissingOnRetry.refetch()'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadRetries.tsx:5:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`qWrongProp`'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadRetries.tsx:6:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`qStringified`'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadRetries.tsx:7:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`qStripped`'),
      ),
    ).toBe(true)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadRetries.tsx:8:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`qWrongRefetch`'),
      ),
    ).toBe(true)

    // Both bad forms are caught at the exact required control line (line 7 in BadFormExplicitFalse)
    expect(
      badRes.errors.some(
        (e) =>
          e.includes('BadForms.tsx:7:') &&
          e.includes("mixes JS validation with native HTML 'required'"),
      ),
    ).toBe(true)
    // Verify multi-form file independently catches Form 2 when Form 1 has noValidate
    const multiFormOnly = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/TwoForms.tsx': [
        "import { useState } from 'react'",
        "import { Form, Input, Textarea } from '@molecule/app-ui-react'",
        'export function TwoForms() {',
        "  const [, setNoteErr] = useState('')",
        '  return (',
        '    <section>',
        "      <Form noValidate onFormSubmit={() => setNoteErr('')}>",
        '        <Input name="ok" required />',
        '      </Form>',
        "      <Form onFormSubmit={() => setNoteErr('missing')}>",
        '        <Textarea name="note" required />',
        '      </Form>',
        '    </section>',
        '  )',
        '}',
      ].join('\n'),
    })
    const multiRes = runStaticQualityChecks(multiFormOnly, join(multiFormOnly, 'app'))
    expect(
      multiRes.errors.some(
        (e) =>
          e.includes('TwoForms.tsx:11:') &&
          e.includes("mixes JS validation with native HTML 'required'"),
      ),
    ).toBe(true)
    for (const err of [...badRes.errors, ...multiRes.errors]) {
      expect(err).not.toContain('\u2014')
    }
  })

  it('Wave 35 B3: reports clear secondary-query error diagnostic without em-dashes, accepts inline guard and QueryContent, and rejects cross-query retry', () => {
    const appPkg = JSON.stringify({
      name: 'catalog-app',
      dependencies: {
        '@molecule/app-react': '1.0.0',
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-ui-react': '1.0.0',
        '@molecule/app-query-react': '1.0.0',
      },
    })

    // 1. Secondary `tags` query unhandled beside handled `articles` query
    const unhandledRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/Feed.tsx': [
        "import { QueryContent, useQuery } from '@molecule/app-query-react'",
        "import { LoadErrorBanner } from '@molecule/app-ui-react'",
        'export function Feed() {',
        "  const articles = useQuery({ key: ['articles'], fetch: (signal) => fetch('/api/articles', { signal }) })",
        "  const tags = useQuery({ key: ['tags'], fetch: (signal) => fetch('/api/tags', { signal }) })",
        '  return (',
        '    <main>',
        '      <aside>{String(tags.data)}</aside>',
        '      <QueryContent query={articles} error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}>',
        '        {(items) => <div>{String(items)}</div>}',
        '      </QueryContent>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
    })
    const unhandledRes = runStaticQualityChecks(unhandledRoot, join(unhandledRoot, 'app'))
    const tagsErr = unhandledRes.errors.find((e) => e.includes('Feed.tsx:5:'))
    expect(tagsErr).toBeDefined()
    expect(tagsErr).toContain('Molecule static quality [query-error-state]:')
    expect(tagsErr).toContain(
      '`tags` can fail independently. Show an inline error with a retry calling `tags.refetch`. Keep the main content available.',
    )
    expect(tagsErr).not.toContain('\u2014')
    expect(unhandledRes.errors.some((e) => e.includes('`articles`'))).toBe(false)

    // 2. Retry wired to wrong query (`articles.refetch` inside `tags` error UI) MUST fail with query-error-retry
    const wrongRetryRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/Feed.tsx': [
        "import { QueryContent, useQuery } from '@molecule/app-query-react'",
        "import { Alert, Button, LoadErrorBanner } from '@molecule/app-ui-react'",
        'export function Feed() {',
        "  const articles = useQuery({ key: ['articles'], fetch: (signal) => fetch('/api/articles', { signal }) })",
        "  const tags = useQuery({ key: ['tags'], fetch: (signal) => fetch('/api/tags', { signal }) })",
        '  return (',
        '    <main>',
        "      {tags.status === 'error' && <Alert>Failed <Button onClick={() => void articles.refetch()}>Retry</Button></Alert>}",
        '      <QueryContent query={articles} error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}>',
        '        {(items) => <div>{String(items)}</div>}',
        '      </QueryContent>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
    })
    const wrongRetryRes = runStaticQualityChecks(wrongRetryRoot, join(wrongRetryRoot, 'app'))
    expect(
      wrongRetryRes.errors.some(
        (e) =>
          e.includes('Feed.tsx:5:') &&
          e.includes('[query-error-retry]') &&
          e.includes('`tags`') &&
          e.includes('`tags.refetch`'),
      ),
    ).toBe(true)

    // 3. Explicit inline guard OR QueryContent error handler with `tags.refetch` passes cleanly
    const handledRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/Feed.tsx': [
        "import { QueryContent, useQuery } from '@molecule/app-query-react'",
        "import { Alert, Button, LoadErrorBanner } from '@molecule/app-ui-react'",
        'export function Feed() {',
        "  const articles = useQuery({ key: ['articles'], fetch: (signal) => fetch('/api/articles', { signal }) })",
        "  const tags = useQuery({ key: ['tags'], fetch: (signal) => fetch('/api/tags', { signal }) })",
        "  const filters = useQuery({ key: ['filters'], fetch: (signal) => fetch('/api/filters', { signal }) })",
        '  return (',
        '    <main>',
        "      {tags.status === 'error' ? <Alert>Failed <Button onClick={() => void tags.refetch()}>Retry</Button></Alert> : <div>{String(tags.data)}</div>}",
        '      <QueryContent query={filters} error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}>',
        '        {(f) => <div>{String(f)}</div>}',
        '      </QueryContent>',
        '      <QueryContent query={articles} error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />}>',
        '        {(items) => <div>{String(items)}</div>}',
        '      </QueryContent>',
        '    </main>',
        '  )',
        '}',
      ].join('\n'),
    })
    const handledRes = runStaticQualityChecks(handledRoot, join(handledRoot, 'app'))
    expect(
      handledRes.errors.filter(
        (e) => e.includes('[query-error-state]') || e.includes('[query-error-retry]'),
      ),
    ).toEqual([])
  })

  it('Wave 35 B4: computes union of resolved domain page identities across rendered unit tests and Playwright E2E, normalizing params/queries and rejecting duplicates, incidental text, unrelated roots, and unverified clicks', () => {
    const appPkg = JSON.stringify({
      name: 'journal-app',
      scripts: { test: 'vitest run' },
      dependencies: {
        '@molecule/app-react': '1.0.0',
        '@molecule/app-ui': '1.0.0',
        '@molecule/app-routing-react-router': '1.0.0',
      },
    })
    const baseAppFiles: Record<string, string> = {
      'app/package.json': appPkg,
      'app/src/App.tsx': [
        "import { Home } from './pages/Home.js'",
        "import { ArticleDetail } from './pages/ArticleDetail.js'",
        "import { Editor } from './pages/Editor.js'",
        "import { Profile } from './pages/Profile.js'",
        "import { TagArchive } from './pages/TagArchive.js'",
        'export const routes = [',
        "  { path: '/', element: <Home /> },",
        "  { path: '/articles/:slug', element: <ArticleDetail /> },",
        "  { path: '/editor', element: <Editor /> },",
        "  { path: '/profile/:username', element: <Profile /> },",
        "  { path: '/tags/:tag', element: <TagArchive /> },",
        "  { path: '*', element: <div>404</div> },",
        ']',
        'export function App() { return <div /> }',
      ].join('\n'),
      'app/src/pages/Home.tsx': 'export const Home = () => <main>Home</main>\n',
      'app/src/pages/ArticleDetail.tsx':
        'export const ArticleDetail = () => <main>Article</main>\n',
      'app/src/pages/Editor.tsx': 'export const Editor = () => <main>Editor</main>\n',
      'app/src/pages/Profile.tsx': 'export const Profile = () => <main>Profile</main>\n',
      'app/src/pages/TagArchive.tsx': 'export const TagArchive = () => <main>Tag</main>\n',
    }

    // 1. Positive union across Vitest (1 imported component) + Playwright (1 click destination + 1 goto with query string) = 3 of 4 -> PASS!
    const unionRoot = makeWorkspace({
      ...baseAppFiles,
      'app/src/__tests__/profile.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it, expect } from 'vitest'",
        "import { Profile } from '../pages/Profile.js'",
        "it('renders profile', () => {",
        '  createRoot(document.body).render(<Profile />)',
        '  document.body.click()',
        '  expect(1).toBe(1)',
        '})',
      ].join('\n'),
      'e2e/blog.spec.ts': [
        "import { test, expect } from '@playwright/test'",
        "test('click-driven article and goto editor with query string', async ({ page }) => {",
        "  await page.goto('./')",
        "  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()",
        "  await page.getByRole('link', { name: 'Read post' }).click()",
        '  await expect(page).toHaveURL(/\\/articles\\/hello-world/)',
        "  await expect(page.getByRole('heading', { name: 'Hello World' })).toBeVisible()",
        "  await page.goto('/editor?draft=1&tab=body')",
        "  await expect(page.getByLabel('Title')).toBeVisible()",
        '})',
      ].join('\n'),
    })
    const unionRes = runStaticQualityChecks(unionRoot, join(unionRoot, 'app'))
    expect(unionRes.errors.some((e) => e.includes('[domain-page-coverage]'))).toBe(false)

    // 2. Negative controls: duplicate parameterized routes, query variations, incidental text,
    //    unused imports, unrelated root `/`, bare goto without assertion, click without URL,
    //    click without visible assertion, and catch-all URL regex MUST ALL fail!
    const badCoverageRoot = makeWorkspace({
      ...baseAppFiles,
      'app/src/__tests__/shallow.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it, expect } from 'vitest'",
        "import { ArticleDetail } from '../pages/ArticleDetail.js'",
        "import { Profile } from '../pages/Profile.js'",
        "it('incidental mention of Editor TagArchive Profile without rendering them', () => {",
        '  createRoot(document.body).render(<ArticleDetail />)',
        '  document.body.click()',
        '  expect(Profile).toBeDefined()',
        "  expect('Editor TagArchive').toContain('Editor')",
        '})',
      ].join('\n'),
      'e2e/weak.spec.ts': [
        "import { test, expect } from '@playwright/test'",
        "test('weak e2e with duplicates, root, unverified clicks, and bare goto', async ({ page }) => {",
        "  await page.goto('./')",
        "  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()",
        // Duplicate routes resolving to same ArticleDetail identity (already covered in unit test!)
        "  await page.goto('/articles/post-one?tab=comments')",
        "  await expect(page.getByRole('heading', { name: 'Post One' })).toBeVisible()",
        "  await page.goto('/articles/post-two?tab=meta')",
        "  await expect(page.getByRole('heading', { name: 'Post Two' })).toBeVisible()",
        // Click + heading with NO URL assertion (unverified click!)
        "  await page.getByRole('link', { name: 'Write' }).click()",
        "  await expect(page.getByRole('heading', { name: 'Editor' })).toBeVisible()",
        // Click + URL with NO visible assertion (unverified click!)
        "  await page.getByRole('link', { name: 'Tags' }).click()",
        "  await expect(page).toHaveURL('/tags/typescript')",
        // Click + catch-all regex (rejected!)
        "  await page.getByRole('link', { name: 'Any' }).click()",
        '  await expect(page).toHaveURL(/.*/)',
        "  await expect(page.getByRole('heading')).toBeVisible()",
        // Bare goto with NO rendered assertion (rejected!)
        "  await page.goto('/profile/alice')",
        '})',
      ].join('\n'),
    })
    const badCovRes = runStaticQualityChecks(badCoverageRoot, join(badCoverageRoot, 'app'))
    const covErr = badCovRes.errors.find((e) => e.includes('[domain-page-coverage]'))
    expect(covErr).toBeDefined()
    expect(covErr).toContain('cover only 1 of 4 domain pages')
    expect(covErr).toContain('/editor (pages/Editor.tsx)')
    expect(covErr).toContain('/profile/:username (pages/Profile.tsx)')
    expect(covErr).toContain('/tags/:tag (pages/TagArchive.tsx)')
    expect(covErr).not.toContain('ArticleDetail')
    expect(covErr).not.toContain('\u2014')
    const covDiag = badCovRes.diagnostics?.find((d) => d.ruleId === 'domain-page-coverage')
    expect(covDiag).toBeDefined()
    expect(covDiag?.remediationKey).toBe('domain-page-coverage')

    // 3. Fallback without explicit App.tsx route table: `/bookings` resolves to `Bookings.tsx`
    //    and `/bookings/1` resolves to `BookingDetail.tsx` (distinct identities, no plural stem collision).
    const fallbackRoot = makeWorkspace({
      'app/package.json': appPkg,
      'app/src/pages/Home.tsx': 'export const Home = () => <main>Home</main>\n',
      'app/src/pages/BookingDetail.tsx': 'export const BookingDetail = () => <main>Detail</main>\n',
      'app/src/pages/Bookings.tsx': 'export const Bookings = () => <main>Bookings</main>\n',
      'app/src/pages/Calendar.tsx': 'export const Calendar = () => <main>Calendar</main>\n',
      'app/src/pages/Settings.tsx': 'export const Settings = () => <main>Settings</main>\n',
      'app/src/App.tsx': 'export function App() { return <main>App</main> }\n',
      'app/src/__tests__/routes.test.tsx': [
        "import { createRoot } from 'react-dom/client'",
        "import { it, expect } from 'vitest'",
        "import { MemoryRouter } from '@molecule/app-routing-react-router'",
        "import { App } from '../App.js'",
        'function renderRoute(path: string) {',
        '  createRoot(document.body).render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)',
        '}',
        "it('covers bookings list, booking detail, and calendar', () => {",
        "  renderRoute('/bookings')",
        "  renderRoute('/bookings/1')",
        "  renderRoute('/calendar')",
        '  document.body.click()',
        '  expect(1).toBe(1)',
        '})',
      ].join('\n'),
    })
    const fallbackRes = runStaticQualityChecks(fallbackRoot, join(fallbackRoot, 'app'))
    expect(fallbackRes.errors.some((e) => e.includes('[domain-page-coverage]'))).toBe(false)
  })

  it('Wave 35 B5: eliminates unused-bond vs missing-provider ping-pong via AST binding resolution and declarative per-export metadata across Molecule core packages', () => {
    const baseDeps = {
      '@molecule/api-bond': '1.0.0',
      express: '5.0.0',
      zod: '4.0.0',
      '@molecule/api-text-provenance': '1.0.0',
      '@molecule/api-text-provenance-overlap': '1.0.0',
    }
    const baseNoBondDeps = {
      '@molecule/api-bond': '1.0.0',
      express: '5.0.0',
      zod: '4.0.0',
      '@molecule/api-text-provenance': '1.0.0',
    }

    // 1. Precomputed attribution + pure projection helper (x0 real pattern) with unused bond installed:
    //    Step A: Check 1 safely recommends removing `@molecule/api-text-provenance-overlap`.
    //    Step B: After removing the bond, Check 2 emits ZERO missing-provider warnings!
    const precomputedFiles = {
      'api/src/lib/prov-barrel.ts':
        "export { createPublishedProvenance as buildProv, projectAuxiliarySpans } from '@molecule/api-text-provenance'\n",
      'api/src/provenance.ts': [
        "import { buildProv, projectAuxiliarySpans } from './lib/prov-barrel.js'",
        'export function publish(paragraphs: string[], precomputed: { paragraphs: never[]; words: number; aiWords: number; aiShare: number; prompts: string[] }) {',
        '  const baseOpts = { attribution: precomputed }',
        '  const dto = buildProv({ ...baseOpts, paragraphs, sessions: [] })',
        '  return projectAuxiliarySpans(dto)',
        '}',
      ].join('\n'),
    }
    const step1Root = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseDeps }),
      ...precomputedFiles,
    })
    const step1Res = runStaticQualityChecks(step1Root, join(step1Root, 'api'))
    expect(
      step1Res.warnings.some(
        (w) =>
          w.includes('Unused @molecule/* package(s)') &&
          w.includes('@molecule/api-text-provenance-overlap'),
      ),
    ).toBe(true)
    expect(step1Res.warnings.some((w) => w.includes('installed without a provider bond'))).toBe(
      false,
    )
    expect(findUnusedMoleculePackages(join(step1Root, 'api'))).toContain(
      '@molecule/api-text-provenance-overlap',
    )

    // Step B: remove `@molecule/api-text-provenance-overlap` and re-check -> ZERO provenance warnings!
    writeFileSync(
      join(step1Root, 'api', 'package.json'),
      JSON.stringify({ name: 'editorial-site', dependencies: baseNoBondDeps }),
    )
    const step2Res = runStaticQualityChecks(step1Root, join(step1Root, 'api'))
    expect(step2Res.warnings.filter((w) => w.includes('text-provenance'))).toEqual([])

    // 2. Global consumer (`attributeText`) with unwired bond installed:
    //    CRITICAL INVARIANT: MUST NOT recommend `mlcl remove @molecule/api-text-provenance-overlap`;
    //    MUST recommend wiring it (`unwired-provider-bond`)!
    const globalConsumerRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseDeps }),
      'api/src/provenance.ts': [
        "import { attributeText } from '@molecule/api-text-provenance'",
        'export const run = (paragraphs: string[]) => attributeText({ paragraphs, sessions: [] })',
      ].join('\n'),
    })
    const globalRes = runStaticQualityChecks(globalConsumerRoot, join(globalConsumerRoot, 'api'))
    expect(
      globalRes.warnings.some(
        (w) =>
          w.includes('Unused @molecule/*') && w.includes('@molecule/api-text-provenance-overlap'),
      ),
    ).toBe(false)
    expect(
      globalRes.warnings.some(
        (w) =>
          w.includes('Provider bond @molecule/api-text-provenance-overlap is installed') &&
          w.includes('instead of removing it'),
      ),
    ).toBe(true)
    expect(
      globalRes.diagnostics?.some(
        (d) =>
          d.ruleId === 'unwired-provider-bond' &&
          d.severity === 'warning' &&
          d.binding === '@molecule/api-text-provenance-overlap',
      ),
    ).toBe(true)
    expect(findUnusedMoleculePackages(join(globalConsumerRoot, 'api'))).not.toContain(
      '@molecule/api-text-provenance-overlap',
    )
    expect(
      analyzeUnusedMoleculePackages(join(globalConsumerRoot, 'api')).unwiredNeededBonds,
    ).toEqual([
      expect.objectContaining({
        bond: '@molecule/api-text-provenance-overlap',
        core: '@molecule/api-text-provenance',
        reason: 'requires-global',
      }),
    ])

    // 3. Unresolved dynamic options (`createPublishedProvenance(dynamicInput)`) with unwired bond:
    //    MUST preserve the bond (NOT mark unused) and advise explicit wiring!
    const dynamicRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseDeps }),
      'api/src/provenance.ts': [
        "import * as prov from '@molecule/api-text-provenance'",
        'export const run = (input: Parameters<typeof prov.createPublishedProvenance>[0]) => prov.createPublishedProvenance(input)',
      ].join('\n'),
    })
    const dynRes = runStaticQualityChecks(dynamicRoot, join(dynamicRoot, 'api'))
    expect(
      dynRes.warnings.some(
        (w) =>
          w.includes('Unused @molecule/*') && w.includes('@molecule/api-text-provenance-overlap'),
      ),
    ).toBe(false)
    expect(
      dynRes.warnings.some(
        (w) =>
          w.includes('@molecule/api-text-provenance-overlap') &&
          w.includes('preserved instead of marked unused'),
      ),
    ).toBe(true)

    // 4. Value-syntax import used ONLY in type position requires NO provider!
    const typeRefOnlyRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseNoBondDeps }),
      'api/src/types.ts': [
        "import { PublishedProvenance } from '@molecule/api-text-provenance'",
        'export function identity(p: PublishedProvenance): PublishedProvenance { return p }',
      ].join('\n'),
    })
    const typeRefRes = runStaticQualityChecks(typeRefOnlyRoot, join(typeRefOnlyRoot, 'api'))
    expect(typeRefRes.warnings.filter((w) => w.includes('text-provenance'))).toEqual([])

    // 5. Shadowed `setProvider` parameter MUST NOT satisfy the core!
    const shadowedRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseNoBondDeps }),
      'api/src/provenance.ts': [
        "import { attributeText, setProvider } from '@molecule/api-text-provenance'",
        'export function decoy(setProvider: (x: unknown) => void) { setProvider({ fake: true }) }',
        'export const run = (paragraphs: string[]) => attributeText({ paragraphs, sessions: [] })',
        'void setProvider',
      ].join('\n'),
    })
    const shadowedRes = runStaticQualityChecks(shadowedRoot, join(shadowedRoot, 'api'))
    expect(
      shadowedRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 6. Mixed usage (one precomputed call + one uninjected call) MUST still require provider!
    const mixedPrecompRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'editorial-site', dependencies: baseNoBondDeps }),
      'api/src/provenance.ts': [
        "import { createPublishedProvenance } from '@molecule/api-text-provenance'",
        'export const ok = (p: string[], attribution: unknown) => createPublishedProvenance({ paragraphs: p, attribution: attribution as never })',
        'export const bad = (p: string[]) => createPublishedProvenance({ paragraphs: p, sessions: [] })',
      ].join('\n'),
    })
    const mixedPrecompRes = runStaticQualityChecks(mixedPrecompRoot, join(mixedPrecompRoot, 'api'))
    expect(
      mixedPrecompRes.warnings.some((w) =>
        w.includes(
          'Core package @molecule/api-text-provenance is installed without a provider bond',
        ),
      ),
    ).toBe(true)

    // 7. Unrelated non-benchmark cores (`@molecule/api-ai-summarization` pure `countWords` + direct
    //    `summarizeStrict(..., { provider })` and `@molecule/api-directions` pure `encodePolyline`)
    const unrelatedPureRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'logistics-api',
        dependencies: {
          '@molecule/api-bond': '1.0.0',
          express: '5.0.0',
          zod: '4.0.0',
          '@molecule/api-ai-summarization': '1.0.0',
          '@molecule/api-directions': '1.0.0',
        },
      }),
      'api/src/helpers.ts': [
        "import { countWords, summarizeStrict } from '@molecule/api-ai-summarization'",
        "import { encodePolyline } from '@molecule/api-directions'",
        'const localSummarizer = { summarize: async () => ({ summary: "ok." }) }',
        'export const stats = (t: string) => countWords(t)',
        'export const line = (pts: Array<{ lat: number; lng: number }>) => encodePolyline(pts)',
        'export const sum = (text: string) => summarizeStrict({ text }, { provider: localSummarizer as never })',
      ].join('\n'),
    })
    const unrelatedPureRes = runStaticQualityChecks(
      unrelatedPureRoot,
      join(unrelatedPureRoot, 'api'),
    )
    expect(unrelatedPureRes.warnings.filter((w) => w.includes('provider bond'))).toEqual([])

    // 8. Unrelated core `@molecule/api-search` global consumer with unwired `@molecule/api-search-sqlite`
    //    MUST preserve the bond and emit `unwired-provider-bond`!
    const unrelatedGlobalRoot = makeWorkspace({
      'api/package.json': JSON.stringify({
        name: 'logistics-api',
        dependencies: {
          '@molecule/api-bond': '1.0.0',
          express: '5.0.0',
          zod: '4.0.0',
          '@molecule/api-search': '1.0.0',
          '@molecule/api-search-sqlite': '1.0.0',
        },
      }),
      'api/src/search.ts': [
        "import { search } from '@molecule/api-search'",
        "export const find = (q: string) => search('items', { query: q })",
      ].join('\n'),
    })
    const unrelatedGlobalRes = runStaticQualityChecks(
      unrelatedGlobalRoot,
      join(unrelatedGlobalRoot, 'api'),
    )
    expect(
      unrelatedGlobalRes.warnings.some(
        (w) => w.includes('Unused @molecule/*') && w.includes('@molecule/api-search-sqlite'),
      ),
    ).toBe(false)
    expect(
      unrelatedGlobalRes.warnings.some(
        (w) =>
          w.includes(
            'Provider bond @molecule/api-search-sqlite is installed for @molecule/api-search',
          ) && w.includes('instead of removing it'),
      ),
    ).toBe(true)
  })

  it('Wave 37-09 + W37-03: classifies search/form diagnostics distinctly and inspects routes.tsx and navigation.ts extension points', () => {
    // 1. Exact classification of search-landmark, search-keystroke-filter, form-trim-validation,
    //    form-submit-wrapper, and tightened form-novalidate.
    expect(
      classifyStaticQualityRule(
        'Search form omits role="search" or <Input type="search">: use <Form role="search" ...> and <Input type="search" ...> for accessible search landmarks.',
      ).ruleId,
    ).toBe('search-landmark')
    expect(
      classifyStaticQualityRule(
        'Do not call setFilters({ q/search/query }) on every keystroke inside onChange: bind search input to local state synced with URL filters and submit via <Form role="search" onFormSubmit={...}>.',
      ).ruleId,
    ).toBe('search-keystroke-filter')
    expect(
      classifyStaticQualityRule(
        "Create/edit form submits text fields without client-side .trim() validation: trim and validate required inputs before POST/PUT/PATCH and show inline field errors using <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react'.",
      ).ruleId,
    ).toBe('form-trim-validation')
    expect(
      classifyStaticQualityRule(
        'Page has interactive inputs submitted via <Button type="button" onClick> without <Form>/<form>: wrap inputs in <Form noValidate onFormSubmit={...}>.',
      ).ruleId,
    ).toBe('form-submit-wrapper')
    expect(
      classifyStaticQualityRule(
        "Form mixes JS validation with native HTML 'required' without noValidate: use <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react' (or remove HTML 'required') instead of a raw <form>.",
      ).ruleId,
    ).toBe('form-novalidate')

    // End-to-end check: search form missing role="search" emits search-landmark (never form-novalidate),
    // while real native required without noValidate still emits form-novalidate.
    const formDiagRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
        },
      }),
      'app/src/App.tsx':
        "export const routes = [{ path: '/', element: null }, { path: '*', element: null }]\n",
      'app/src/pages/Search.tsx': [
        "import { Form, Input } from '@molecule/app-ui-react'",
        'export function Search() {',
        '  return <Form onFormSubmit={() => {}}><Input name="q" placeholder="Search articles" /></Form>',
        '}',
      ].join('\n'),
      'app/src/pages/Editor.tsx': [
        "import { useState } from 'react'",
        "import { Form, Input } from '@molecule/app-ui-react'",
        'export function Editor() {',
        "  const [err, setErr] = useState('')",
        '  return <Form onFormSubmit={() => setErr("Required")}><Input required name="title" />{err}</Form>',
        '}',
      ].join('\n'),
    })
    const formDiagRes = runStaticQualityChecks(formDiagRoot, join(formDiagRoot, 'app'))
    const searchDiag = formDiagRes.diagnostics?.find((d) => d.file.endsWith('Search.tsx'))
    expect(searchDiag?.ruleId).toBe('search-landmark')
    expect(searchDiag?.ruleId).not.toBe('form-novalidate')
    const noValidateDiag = formDiagRes.diagnostics?.find(
      (d) => d.file.endsWith('Editor.tsx') && d.ruleId === 'form-novalidate',
    )
    expect(noValidateDiag).toBeDefined()

    // 2. Typed extension points: routes in routes.tsx + nav links in navigation.ts pass cleanly.
    const cleanExtRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'blog-api', dependencies: { express: '5.0.0' } }),
      'api/src/handlers/articles.ts':
        "export function mount(router: { get: (p: string, h: () => void) => void }) { router.get('/', () => {}) }\n",
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-header-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
        },
      }),
      'app/src/routes.tsx': [
        "import { Home } from './pages/Home.js'",
        "import { Articles } from './pages/Articles.js'",
        "import { Editor } from './pages/Editor.js'",
        'export const appRoutes = [',
        "  { path: '/', access: 'public', element: <Home /> },",
        "  { path: '/articles', access: 'public', element: <Articles /> },",
        "  { path: '/editor', access: 'private', element: <Editor /> },",
        ']',
      ].join('\n'),
      'app/src/App.tsx': [
        "import { appRoutes } from './routes.js'",
        "export const routes = [...appRoutes, { path: '*', access: 'public', element: null }]",
      ].join('\n'),
      'app/src/navigation.ts': [
        'export function getAppNavigation(pathname: string) {',
        '  return {',
        "    label: 'Primary navigation',",
        '    links: {',
        "      '/': { children: 'Home', 'aria-current': pathname === '/' ? 'page' : undefined },",
        "      '/articles': { children: 'Articles', 'aria-current': pathname === '/articles' ? 'page' : undefined },",
        '    },',
        "    extraAuthPaths: ['/login', '/signup'],",
        '  }',
        '}',
      ].join('\n'),
      'app/src/components/Header.tsx': [
        "import { AppHeader } from '@molecule/app-header-react'",
        "import { getAppNavigation } from '../navigation.js'",
        "import { UserMenu } from './UserMenu.js'",
        'export function Header() {',
        "  return <AppHeader appName='Blog' navigation={getAppNavigation('/')} userMenu={<UserMenu />} />",
        '}',
      ].join('\n'),
      'app/src/components/UserMenu.tsx': 'export function UserMenu() { return null }\n',
      'app/src/pages/Home.tsx': 'export function Home() { return <main>Home</main> }\n',
      'app/src/pages/Articles.tsx': 'export function Articles() { return <main>Articles</main> }\n',
      'app/src/pages/Editor.tsx': 'export function Editor() { return <main>Editor</main> }\n',
      'app/src/theme.css':
        ':root { --color-bg: #fff; }\n[data-mol-mode="dark"] { --color-bg: #111; }\n',
    })
    const cleanExtRes = runStaticQualityChecks(cleanExtRoot, join(cleanExtRoot, 'app'))
    expect(cleanExtRes.errors).toEqual([])

    // 3. Extension-point counterexamples: missing 404 across App+routes, private root in routes.tsx,
    //    duplicate /login link in navigation.ts, and themeToggle: null in navigation.ts are all caught!
    const badExtRoot = makeWorkspace({
      'api/package.json': JSON.stringify({ name: 'blog-api', dependencies: { express: '5.0.0' } }),
      'api/src/handlers/articles.ts':
        "export function mount(router: { get: (p: string, h: () => void) => void }) { router.get('/', () => {}) }\n",
      'app/package.json': JSON.stringify({
        name: 'blog-app',
        dependencies: {
          '@molecule/app-react': '1.0.0',
          '@molecule/app-header-react': '1.0.0',
          '@molecule/app-ui': '1.0.0',
          '@molecule/app-ui-react': '1.0.0',
        },
      }),
      'app/src/routes.tsx': [
        "import { Home } from './pages/Home.js'",
        "import { Articles } from './pages/Articles.js'",
        "import { Editor } from './pages/Editor.js'",
        'export const appRoutes = [',
        "  { path: '/', access: 'private', element: <Home /> },",
        "  { path: '/articles', access: 'public', element: <Articles /> },",
        "  { path: '/editor', access: 'private', element: <Editor /> },",
        ']',
      ].join('\n'),
      'app/src/App.tsx': [
        "import { appRoutes } from './routes.js'",
        'export const routes = [...appRoutes]',
      ].join('\n'),
      'app/src/navigation.ts': [
        'export function getAppNavigation() {',
        '  return {',
        "    label: 'Primary navigation',",
        '    items: [',
        "      { to: '/', label: 'Home' },",
        "      { to: '/login', label: 'Log in' },",
        '    ],',
        '    themeToggle: null,',
        '  }',
        '}',
      ].join('\n'),
      'app/src/components/Header.tsx': [
        "import { AppHeader } from '@molecule/app-header-react'",
        "import { getAppNavigation } from '../navigation.js'",
        "import { UserMenu } from './UserMenu.js'",
        'export function Header() {',
        "  return <AppHeader appName='Blog' navigation={getAppNavigation()} userMenu={<UserMenu />} />",
        '}',
      ].join('\n'),
      'app/src/components/UserMenu.tsx': 'export function UserMenu() { return null }\n',
      'app/src/pages/Home.tsx': 'export function Home() { return <main>Home</main> }\n',
      'app/src/pages/Articles.tsx': 'export function Articles() { return <main>Articles</main> }\n',
      'app/src/pages/Editor.tsx': 'export function Editor() { return <main>Editor</main> }\n',
      'app/src/theme.css':
        ':root { --color-bg: #fff; }\n[data-mol-mode="dark"] { --color-bg: #111; }\n',
    })
    const badExtRes = runStaticQualityChecks(badExtRoot, join(badExtRoot, 'app'))
    expect(badExtRes.diagnostics?.some((d) => d.ruleId === 'missing-404-route')).toBe(true)
    expect(
      badExtRes.diagnostics?.some(
        (d) =>
          d.file.endsWith('routes.tsx') &&
          d.message.includes("marks path: '/' as access: 'private'"),
      ),
    ).toBe(true)
    expect(
      badExtRes.diagnostics?.some(
        (d) => d.file.endsWith('navigation.ts') && d.ruleId === 'header-duplicate-auth-links',
      ),
    ).toBe(true)
    expect(
      badExtRes.diagnostics?.some(
        (d) => d.file.endsWith('navigation.ts') && d.ruleId === 'theme-toggle',
      ),
    ).toBe(true)
    expect(badExtRes.diagnostics?.some((d) => d.ruleId === 'header-aria-current')).toBe(true)

    // Parity with IDE check-quality-script.ts: `routes.ts` (without `routes.tsx`) is also checked.
    const routesTsRoot = makeWorkspace({
      'app/package.json': JSON.stringify({
        name: 'routes-ts-app',
        dependencies: { '@molecule/app-ui': '1.0.0', '@molecule/app-react': '5.0.0' },
      }),
      'app/src/routes.ts': [
        'export const routes = [',
        "  { path: '/', access: 'public' },",
        "  { path: '/about', access: 'public' },",
        ']',
      ].join('\n'),
    })
    const routesTsRes = runStaticQualityChecks(routesTsRoot, join(routesTsRoot, 'app'))
    expect(routesTsRes.diagnostics?.some((d) => d.ruleId === 'missing-404-route')).toBe(true)
  })

  it('emits zero em-dashes across check-quality.ts diagnostics', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'check-quality.ts'), 'utf8')
    expect(src).not.toContain('\u2014')
  })
})
