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
        "import { expect, it } from 'vitest'\nit('renders', async () => {\n  await Promise.resolve()\n  expect(1).toBe(1)\n})\n",
    })

    expect(runStaticQualityChecks(root, join(root, 'api'))).toEqual({ errors: [], warnings: [] })
    expect(runStaticQualityChecks(root, join(root, 'app'))).toEqual({ errors: [], warnings: [] })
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
