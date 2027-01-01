/**
 * Shared runtime plan, service health, and runtime snapshot contract for `mlcl`.
 *
 * Mirrors the runtime schema consumed by `molecule-dev` so CLI checks, scaffolds,
 * and IDE preview supervision agree on service roles, ports, readiness endpoints,
 * dependencies, and aggregate health without guessing service identity from port numbers.
 *
 * @module
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { isGoProject } from './go-project.js'
import { isPhpProject } from './php-project.js'
import { isPythonProject } from './python-project.js'
import { isRubyProject } from './ruby-project.js'

/** Logical role of a managed service inside a Molecule project runtime. */
export type ServiceRole = 'api' | 'app' | 'static'

/** Unified health state shared across CLI serve checks and IDE preview supervision. */
export type ServiceHealth =
  'starting' | 'ready' | 'down' | 'unknown' | 'misconfigured' | 'not-applicable'

/** Top-level runtime topology kind for a project. */
export type RuntimeProjectKind = 'full-stack' | 'static' | 'api' | 'app'

/** Declarative launch and readiness contract for a single service. */
export interface ServicePlan {
  role: ServiceRole
  command: string
  /** Optional subdirectory relative to the project root (defaults to project root). */
  dir?: string
  /** Configured port number, or `'ephemeral'` to let the OS assign a free port via `PORT=0`. */
  port: number | 'ephemeral'
  /** HTTP path that must return 2xx for this service to be ready. */
  readyPath: string
  /** Upstream service roles that must bind/start before this service starts. */
  dependsOn: ServiceRole[]
  /** Public mount path for static or subpath-hosted services (e.g. `'/'` or `'/blog/'`). */
  mountPath?: string
  /** Environment variable names that control this service's listen port. */
  portEnv?: string[]
  /** Mapping from upstream dependency role to the env var receiving that upstream's bound origin. */
  upstreamEnv?: Partial<Record<ServiceRole, string>>
  /** Optional path on this service that proxies to its upstream dependency for barrier checks. */
  proxyReadyPath?: string
}

/** Versioned runtime plan stored under `package.json`'s `molecule.runtime` or derived from disk. */
export interface RuntimePlan {
  version: 1
  projectKind: RuntimeProjectKind
  services: ServicePlan[]
}

/** Point-in-time status of one service inside a {@link RuntimeSnapshot}. */
export interface ServiceSnapshot {
  role: ServiceRole
  status: ServiceHealth
  pid?: number
  port?: number
  origin?: string
  readyPath?: string
  mountPath?: string
  error?: string
}

/** Active recovery metadata owned by a runtime supervisor. */
export interface RuntimeRecoveryState {
  active: boolean
  reason?: string
  attempt?: number
  startedAt?: string
}

/** Point-in-time snapshot of a supervised runtime generation. */
export interface RuntimeSnapshot {
  projectId: string
  sandboxId: string
  runId: string
  generation: number
  state: 'starting' | 'ready' | 'stopping' | 'stopped' | 'failed'
  services: ServiceSnapshot[]
  apiStatus: ServiceHealth
  appStatus: ServiceHealth
  sourceRevision: string
  completedBuildRevision?: string
  recovery?: RuntimeRecoveryState
}

/** Atomic JSON descriptor written by a listening service when `MLCL_RUNTIME_DESCRIPTOR` is set. */
export interface RuntimeDescriptor {
  role: ServiceRole
  pid: number
  port: number
  origin: string
  readyPath: string
}

/** Minimal discovered package metadata accepted by {@link resolveProjectRuntimePlan}. */
export interface RuntimeDiscoveryPackage {
  dir: string
  rel: string
  scripts: Record<string, string>
  runtime?: string
  go?: boolean
  python?: boolean
}

/** Options for {@link resolveProjectRuntimePlan}. */
export interface ResolveRuntimePlanOptions {
  /** Pre-discovered packages from `discoverPackages(root)`. */
  packages?: readonly RuntimeDiscoveryPackage[]
  /** Explicit npm script name requested by caller (e.g. `'dev'`, `'start'`, `'preview'`). */
  startScript?: string
  /** Optional static mount base path (defaults to `process.env.BASE_PATH` or `'/'`). */
  basePath?: string
  /** Override all service ports to `'ephemeral'` for isolated runs. */
  ephemeral?: boolean
}

/** Result of matching a caller-supplied readiness URL against a {@link RuntimePlan}. */
export interface MatchedReadyTarget {
  /** Selected service from the plan (plan and service are never mutated). */
  service: ServicePlan
  /** Role of the selected service. */
  role: ServiceRole
  /** Requested readiness path (including query string if present). */
  readyPath: string
  /** Numeric target port from the readiness URL. */
  port: number
  /** Target origin from the readiness URL. */
  origin: string
  /** Rule that matched the readiness URL to the service. */
  matchedBy: 'single-service' | 'port' | 'path' | 'role-default'
}

const VALID_ROLES = new Set<string>(['api', 'app', 'static'])
const VALID_PROJECT_KINDS = new Set<string>(['full-stack', 'static', 'api', 'app'])

/** Normalize a static mount/base path to always start and end with `/`. */
export function normalizeMountPath(raw?: string): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed || trimmed === '/') return '/'
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

/** Canonical runtime plan for a scaffolded full-stack Node project (`api` 4000 + `app` 3000). */
export function createFullStackRuntimePlan(
  options: {
    apiPort?: number | 'ephemeral'
    appPort?: number | 'ephemeral'
    apiCommand?: string
    appCommand?: string
    apiDir?: string
    appDir?: string
    apiFramework?: string
    apiReadyPath?: string
    appReadyPath?: string
    proxyReadyPath?: string
  } = {},
): RuntimePlan {
  const apiReadyPath =
    options.apiReadyPath ?? (options.apiFramework === 'hono' ? '/health' : '/health/ready')
  return {
    version: 1,
    projectKind: 'full-stack',
    services: [
      {
        role: 'api',
        ...(options.apiDir !== undefined ? { dir: options.apiDir } : { dir: 'api' }),
        command: options.apiCommand ?? 'npm run dev',
        port: options.apiPort ?? 4000,
        readyPath: apiReadyPath,
        dependsOn: [],
        portEnv: ['PORT', 'API_PORT'],
      },
      {
        role: 'app',
        ...(options.appDir !== undefined ? { dir: options.appDir } : { dir: 'app' }),
        command: options.appCommand ?? 'npm run dev',
        port: options.appPort ?? 3000,
        readyPath: options.appReadyPath ?? '/',
        dependsOn: ['api'],
        portEnv: ['VITE_PORT', 'APP_PORT'],
        upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
        proxyReadyPath: options.proxyReadyPath ?? apiReadyPath,
      },
    ],
  }
}

/** Canonical runtime plan for a scaffolded static Node project (single `static` service on 4173). */
export function createStaticRuntimePlan(
  options: {
    port?: number | 'ephemeral'
    command?: string
    mountPath?: string
    readyPath?: string
  } = {},
): RuntimePlan {
  const mountPath = normalizeMountPath(options.mountPath)
  return {
    version: 1,
    projectKind: 'static',
    services: [
      {
        role: 'static',
        command: options.command ?? 'npm run dev',
        port: options.port ?? 4173,
        readyPath: options.readyPath ?? mountPath,
        mountPath,
        dependsOn: [],
        portEnv: ['PORT', 'APP_PORT'],
      },
    ],
  }
}

/** Canonical runtime plan for a standalone API project (single `api` service on 4000). */
export function createApiRuntimePlan(
  options: {
    port?: number | 'ephemeral'
    command?: string
    dir?: string
    apiFramework?: string
    readyPath?: string
    portEnv?: string[]
  } = {},
): RuntimePlan {
  const readyPath =
    options.readyPath ?? (options.apiFramework === 'hono' ? '/health' : '/health/ready')
  return {
    version: 1,
    projectKind: 'api',
    services: [
      {
        role: 'api',
        ...(options.dir ? { dir: options.dir } : {}),
        command: options.command ?? 'npm run dev',
        port: options.port ?? 4000,
        readyPath,
        dependsOn: [],
        portEnv: options.portEnv ?? ['PORT', 'API_PORT'],
      },
    ],
  }
}

/** Canonical runtime plan for a standalone frontend app project (single `app` service on 3000). */
export function createAppRuntimePlan(
  options: {
    port?: number | 'ephemeral'
    command?: string
    dir?: string
    readyPath?: string
    portEnv?: string[]
  } = {},
): RuntimePlan {
  return {
    version: 1,
    projectKind: 'app',
    services: [
      {
        role: 'app',
        ...(options.dir ? { dir: options.dir } : {}),
        command: options.command ?? 'npm run dev',
        port: options.port ?? 3000,
        readyPath: options.readyPath ?? '/',
        dependsOn: [],
        portEnv: options.portEnv ?? ['VITE_PORT', 'APP_PORT', 'PORT'],
      },
    ],
  }
}

function isValidPort(value: unknown): value is number | 'ephemeral' {
  if (value === 'ephemeral') return true
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535
}

/** Validate and normalize a raw `molecule.runtime` object from `package.json`. */
export function parseRuntimePlan(raw: unknown): RuntimePlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (record.version !== 1) return null
  if (typeof record.projectKind !== 'string' || !VALID_PROJECT_KINDS.has(record.projectKind)) {
    return null
  }
  if (!Array.isArray(record.services) || record.services.length === 0) return null

  const services: ServicePlan[] = []
  const seenRoles = new Set<ServiceRole>()
  for (const item of record.services) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    const svc = item as Record<string, unknown>
    if (typeof svc.role !== 'string' || !VALID_ROLES.has(svc.role)) return null
    const role = svc.role as ServiceRole
    if (seenRoles.has(role)) return null
    seenRoles.add(role)

    if (typeof svc.command !== 'string' || !svc.command.trim()) return null
    if (!isValidPort(svc.port)) return null
    if (typeof svc.readyPath !== 'string' || !svc.readyPath.startsWith('/')) return null
    if (
      !Array.isArray(svc.dependsOn) ||
      !svc.dependsOn.every((dep) => typeof dep === 'string' && VALID_ROLES.has(dep))
    ) {
      return null
    }
    const dir = typeof svc.dir === 'string' && svc.dir.trim() ? svc.dir.trim() : undefined
    const mountPath =
      typeof svc.mountPath === 'string' && svc.mountPath.trim()
        ? normalizeMountPath(svc.mountPath)
        : undefined
    const portEnv =
      Array.isArray(svc.portEnv) &&
      svc.portEnv.every((envName) => typeof envName === 'string' && envName.trim().length > 0)
        ? [...svc.portEnv]
        : undefined
    let upstreamEnv: Partial<Record<ServiceRole, string>> | undefined
    if (svc.upstreamEnv !== undefined) {
      if (!svc.upstreamEnv || typeof svc.upstreamEnv !== 'object' || Array.isArray(svc.upstreamEnv))
        return null
      const parsedUpstream: Partial<Record<ServiceRole, string>> = {}
      for (const [depKey, envVal] of Object.entries(svc.upstreamEnv as Record<string, unknown>)) {
        if (!VALID_ROLES.has(depKey) || typeof envVal !== 'string' || !envVal.trim()) return null
        parsedUpstream[depKey as ServiceRole] = envVal.trim()
      }
      if (Object.keys(parsedUpstream).length > 0) upstreamEnv = parsedUpstream
    }
    const proxyReadyPath =
      typeof svc.proxyReadyPath === 'string' && svc.proxyReadyPath.startsWith('/')
        ? svc.proxyReadyPath
        : undefined

    services.push({
      role,
      command: svc.command.trim(),
      ...(dir ? { dir } : {}),
      port: svc.port,
      readyPath: svc.readyPath,
      dependsOn: [...(svc.dependsOn as ServiceRole[])],
      ...(mountPath ? { mountPath } : {}),
      ...(portEnv ? { portEnv } : {}),
      ...(upstreamEnv ? { upstreamEnv } : {}),
      ...(proxyReadyPath ? { proxyReadyPath } : {}),
    })
  }

  // Validate that every dependency refers to a declared role and the graph is acyclic.
  try {
    sortServicesTopologically(services)
  } catch (_error) {
    return null
  }

  return {
    version: 1,
    projectKind: record.projectKind as RuntimeProjectKind,
    services,
  }
}

/**
 * Order services so every service appears after all roles listed in its `dependsOn`.
 * Throws if a dependency references an undeclared role or introduces a cycle.
 */
export function sortServicesTopologically<T extends Pick<ServicePlan, 'role' | 'dependsOn'>>(
  services: readonly T[],
): T[] {
  const byRole = new Map<ServiceRole, T>()
  for (const svc of services) byRole.set(svc.role, svc)

  const state = new Map<ServiceRole, 'visiting' | 'visited'>()
  const ordered: T[] = []

  const visit = (svc: T): void => {
    const current = state.get(svc.role)
    if (current === 'visited') return
    if (current === 'visiting') {
      throw new Error(`Circular runtime service dependency involving "${svc.role}".`)
    }
    state.set(svc.role, 'visiting')
    for (const depRole of svc.dependsOn) {
      const dep = byRole.get(depRole)
      if (!dep) {
        throw new Error(`Service "${svc.role}" depends on unknown service "${depRole}".`)
      }
      visit(dep)
    }
    state.set(svc.role, 'visited')
    ordered.push(svc)
  }

  for (const svc of services) visit(svc)
  return ordered
}

interface RawManifest {
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  molecule?: {
    projectType?: string
    runtime?: unknown
    [key: string]: unknown
  }
}

function readJsonManifest(dir: string): RawManifest | null {
  const file = join(dir, 'package.json')
  if (!existsSync(file)) return null
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as RawManifest
  } catch (_error) {
    return null
  }
}

function hasApiPackageDep(manifest: RawManifest | null): boolean {
  if (!manifest) return false
  const all = { ...manifest.dependencies, ...manifest.devDependencies }
  return Object.keys(all).some(
    (name) =>
      name === 'express' ||
      name === 'fastify' ||
      name === 'koa' ||
      name === 'hono' ||
      (name.startsWith('@molecule/api-') && name !== '@molecule/api-static-site'),
  )
}

function isHonoApiProject(
  rootManifest: RawManifest | null,
  apiManifest: RawManifest | null,
): boolean {
  if (rootManifest?.molecule?.apiFramework === 'hono') return true
  if (apiManifest?.molecule?.apiFramework === 'hono') return true
  const target = apiManifest ?? rootManifest
  if (!target) return false
  const all = { ...target.dependencies, ...target.devDependencies }
  const hasHono =
    Object.hasOwn(all, 'hono') ||
    Object.hasOwn(all, '@molecule/api-server-default-hono') ||
    Object.keys(all).some((name) => /^@molecule\/api-server-.*hono/.test(name))
  const hasExpress =
    Object.hasOwn(all, 'express') || Object.hasOwn(all, '@molecule/api-server-default-express')
  return hasHono && !hasExpress
}

function applyEphemeralOption(plan: RuntimePlan, ephemeral?: boolean): RuntimePlan {
  if (!ephemeral) return plan
  return {
    ...plan,
    services: plan.services.map((svc) => ({ ...svc, port: 'ephemeral' })),
  }
}

/**
 * Resolve the authoritative {@link RuntimePlan} for a project root.
 *
 * Reads `package.json`'s `molecule.runtime` when present and valid; otherwise derives the
 * plan deterministically from the project layout and runtime markers (Node full-stack,
 * static Node, API-only, App-only, plus Go, Python, PHP, Ruby, Elixir, and Rust).
 */
export function resolveProjectRuntimePlan(
  root: string,
  options: ResolveRuntimePlanOptions = {},
): RuntimePlan {
  const packages = options.packages ?? []
  const rootPkg = packages.find((pkg) => pkg.rel === '.')
  const apiPkg = packages.find((pkg) => pkg.rel === 'api')
  const appPkg = packages.find((pkg) => pkg.rel === 'app')

  const rootManifest = readJsonManifest(root)
  const apiManifest = readJsonManifest(join(root, 'api'))
  const appManifest = readJsonManifest(join(root, 'app'))

  const rootScripts = rootPkg?.scripts ?? rootManifest?.scripts ?? {}
  const apiScripts = apiPkg?.scripts ?? apiManifest?.scripts ?? {}
  const appScripts = appPkg?.scripts ?? appManifest?.scripts ?? {}

  const standAloneGo = rootPkg?.go === true || isGoProject(root)
  const fullStackGo = !standAloneGo && (apiPkg?.go === true || isGoProject(join(root, 'api')))
  const isPython = rootPkg?.python === true || isPythonProject(root)
  const isPhp = rootPkg?.runtime === 'php' || isPhpProject(root)
  const isRuby = rootPkg?.runtime === 'ruby' || isRubyProject(root)
  const isElixir = rootPkg?.runtime === 'elixir' || existsSync(join(root, 'mix.exs'))
  const isRust =
    rootPkg?.runtime === 'rust' ||
    (existsSync(join(root, 'Cargo.toml')) && !existsSync(join(root, 'src-tauri', 'Cargo.toml')))

  // Non-Node runtimes preserve their native startup commands cleanly.
  if (standAloneGo) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command: 'GOWORK=off go run -buildvcs=false .',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  if (fullStackGo) {
    const appCommand = Object.hasOwn(appScripts, 'dev')
      ? 'npm run -- dev'
      : Object.hasOwn(rootScripts, 'dev:app')
        ? 'npm run -- dev:app'
        : 'npm run -- dev'
    const appDir = Object.hasOwn(appScripts, 'dev')
      ? 'app'
      : Object.hasOwn(rootScripts, 'dev:app')
        ? undefined
        : 'app'
    return applyEphemeralOption(
      createFullStackRuntimePlan({
        apiDir: 'api',
        apiCommand: 'GOWORK=off go run -buildvcs=false .',
        appDir,
        appCommand,
      }),
      options.ephemeral,
    )
  }

  if (isPython) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command:
          'uv run --locked --env-file .env uvicorn app:app --no-access-log --host 127.0.0.1 --port ${PORT}',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  if (isPhp) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command: 'php -S 127.0.0.1:${PORT} -t public public/index.php',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  if (isRuby) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command: 'bundle exec puma -b tcp://127.0.0.1:${PORT} config.ru',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  if (isElixir) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command: 'mix phx.server',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  if (isRust) {
    return applyEphemeralOption(
      createApiRuntimePlan({
        command: 'cargo run --locked',
        port: 4000,
        readyPath: '/health/ready',
        portEnv: ['PORT'],
      }),
      options.ephemeral,
    )
  }

  // Prefer explicit `molecule.runtime` declared in root package.json when present and valid.
  const declared = parseRuntimePlan(rootManifest?.molecule?.runtime)
  if (declared) {
    const mountOverride = options.basePath ?? process.env.BASE_PATH
    const services = declared.services.map((svc) => {
      if (svc.role === 'static' && mountOverride && mountOverride.trim()) {
        const normalized = normalizeMountPath(mountOverride)
        return {
          ...svc,
          mountPath: normalized,
          readyPath: svc.readyPath === (svc.mountPath ?? '/') ? normalized : svc.readyPath,
        }
      }
      return { ...svc }
    })
    return applyEphemeralOption({ ...declared, services }, options.ephemeral)
  }

  const hasNodeApi =
    Boolean(apiPkg && !apiPkg.runtime && !apiPkg.go) ||
    existsSync(join(root, 'api', 'package.json'))
  const hasApp = Boolean(appPkg) || existsSync(join(root, 'app', 'package.json'))

  if (hasNodeApi && hasApp) {
    const apiUseSubdir = Object.hasOwn(apiScripts, 'dev') || !Object.hasOwn(rootScripts, 'dev:api')
    const apiScript = Object.hasOwn(apiScripts, 'dev')
      ? 'dev'
      : Object.hasOwn(apiScripts, 'start')
        ? 'start'
        : 'dev'
    const appUseSubdir = Object.hasOwn(appScripts, 'dev') || !Object.hasOwn(rootScripts, 'dev:app')
    const appScript = Object.hasOwn(appScripts, 'dev')
      ? 'dev'
      : Object.hasOwn(appScripts, 'preview')
        ? 'preview'
        : 'dev'

    const apiReadyPath = isHonoApiProject(rootManifest, apiManifest) ? '/health' : '/health/ready'

    return applyEphemeralOption(
      createFullStackRuntimePlan({
        ...(apiUseSubdir ? { apiDir: 'api' } : { apiDir: undefined }),
        apiCommand: apiUseSubdir ? `npm run -- ${apiScript}` : 'npm run -- dev:api',
        apiReadyPath,
        ...(appUseSubdir ? { appDir: 'app' } : { appDir: undefined }),
        appCommand: appUseSubdir ? `npm run -- ${appScript}` : 'npm run -- dev:app',
      }),
      options.ephemeral,
    )
  }

  const isStaticNode =
    rootManifest?.molecule?.projectType === 'static' ||
    (!hasNodeApi &&
      !hasApp &&
      (existsSync(join(root, 'src', 'dev.ts')) || existsSync(join(root, 'src', 'build.ts'))))

  if (isStaticNode) {
    const basePath = normalizeMountPath(options.basePath ?? process.env.BASE_PATH)
    const script =
      options.startScript ??
      (Object.hasOwn(rootScripts, 'dev')
        ? 'dev'
        : Object.hasOwn(rootScripts, 'preview')
          ? 'preview'
          : 'start')
    return applyEphemeralOption(
      createStaticRuntimePlan({
        command: `npm run -- ${script}`,
        mountPath: basePath,
        readyPath: basePath,
      }),
      options.ephemeral,
    )
  }

  const isApiOnly =
    rootManifest?.molecule?.projectType === 'api' ||
    (hasNodeApi && !hasApp) ||
    (!hasApp && (existsSync(join(root, 'src', 'server.ts')) || hasApiPackageDep(rootManifest)))

  if (isApiOnly) {
    const useApiSubdir =
      hasNodeApi && !Object.hasOwn(rootScripts, 'start') && !Object.hasOwn(rootScripts, 'dev')
    const scripts = useApiSubdir ? apiScripts : rootScripts
    const script = options.startScript ?? (Object.hasOwn(scripts, 'start') ? 'start' : 'dev')
    const readyPath = isHonoApiProject(rootManifest, useApiSubdir ? apiManifest : rootManifest)
      ? '/health'
      : '/health/ready'
    return applyEphemeralOption(
      createApiRuntimePlan({
        ...(useApiSubdir ? { dir: 'api' } : {}),
        command: `npm run -- ${script}`,
        readyPath,
      }),
      options.ephemeral,
    )
  }

  const useAppSubdir =
    hasApp && !Object.hasOwn(rootScripts, 'start') && !Object.hasOwn(rootScripts, 'dev')
  const scripts = useAppSubdir ? appScripts : rootScripts
  const script = options.startScript ?? (Object.hasOwn(scripts, 'start') ? 'start' : 'dev')
  return applyEphemeralOption(
    createAppRuntimePlan({
      ...(useAppSubdir ? { dir: 'app' } : {}),
      command: `npm run -- ${script}`,
    }),
    options.ephemeral,
  )
}

function isApiReadinessPath(pathname: string): boolean {
  return (
    pathname === '/health' ||
    pathname === '/health/ready' ||
    pathname === '/health/live' ||
    pathname === '/api' ||
    pathname.startsWith('/api/')
  )
}

/**
 * Select which service in `plan` a caller-supplied `readyUrl` targets, WITHOUT mutating
 * `plan` or swapping ports between services.
 *
 * For example, in a full-stack project (`api` on 4000, `app` on 3000), passing
 * `http://localhost:4000/health/ready` matches `api` on 4000 and leaves `app` on 3000.
 */
export function matchReadyTarget(plan: RuntimePlan, readyUrl: URL): MatchedReadyTarget {
  if (plan.services.length === 0) {
    throw new Error('Runtime plan defines no services.')
  }
  const urlPort = Number(readyUrl.port || (readyUrl.protocol === 'https:' ? 443 : 80))
  const readyPath = `${readyUrl.pathname}${readyUrl.search}`
  const origin = readyUrl.origin

  if (plan.services.length === 1) {
    const only = plan.services[0]!
    return {
      service: only,
      role: only.role,
      readyPath,
      port: urlPort,
      origin,
      matchedBy: 'single-service',
    }
  }

  // 1. Exact declared port match preserves explicit service identity without role swapping.
  const byPort = plan.services.find((svc) => typeof svc.port === 'number' && svc.port === urlPort)
  if (byPort) {
    return {
      service: byPort,
      role: byPort.role,
      readyPath,
      port: urlPort,
      origin,
      matchedBy: 'port',
    }
  }

  // 2. Path match when a custom port targets an API health/route endpoint.
  if (isApiReadinessPath(readyUrl.pathname)) {
    const apiSvc = plan.services.find((svc) => svc.role === 'api')
    if (apiSvc) {
      return {
        service: apiSvc,
        role: apiSvc.role,
        readyPath,
        port: urlPort,
        origin,
        matchedBy: 'path',
      }
    }
  }

  // 3. Default to the primary user-facing service (`app` or `static`), else first service.
  const fallback =
    plan.services.find((svc) => svc.role === 'app') ??
    plan.services.find((svc) => svc.role === 'static') ??
    plan.services[0]!
  return {
    service: fallback,
    role: fallback.role,
    readyPath,
    port: urlPort,
    origin,
    matchedBy: 'role-default',
  }
}

/**
 * Derive top-level `apiStatus` and `appStatus` fields from service snapshots while
 * enforcing the static-project invariant (`apiStatus: 'not-applicable'`).
 */
export function deriveAggregateStatuses(
  plan: Pick<RuntimePlan, 'projectKind'>,
  services: readonly ServiceSnapshot[],
): { apiStatus: ServiceHealth; appStatus: ServiceHealth } {
  const api = services.find((svc) => svc.role === 'api')
  const app = services.find((svc) => svc.role === 'app' || svc.role === 'static')

  if (plan.projectKind === 'static' || plan.projectKind === 'app') {
    return {
      apiStatus: 'not-applicable',
      appStatus: app?.status ?? 'unknown',
    }
  }
  if (plan.projectKind === 'api') {
    return {
      apiStatus: api?.status ?? 'unknown',
      appStatus: 'not-applicable',
    }
  }
  return {
    apiStatus: api?.status ?? 'unknown',
    appStatus: app?.status ?? 'unknown',
  }
}

/** Parse and validate an atomic `MLCL_RUNTIME_DESCRIPTOR` JSON payload. */
export function parseRuntimeDescriptor(raw: string): RuntimeDescriptor | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    if (typeof parsed.role !== 'string' || !VALID_ROLES.has(parsed.role)) return null
    if (typeof parsed.pid !== 'number' || !Number.isInteger(parsed.pid) || parsed.pid <= 0) {
      return null
    }
    if (
      typeof parsed.port !== 'number' ||
      !Number.isInteger(parsed.port) ||
      parsed.port <= 0 ||
      parsed.port > 65535
    ) {
      return null
    }
    if (typeof parsed.origin !== 'string' || !URL.canParse(parsed.origin)) return null
    const parsedUrl = new URL(parsed.origin)
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') return null
    const readyPath =
      typeof parsed.readyPath === 'string' && parsed.readyPath.startsWith('/')
        ? parsed.readyPath
        : '/'
    return {
      role: parsed.role as ServiceRole,
      pid: parsed.pid,
      port: parsed.port,
      origin: parsedUrl.origin,
      readyPath,
    }
  } catch (_error) {
    return null
  }
}

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_RE = /\x1B\[[0-9;]*m/g
const LOOPBACK_URL_RE = /\b(https?):\/\/(?:127\.0\.0\.1|localhost|\[::1\]|0\.0\.0\.0):(\d{2,5})\b/gi
const LISTENING_LINE_RE =
  /(?:^\s*(?:➜\s*)?Local\s*:|\b(?:listening|running|started|serving|ready|available|bound|preview|dev\s+server)\b)/i
const PROXY_OR_UPSTREAM_LINE_RE =
  /\b(?:proxy(?:ing)?|upstream|target|forward(?:ing)?|connecting\s+to|backend|api\s+target)\b|->|=>/i
const LISTEN_PORT_RE =
  /(?:listening|running|started|serving)\b[^\r\n]{0,80}?\b(?:on\s+)?port\s+(\d{2,5})\b/i

/**
 * Fallback origin extractor for custom non-Molecule scripts running with `PORT=0` that do
 * not write `MLCL_RUNTIME_DESCRIPTOR`. Parses only listening/server banners and ignores
 * proxy/upstream target lines.
 */
export function extractListeningOriginFromOutput(output: string): string | null {
  if (!output) return null
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.replace(ANSI_ESCAPE_RE, '').trim()
    if (!line || PROXY_OR_UPSTREAM_LINE_RE.test(line)) continue
    if (LISTENING_LINE_RE.test(line)) {
      LOOPBACK_URL_RE.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = LOOPBACK_URL_RE.exec(line)) !== null) {
        const protocol = match[1]!.toLowerCase()
        const port = Number(match[2])
        if (Number.isInteger(port) && port > 0 && port <= 65535) {
          return `${protocol}://127.0.0.1:${port}`
        }
      }
    }
    const portMatch = LISTEN_PORT_RE.exec(line)
    if (portMatch) {
      const port = Number(portMatch[1])
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        const protocol = /\bhttps\b/i.test(line) ? 'https' : 'http'
        return `${protocol}://127.0.0.1:${port}`
      }
    }
  }
  return null
}
