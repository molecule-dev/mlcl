import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { runCheckLocal } from '../check.js'
import { runStaticQualityChecks } from '../check-quality.js'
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
        "import { createRoot } from 'react-dom/client'\nimport { expect, it } from 'vitest'\nit('renders', async () => {\n  const root = createRoot(document.createElement('div'))\n  root.unmount()\n  expect(1).toBe(1)\n})\n",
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
    expect(appRes.errors.some((m) => m.includes('Hardcoded limit=50/100 without Pagination'))).toBe(
      true,
    )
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
        "import { createRoot } from 'react-dom/client'\nexport function mount() { return createRoot(document.createElement('div')) }\n",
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

  it('logs req.path instead of req.originalUrl in server.ts.tpl so query strings are not logged', () => {
    const tpl = readFileSync(
      new URL('../../../templates/api/server.ts.tpl', import.meta.url),
      'utf8',
    )
    expect(tpl).toContain('path: req.path,')
    expect(tpl).not.toContain('path: req.originalUrl,')
  })
})
