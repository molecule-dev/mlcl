import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { builtinModules, createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { createApiProject } from '../scaffold.js'

const require = createRequire(import.meta.url)
const NODE_BUILTINS = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, '')]))
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

/** Recursively list all `.js` / `.mjs` / `.cjs` files emitted under `dir`. */
function collectJsFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectJsFiles(full))
    else if (/\.[cm]?js$/.test(entry.name)) out.push(full)
  }
  return out
}

function toPackageName(specifier: string): string | null {
  if (
    !specifier ||
    specifier.startsWith('.') ||
    specifier.startsWith('/') ||
    specifier.startsWith('node:')
  ) {
    return null
  }
  const pkg = specifier.startsWith('@')
    ? specifier.split('/').slice(0, 2).join('/')
    : specifier.split('/')[0]!
  if (!pkg || NODE_BUILTINS.has(pkg)) return null
  return pkg
}

/**
 * Extract bare npm package names referenced by static imports, re-exports,
 * eager `import('...')`, and `require('...')` using the TypeScript parser AST
 * (skipping guarded `import()` inside `try { ... } catch` blocks).
 */
function barePackageImportsAst(filePath: string, source: string): string[] {
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS)
  const specs = new Set<string>()
  const add = (spec: string): void => {
    const pkg = toPackageName(spec)
    if (pkg) specs.add(pkg)
  }
  const visit = (node: ts.Node, inTryCatch: boolean): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      add(node.moduleSpecifier.text)
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      add(node.moduleSpecifier.text)
    } else if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const firstArg = node.arguments[0]!
      if (ts.isStringLiteralLike(firstArg)) {
        const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword
        const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require'
        if ((isDynamicImport && !inTryCatch) || (isRequire && !inTryCatch)) {
          add(firstArg.text)
        }
      }
    }
    if (ts.isTryStatement(node)) {
      visit(node.tryBlock, Boolean(node.catchClause))
      if (node.catchClause) visit(node.catchClause, inTryCatch)
      if (node.finallyBlock) visit(node.finallyBlock, inTryCatch)
      return
    }
    ts.forEachChild(node, (child) => visit(child, inTryCatch))
  }
  visit(sf, false)
  return [...specs]
}

/**
 * Tier 1 production-artifact import gate: verify that every bare package imported
 * by any file emitted into `dist/` is declared in `package.json` `dependencies`
 * (never only in `devDependencies`), mirroring the `--omit=dev` production stage check.
 */
function findDevOnlyDistImports(apiDir: string): Array<{ file: string; pkg: string }> {
  const manifest = JSON.parse(readFileSync(join(apiDir, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  const runtimeDeps = new Set(Object.keys(manifest.dependencies ?? {}))
  const violations: Array<{ file: string; pkg: string }> = []
  for (const file of collectJsFiles(join(apiDir, 'dist'))) {
    const src = readFileSync(file, 'utf8')
    for (const pkg of barePackageImportsAst(file, src)) {
      if (!runtimeDeps.has(pkg)) {
        violations.push({ file: relative(apiDir, file), pkg })
      }
    }
  }
  return violations
}

describe('Tier 1 production artifact --omit=dev dist-import gate', () => {
  it('cleans stale dist artifacts, excludes test-utils/tests from api/dist, keeps full typecheck on tests, and catches runtime leaks', async () => {
    const dir = makeTempDir('mlcl-prod-dist-gate-')
    await createApiProject(dir, 'canary-api')

    // Add a real unit test under src/__tests__/ importing vitest + testServer to mirror a real app.
    mkdirSync(join(dir, 'src', '__tests__'), { recursive: true })
    const smokeTestPath = join(dir, 'src', '__tests__', 'smoke.test.ts')
    const validSmokeTest = [
      "import { describe, expect, it } from 'vitest'",
      "import { startTestApi } from '../test-utils/testServer.js'",
      "describe('smoke', () => { it('ref', () => { expect(typeof startTestApi).toBe('function') }) })",
      '',
    ].join('\n')
    writeFileSync(smokeTestPath, validSmokeTest)

    const validServer =
      "import { createServer } from 'node:http'\nimport express from 'express'\nexport async function create(_port?: number) { return createServer(express()) }\n"
    writeFileSync(join(dir, 'src', 'server.ts'), validServer)
    writeFileSync(join(dir, 'src', 'App', 'router.ts'), 'export const router = {}\n')
    writeFileSync(join(dir, 'src', 'bonds', 'index.ts'), 'export async function setup() {}\n')

    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(pkg.scripts.build).toContain('tsc -p tsconfig.build.json')
    expect(pkg.scripts.typecheck).toBe('tsc --noEmit')
    expect(existsSync(join(dir, 'tsconfig.build.json'))).toBe(true)
    expect(pkg.devDependencies['@molecule/api-testing']).toBeTruthy()
    expect(pkg.dependencies['@molecule/api-testing']).toBeUndefined()

    // Build an isolated node_modules inside `dir` (works both in monorepo and standalone mlcl CI).
    const workspaceNodeModules = dirname(dirname(require.resolve('typescript/package.json')))
    const localNm = join(dir, 'node_modules')
    mkdirSync(join(localNm, '@molecule'), { recursive: true })
    mkdirSync(join(localNm, '@types'), { recursive: true })
    mkdirSync(join(localNm, '.bin'), { recursive: true })
    const forceStubs = process.env.MLCL_TEST_STATIC_STUBS === '1'
    const linkOrStub = (pkgName: string, stubDts?: string): void => {
      const src = join(workspaceNodeModules, pkgName)
      const dest = join(localNm, pkgName)
      if (!forceStubs && existsSync(src)) {
        symlinkSync(src, dest)
        return
      }
      if (!stubDts) {
        if (existsSync(src)) symlinkSync(src, dest)
        return
      }
      mkdirSync(dest, { recursive: true })
      writeFileSync(
        join(dest, 'package.json'),
        JSON.stringify({
          name: pkgName,
          type: 'module',
          types: './index.d.ts',
          main: './index.js',
        }),
      )
      writeFileSync(join(dest, 'index.d.ts'), stubDts)
      writeFileSync(join(dest, 'index.js'), 'export {}\n')
    }
    linkOrStub('typescript')
    linkOrStub('vitest')
    linkOrStub('@types/node')
    linkOrStub('undici-types')
    linkOrStub(
      'express',
      'export default function express(): (req: unknown, res: unknown) => void;\n',
    )
    linkOrStub(
      '@types/express',
      '/// <reference types="node" />\ndeclare module "express" { export default function express(): (req: unknown, res: unknown) => void }\n',
    )
    linkOrStub(
      '@types/express-serve-static-core',
      'declare module "express-serve-static-core" { export interface Locals { [key: string]: unknown } }\n',
    )
    linkOrStub(
      '@molecule/api-testing',
      [
        'export interface TestResponse<T = unknown> { status: number; ok: boolean; headers: Headers; text: string; body: T; setCookies: string[] }',
        'export interface TestRequestOptions { headers?: Record<string, string>; body?: unknown; query?: Record<string, string> }',
        'export interface TestHttpClient {',
        '  baseUrl: string;',
        '  request<T = unknown>(method: string, path: string, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  get<T = unknown>(path: string, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  post<T = unknown>(path: string, body?: unknown, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  put<T = unknown>(path: string, body?: unknown, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  patch<T = unknown>(path: string, body?: unknown, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  delete<T = unknown>(path: string, opts?: TestRequestOptions): Promise<TestResponse<T>>;',
        '  getCookies(): Record<string, string>;',
        '  clearCookies(): void;',
        '}',
        'export interface TestApp extends TestHttpClient {',
        '  server: import("node:http").Server;',
        '  createClient(opts?: { headers?: Record<string, string>; cookies?: boolean }): TestHttpClient;',
        '  close(): Promise<void>;',
        '}',
        'export function createTestApp(server: import("node:http").Server, opts?: { headers?: Record<string, string>; cookies?: boolean }): Promise<TestApp>;',
      ].join('\n'),
    )
    const tscBin = join(workspaceNodeModules, '.bin', 'tsc')
    symlinkSync(tscBin, join(localNm, '.bin', 'tsc'))

    // 1. Dirty-rebuild control: pre-seed a stale dist/test-utils/testServer.js importing @molecule/api-testing.
    //    Running the real scaffolded `npm run build` MUST wipe stale dist/ and emit clean production output only.
    mkdirSync(join(dir, 'dist', 'test-utils'), { recursive: true })
    writeFileSync(
      join(dir, 'dist', 'test-utils', 'testServer.js'),
      "import { createTestApp } from '@molecule/api-testing'\nexport { createTestApp }\n",
    )
    const buildRes = spawnSync('npm', ['run', 'build'], {
      cwd: dir,
      encoding: 'utf8',
    })
    expect(buildRes.status, buildRes.stdout + buildRes.stderr).toBe(0)

    const emitted = collectJsFiles(join(dir, 'dist')).map((f) => relative(dir, f))
    expect(emitted).toContain('dist/server.js')
    expect(emitted.some((f) => f.includes('test-utils'))).toBe(false)
    expect(emitted.some((f) => f.includes('__tests__'))).toBe(false)
    expect(findDevOnlyDistImports(dir)).toEqual([])

    // 2. Prove full typecheck (`tsc --noEmit`) checks tests & testServer.ts (even while `build` excludes them).
    const tcRes = spawnSync(tscBin, ['--noEmit'], { cwd: dir, encoding: 'utf8' })
    expect(tcRes.status, tcRes.stdout + tcRes.stderr).toBe(0)

    writeFileSync(
      smokeTestPath,
      validSmokeTest + 'const brokenTypeInTest: number = "not-a-number"\nvoid brokenTypeInTest\n',
    )
    const buildWithTestErr = spawnSync(tscBin, ['-p', 'tsconfig.build.json'], {
      cwd: dir,
      encoding: 'utf8',
    })
    expect(buildWithTestErr.status, buildWithTestErr.stdout + buildWithTestErr.stderr).toBe(0)
    const tcWithTestErr = spawnSync(tscBin, ['--noEmit'], { cwd: dir, encoding: 'utf8' })
    expect(tcWithTestErr.status).not.toBe(0)
    expect(tcWithTestErr.stdout + tcWithTestErr.stderr).toContain('smoke.test.ts')
    expect(tcWithTestErr.stdout + tcWithTestErr.stderr).toContain('TS2322')
    writeFileSync(smokeTestPath, validSmokeTest)

    // 3. Negative control A (runtime leak): production server.ts importing testServer.ts pulls
    //    testServer.ts into dist/ even under tsconfig.build.json, and the AST gate MUST catch it.
    writeFileSync(
      join(dir, 'src', 'server.ts'),
      validServer + "export { startTestApi } from './test-utils/testServer.js'\n",
    )
    const leakBuild = spawnSync(tscBin, ['-p', 'tsconfig.build.json'], {
      cwd: dir,
      encoding: 'utf8',
    })
    expect(leakBuild.status, leakBuild.stdout + leakBuild.stderr).toBe(0)
    expect(findDevOnlyDistImports(dir)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          file: 'dist/test-utils/testServer.js',
          pkg: '@molecule/api-testing',
        }),
      ]),
    )
    writeFileSync(join(dir, 'src', 'server.ts'), validServer)

    // 4. Negative control B (missing build exclusion): compiling with plain `tsc` emits both
    //    dist/test-utils/testServer.js and dist/__tests__/smoke.test.js, and the AST gate catches both.
    rmSync(join(dir, 'dist'), { recursive: true, force: true })
    const brokenBuild = spawnSync(tscBin, [], { cwd: dir, encoding: 'utf8' })
    expect(brokenBuild.status, brokenBuild.stdout + brokenBuild.stderr).toBe(0)
    const violations = findDevOnlyDistImports(dir)
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          file: 'dist/test-utils/testServer.js',
          pkg: '@molecule/api-testing',
        }),
        expect.objectContaining({
          file: 'dist/__tests__/smoke.test.js',
          pkg: 'vitest',
        }),
      ]),
    )
  })
})
