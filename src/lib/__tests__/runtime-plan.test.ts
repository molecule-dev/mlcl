// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  createApiRuntimePlan,
  createAppRuntimePlan,
  createFullStackRuntimePlan,
  createStaticRuntimePlan,
  deriveAggregateStatuses,
  extractListeningOriginFromOutput,
  matchReadyTarget,
  normalizeMountPath,
  parseRuntimeDescriptor,
  parseRuntimePlan,
  resolveProjectRuntimePlan,
  sortServicesTopologically,
} from '../runtime-plan.js'

const tempDirs: string[] = []

function makeFixture(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-runtime-plan-'))
  tempDirs.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel)
    mkdirSync(abs.slice(0, abs.lastIndexOf('/')), { recursive: true })
    writeFileSync(abs, content)
  }
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('runtime-plan schema and parsing', () => {
  it('builds canonical full-stack, static, api-only, and app-only plans', () => {
    const fullStack = createFullStackRuntimePlan()
    expect(fullStack).toEqual({
      version: 1,
      projectKind: 'full-stack',
      services: [
        {
          role: 'api',
          dir: 'api',
          command: 'npm run dev',
          port: 4000,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: 'app',
          command: 'npm run dev',
          port: 3000,
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    })
    expect(parseRuntimePlan(fullStack)).toEqual(fullStack)

    const staticPlan = createStaticRuntimePlan({ mountPath: 'blog' })
    expect(staticPlan.projectKind).toBe('static')
    expect(staticPlan.services[0]).toMatchObject({
      role: 'static',
      port: 4173,
      readyPath: '/blog/',
      mountPath: '/blog/',
      dependsOn: [],
    })
    expect(parseRuntimePlan(staticPlan)).toEqual(staticPlan)

    const apiPlan = createApiRuntimePlan()
    expect(apiPlan.projectKind).toBe('api')
    expect(apiPlan.services[0]).toMatchObject({
      role: 'api',
      port: 4000,
      readyPath: '/health/ready',
    })

    const appPlan = createAppRuntimePlan()
    expect(appPlan.projectKind).toBe('app')
    expect(appPlan.services[0]).toMatchObject({
      role: 'app',
      port: 3000,
      readyPath: '/',
    })
  })

  it('rejects malformed, cyclic, or duplicate-role runtime plans', () => {
    expect(parseRuntimePlan(null)).toBeNull()
    expect(parseRuntimePlan({ version: 2, projectKind: 'api', services: [] })).toBeNull()
    expect(
      parseRuntimePlan({
        version: 1,
        projectKind: 'full-stack',
        services: [
          { role: 'api', command: 'a', port: 4000, readyPath: '/health', dependsOn: ['app'] },
          { role: 'app', command: 'b', port: 3000, readyPath: '/', dependsOn: ['api'] },
        ],
      }),
    ).toBeNull()
    expect(
      parseRuntimePlan({
        version: 1,
        projectKind: 'full-stack',
        services: [
          { role: 'api', command: 'a', port: 4000, readyPath: '/health', dependsOn: [] },
          { role: 'api', command: 'b', port: 4001, readyPath: '/health', dependsOn: [] },
        ],
      }),
    ).toBeNull()
    expect(
      parseRuntimePlan({
        version: 1,
        projectKind: 'api',
        services: [{ role: 'api', command: 'a', port: 0, readyPath: '/health', dependsOn: [] }],
      }),
    ).toBeNull()
  })

  it('orders services topologically and rejects cycles or missing dependencies', () => {
    const ordered = sortServicesTopologically([
      { role: 'app', dependsOn: ['api'] },
      { role: 'api', dependsOn: [] },
    ])
    expect(ordered.map((s) => s.role)).toEqual(['api', 'app'])

    expect(() =>
      sortServicesTopologically([
        { role: 'api', dependsOn: ['app'] },
        { role: 'app', dependsOn: ['api'] },
      ]),
    ).toThrow(/Circular/)

    expect(() => sortServicesTopologically([{ role: 'app', dependsOn: ['api'] }])).toThrow(
      /unknown service "api"/,
    )
  })

  it('normalizes mount paths consistently', () => {
    expect(normalizeMountPath()).toBe('/')
    expect(normalizeMountPath('/')).toBe('/')
    expect(normalizeMountPath('docs')).toBe('/docs/')
    expect(normalizeMountPath('/docs')).toBe('/docs/')
    expect(normalizeMountPath('/docs/')).toBe('/docs/')
  })
})

describe('resolveProjectRuntimePlan', () => {
  it('reads explicit molecule.runtime metadata from package.json when present', () => {
    const declared = createFullStackRuntimePlan({
      apiPort: 4500,
      appPort: 3500,
      apiReadyPath: '/health',
    })
    const root = makeFixture({
      'package.json': JSON.stringify({
        name: 'custom-runtime',
        workspaces: ['api', 'app'],
        molecule: { projectType: 'full-stack', runtime: declared },
      }),
      'api/package.json': JSON.stringify({ name: 'custom-api', scripts: { dev: 'node api.js' } }),
      'app/package.json': JSON.stringify({ name: 'custom-app', scripts: { dev: 'node app.js' } }),
    })

    const resolved = resolveProjectRuntimePlan(root)
    expect(resolved).toEqual(declared)
  })

  it('derives deterministic plans for full-stack, static, api-only, and app-only Node projects', () => {
    const fullStackRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'fs-demo',
        workspaces: ['api', 'app'],
        scripts: { 'dev:api': 'npm run dev -w api', 'dev:app': 'npm run dev -w app' },
      }),
      'api/package.json': JSON.stringify({ name: 'fs-api', scripts: { dev: 'tsx src/server.ts' } }),
      'app/package.json': JSON.stringify({ name: 'fs-app', scripts: { dev: 'vite' } }),
    })
    const fsPlan = resolveProjectRuntimePlan(fullStackRoot)
    expect(fsPlan.projectKind).toBe('full-stack')
    expect(fsPlan.services.map((s) => [s.role, s.port, s.readyPath, s.dependsOn])).toEqual([
      ['api', 4000, '/health/ready', []],
      ['app', 3000, '/', ['api']],
    ])
    expect(fsPlan.services[1]?.upstreamEnv).toEqual({ api: 'VITE_API_PROXY_TARGET' })

    const staticRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'static-demo',
        molecule: { projectType: 'static', framework: 'none' },
        scripts: { dev: 'tsx src/dev.ts', build: 'tsx src/build.ts' },
      }),
      'src/dev.ts': 'export {}\n',
    })
    const staticPlan = resolveProjectRuntimePlan(staticRoot, { basePath: '/notes/' })
    expect(staticPlan.projectKind).toBe('static')
    expect(staticPlan.services).toHaveLength(1)
    expect(staticPlan.services[0]).toMatchObject({
      role: 'static',
      port: 4173,
      readyPath: '/notes/',
      mountPath: '/notes/',
    })

    const apiRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'api-demo',
        dependencies: { express: '5.0.0' },
        scripts: { start: 'node dist/server.js' },
      }),
      'src/server.ts': 'export {}\n',
    })
    const apiPlan = resolveProjectRuntimePlan(apiRoot)
    expect(apiPlan.projectKind).toBe('api')
    expect(apiPlan.services[0]).toMatchObject({
      role: 'api',
      port: 4000,
      readyPath: '/health/ready',
    })

    const appRoot = makeFixture({
      'package.json': JSON.stringify({
        name: 'app-demo',
        scripts: { dev: 'vite' },
      }),
    })
    const appPlan = resolveProjectRuntimePlan(appRoot)
    expect(appPlan.projectKind).toBe('app')
    expect(appPlan.services[0]).toMatchObject({
      role: 'app',
      port: 3000,
      readyPath: '/',
    })
  })

  it('preserves Go, Python, PHP, Ruby, Elixir, and Rust runtime commands cleanly', () => {
    const goRoot = makeFixture({
      'molecule.go.json': '{"version":1}\n',
      'go.mod': 'module example.com/demo\n\ngo 1.24\n',
    })
    expect(resolveProjectRuntimePlan(goRoot).services[0]?.command).toBe(
      'GOWORK=off go run -buildvcs=false .',
    )

    const fsGoRoot = makeFixture({
      'package.json': JSON.stringify({ name: 'fs-go' }),
      'api/molecule.go.json': '{"version":1}\n',
      'api/go.mod': 'module example.com/demo/api\n\ngo 1.24\n',
      'app/package.json': JSON.stringify({ name: 'fs-go-app', scripts: { dev: 'vite' } }),
    })
    const fsGoPlan = resolveProjectRuntimePlan(fsGoRoot)
    expect(fsGoPlan.projectKind).toBe('full-stack')
    expect(fsGoPlan.services[0]).toMatchObject({
      role: 'api',
      dir: 'api',
      command: 'GOWORK=off go run -buildvcs=false .',
      port: 4000,
    })
    expect(fsGoPlan.services[1]).toMatchObject({
      role: 'app',
      dir: 'app',
      port: 3000,
      dependsOn: ['api'],
    })

    const pyRoot = makeFixture({
      'molecule.python.json': '{"version":1}\n',
      'pyproject.toml': '[project]\nname = "demo"\n',
      'app.py': 'app = None\n',
    })
    expect(resolveProjectRuntimePlan(pyRoot).services[0]?.command).toContain('uvicorn app:app')

    const phpRoot = makeFixture({
      'molecule.php.json': '{"version":1}\n',
      'composer.json': '{"name":"demo/api"}\n',
      'public/index.php': '<?php echo "ok";\n',
    })
    expect(resolveProjectRuntimePlan(phpRoot).services[0]?.command).toContain('php -S')

    const rubyRoot = makeFixture({
      'molecule.ruby.json': '{"version":1}\n',
      Gemfile: 'source "https://rubygems.org"\n',
      'config.ru': 'run ->(_env) { [200, {}, ["ok"]] }\n',
    })
    expect(resolveProjectRuntimePlan(rubyRoot).services[0]?.command).toContain('bundle exec puma')

    const elixirRoot = makeFixture({ 'mix.exs': 'defmodule Demo.MixProject do end\n' })
    expect(resolveProjectRuntimePlan(elixirRoot).services[0]?.command).toBe('mix phx.server')

    const rustRoot = makeFixture({ 'Cargo.toml': '[package]\nname = "demo"\nversion = "0.1.0"\n' })
    expect(resolveProjectRuntimePlan(rustRoot).services[0]?.command).toBe('cargo run --locked')
  })
})

describe('matchReadyTarget (blog-r2 port-role preservation)', () => {
  it('selects api for http://localhost:4000/health/ready without mutating topology or swapping app off 3000', () => {
    const plan = createFullStackRuntimePlan()
    const before = structuredClone(plan)

    const apiTarget = matchReadyTarget(plan, new URL('http://localhost:4000/health/ready'))
    expect(apiTarget.role).toBe('api')
    expect(apiTarget.port).toBe(4000)
    expect(apiTarget.readyPath).toBe('/health/ready')
    expect(apiTarget.matchedBy).toBe('port')
    expect(plan).toEqual(before)

    const appTarget = matchReadyTarget(plan, new URL('http://localhost:3000/'))
    expect(appTarget.role).toBe('app')
    expect(appTarget.port).toBe(3000)
    expect(appTarget.matchedBy).toBe('port')

    const customApiPath = matchReadyTarget(plan, new URL('http://localhost:4567/health/ready'))
    expect(customApiPath.role).toBe('api')
    expect(customApiPath.port).toBe(4567)
    expect(customApiPath.matchedBy).toBe('path')

    const customAppPort = matchReadyTarget(plan, new URL('http://localhost:5173/'))
    expect(customAppPort.role).toBe('app')
    expect(customAppPort.port).toBe(5173)
    expect(customAppPort.matchedBy).toBe('role-default')

    expect(plan).toEqual(before)
  })
})

describe('deriveAggregateStatuses and descriptor/output parsing', () => {
  it('always reports apiStatus as not-applicable for static projects', () => {
    expect(
      deriveAggregateStatuses({ projectKind: 'static' }, [
        { role: 'static', status: 'ready', port: 4173 },
      ]),
    ).toEqual({
      apiStatus: 'not-applicable',
      appStatus: 'ready',
    })

    expect(
      deriveAggregateStatuses({ projectKind: 'api' }, [
        { role: 'api', status: 'ready', port: 4000 },
      ]),
    ).toEqual({
      apiStatus: 'ready',
      appStatus: 'not-applicable',
    })
  })

  it('parses atomic MLCL_RUNTIME_DESCRIPTOR JSON and fallback stdout listening origins', () => {
    const desc = parseRuntimeDescriptor(
      JSON.stringify({
        role: 'api',
        pid: 4242,
        port: 51234,
        origin: 'http://127.0.0.1:51234',
        readyPath: '/health/ready',
      }),
    )
    expect(desc).toEqual({
      role: 'api',
      pid: 4242,
      port: 51234,
      origin: 'http://127.0.0.1:51234',
      readyPath: '/health/ready',
    })
    expect(parseRuntimeDescriptor('{"role":"api","pid":0,"port":4000}')).toBeNull()
    expect(parseRuntimeDescriptor('not-json')).toBeNull()

    expect(extractListeningOriginFromOutput('  ➜  Local:   http://localhost:5173/\n')).toBe(
      'http://127.0.0.1:5173',
    )
    expect(
      extractListeningOriginFromOutput('Serving /tmp/dist at http://127.0.0.1:4173/blog/'),
    ).toBe('http://127.0.0.1:4173')
    expect(extractListeningOriginFromOutput('Started development HTTP server on port 43210.')).toBe(
      'http://127.0.0.1:43210',
    )
    expect(extractListeningOriginFromOutput('Server running on port 0')).toBeNull()
  })
})
