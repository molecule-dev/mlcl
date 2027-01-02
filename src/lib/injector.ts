/**
 * Injection engine - copies and adapts molecule files to target project
 *
 * The injector:
 * 1. Reads molecule package info via the scanner
 * 2. Copies source files to appropriate locations
 * 3. Transforms file content for target project structure
 * 4. Generates route wiring code (synthesized straight into the project's router)
 * 5. Creates SQL migration files if needed
 * 6. Installs dependencies automatically
 *
 * @module
 */

import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import {
  access,
  copyFile,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import { extendAppBonds } from './extend-app-bonds.js'

/**
 * Whether `candidate` resolves to a path INSIDE `baseDir` (the directory itself
 * counts as outside — it is not a file).
 *
 * The paths this file derives from package/registry METADATA (`molecule.
 * middlewareSetup.configFile`, a table's `sqlFile`) are data, and not
 * necessarily this repo's data: {@link scanPackage} falls back to the INSTALLED
 * package's own `package.json` `molecule` block for any package the registry
 * does not list, so a third-party package declares them. `join()` resolves a
 * `../…` happily, so an uncontained `join(projectPath, configFile)` writes the
 * declared content anywhere on the filesystem, and an uncontained read copies
 * any readable file into the project. Both sides are compared as RESOLVED
 * paths (`relative`), which is also what catches an ABSOLUTE declaration —
 * `join(base, '/etc/passwd')` silently folds it into `base`, so a prefix check
 * on the joined string would call an escape "inside".
 *
 * @param baseDir - The directory the path must stay within.
 * @param candidate - The declared path (absolute or relative).
 * @returns True when `candidate` is a path strictly inside `baseDir`.
 */
function isInside(baseDir: string, candidate: string): boolean {
  const inside = relative(baseDir, candidate)
  return inside !== '' && inside !== '..' && !inside.startsWith(`..${sep}`) && !isAbsolute(inside)
}

/**
 * Resolve a project-relative path declared by package metadata against the
 * project, or null when it escapes it — see {@link isInside} for why the
 * declared value cannot be trusted or prefix-checked.
 *
 * @param projectPath - The project the path must stay within.
 * @param relPath - The declared, project-relative path.
 * @returns The absolute target, or null when it is not inside the project.
 */
function containedProjectPath(projectPath: string, relPath: string): string | null {
  const target = join(projectPath, relPath)
  return isInside(projectPath, target) ? target : null
}

/**
 * The table-name segment of a migration FILENAME.
 *
 * A migration is written to `join(<project>/migrations, ◀name▶)`, and the name
 * carries a table name taken from package metadata — an unconstrained string
 * (`z.string()`), so `a/../../../../x` turned the write into an arbitrary file
 * write outside the project. A real table name never contains a path
 * separator, so the separators are flattened into `_` and the filename stays
 * one segment inside `migrations/`. The SAME transformation is applied by
 * {@link checkMigrationExists}, or a re-run would not recognize the migration
 * it wrote and would plan a duplicate.
 *
 * @param tableName - The table name as declared by the package/registry.
 * @returns A single-path-segment name safe to concatenate into the filename.
 */
function migrationFileTableSegment(tableName: string): string {
  return tableName.replace(/[\\/]+/g, '_')
}

import { generateCode, isAIAvailable } from './ai.js'
import { buildPackageContext, loadMoleculeMdBatch } from './ai-context.js'
import { assertRuntimePackages, projectApiRuntimeConfig } from './api-runtime.js'
import {
  appBondLocaleKeys,
  appLocaleDirectory,
  offeredSetupEntry,
  projectAppLocales,
  writeAppLocaleTypes,
  writeAppPackageLocales,
} from './app-locales.js'
import {
  type AuthContract,
  normalizeApiMountedRoutePath,
  readProjectAuthContract,
  renderApiAuthContractWrapper,
} from './auth-contract.js'
import {
  capabilityEntryFromRegistry,
  renderCapabilityBondHeader,
  renderPackageDeclarationsComment,
} from './capability-map.js'
import { defaultProviderEntries, defaultProviderFor } from './default-provider.js'
import { isExactVersion } from './exact-version.js'
import { extendApiRouter, scaffoldRouteList } from './extend-api-wiring.js'
import {
  exportedRouterValueNames,
  extractPackageSubpathImports,
  packageExportsSubpath,
  resolveExportedFeatureRouterName,
  routerWithAddedFeatures,
  routerWithFeatures,
} from './feature-routers.js'
import { formatGeneratedSource, sortImportStatements } from './format.js'
import { t } from './i18n.js'
import { generateLocaleArrayCode, SUPPORTED_LOCALES } from './locales.js'
import { readMigrateRunner } from './migrate-runner.js'
import { migrationDialectHeader, projectDatabasePackage } from './migration-dialect.js'
import { npmInstall } from './npm-install.js'
import { npmInstallRoot } from './npm-install-root.js'
import { deriveOptionalFeatures, requiredFeatureForPackage } from './optional-features.js'
import { planPackageWiring } from './package-wiring-plan.js'
import { requiredMoleculePeers, resolveMoleculePeerPin } from './peer-closure.js'
import {
  findRegistryPackage,
  getMoleculeVersion,
  getPackageStack,
  getRawRegistry,
  loadApiFrameworks,
  loadAppFrameworks,
  loadRegistry,
  packagesByRole,
  requirePackageByRole,
} from './registry.js'
import {
  renderBaseResourceContracts,
  updateResourceContractsContent,
} from './resource-contracts.js'
import { optionalPeersOf, scanExports, scanPackage, tablesCreatedBySql } from './scanner.js'
import type { InferredPackage } from './schema.js'
import {
  bindIntendedVersion,
  installedPackageRoots,
  isInsideDir,
  readPackageVersion,
  resolveSetupSqlSources,
} from './setup-sql.js'
import { rendererFramework, type RendererManifest } from './web-only.js'

// =============================================================================
// API Framework Configuration
// =============================================================================

/**
 * Framework-specific code patterns for API project generation.
 *
 * Decouples the injector from any single HTTP framework. Adding a new
 * framework (Fastify, Hono, etc.) requires only a new entry here.
 */
export interface ApiFrameworkConfig {
  /** Framework name (e.g. 'express') */
  name: string
  /** Import statement for the router module */
  routerImport: string
  /** Expression to create a new router instance */
  routerCreate: string
  /** Import statement for the middleware request handler type */
  middlewareTypeImport: string
  /** Type name for middleware handlers */
  middlewareType: string
  /** Import statement for the server module */
  serverImport: string
  /** Expression to create a new server/app instance */
  serverCreate: string
  /** Expression for built-in JSON body parser middleware */
  jsonBodyParser: string
  /** Error handler function signature */
  errorHandlerSignature: string
  /** Cast expression for the error handler */
  errorHandlerCast: string
}

/**
 * Load API framework configs from the registry.
 * The registry is the single source of truth for framework configurations.
 */
function getApiFrameworks(): Record<string, ApiFrameworkConfig> {
  const registryFrameworks = loadApiFrameworks()
  const result: Record<string, ApiFrameworkConfig> = {}
  for (const [key, fw] of Object.entries(registryFrameworks)) {
    result[key] = {
      name: fw.name,
      routerImport: fw.routerImport,
      routerCreate: fw.routerCreate,
      middlewareTypeImport: fw.middlewareTypeImport,
      middlewareType: fw.middlewareType,
      serverImport: fw.serverImport,
      serverCreate: fw.serverCreate,
      jsonBodyParser: fw.jsonBodyParser,
      errorHandlerSignature: fw.errorHandlerSignature,
      errorHandlerCast: fw.errorHandlerCast,
    }
  }
  return result
}

const DEFAULT_API_FRAMEWORK = 'express'

/**
 * Read the API framework from a target project's package.json.
 * Falls back to 'express' if not specified.
 */
export function getProjectApiFramework(projectPath: string): string {
  try {
    const pkg = JSON.parse(readFileSync(join(projectPath, 'package.json'), 'utf-8'))
    return (pkg.molecule?.apiFramework as string) ?? DEFAULT_API_FRAMEWORK
  } catch (_error) {
    // package.json absent or unparseable — safe to fall back to express default
    return DEFAULT_API_FRAMEWORK
  }
}

/**
 * Read the app framework from a target project's package.json.
 *
 * App projects record it in `molecule.framework` (every scaffold does), which is
 * how generated app code learns the platform it runs on — Vite serves assets
 * under `import.meta.env.BASE_URL`, Expo has no document base at all.
 *
 * @param projectPath - The app workspace.
 * @returns The registry app-framework key, or undefined when the manifest names none.
 */
export function getProjectAppFramework(projectPath: string): string | undefined {
  const framework = readRendererManifest(projectPath).molecule?.framework
  return typeof framework === 'string' && framework ? framework : undefined
}

/** The project manifest fields that identify the renderer and its declared packages. */
function readRendererManifest(projectPath: string): RendererManifest {
  try {
    const manifest: RendererManifest | null = JSON.parse(
      readFileSync(join(projectPath, 'package.json'), 'utf-8'),
    )
    return manifest ?? {}
  } catch (_error) {
    // No readable manifest establishes a renderer or a declared provider.
    return {}
  }
}

/**
 * Get the framework config for a given API framework name.
 * Throws if the framework is not supported.
 */
function getApiFrameworkConfig(apiFramework: string): ApiFrameworkConfig {
  const frameworks = getApiFrameworks()
  const fw = frameworks[apiFramework]
  if (!fw) {
    throw new Error(
      `Unsupported API framework: ${apiFramework}. Supported: ${Object.keys(frameworks).join(', ')}`,
    )
  }
  return fw
}

// =============================================================================
// AI System Prompts
// =============================================================================

function buildWrapperPrompt(): string {
  const resourcePkg = requirePackageByRole('api', 'infrastructure', 'resource')
  return `You are a code generator for the molecule framework.
Generate resource wrapper files that bridge molecule packages to the project structure.

Rules:
- If the package exports createRequestHandlerMap, call it with createRequestHandler from ${resourcePkg}
- If it exports requestHandlerMap directly, re-export it
- Re-export any extra exports described in README.md (like authorization)
- Output ONLY the TypeScript code, no explanation`
}

export interface InjectionPlan {
  molecule: string
  moleculePackage: InferredPackage
  files: FileOperation[]
  dependencies: DependencyChange[]
  migrations: MigrationFile[]
  bondSetup: BondSetup | null
  conflicts: Conflict[]
  /**
   * Resource migrations that could NOT be planned because the package's SQL
   * file could not be read — one message per file (naming every table it
   * serves). A migration absent from `migrations` for this reason must surface
   * as a FAILED injection (the resource's table would be missing at runtime),
   * not a silent success; the inject command warns on each and exits 1.
   */
  migrationFailures?: string[]
  /**
   * Operator-facing notes that are NOT failures — one per condition the run
   * carried on through (for example a stale installed copy whose own dependency
   * metadata was therefore not written). The inject command prints each under
   * its warnings heading; the exit status is unaffected.
   */
  warnings?: string[]
}

export interface FileOperation {
  /** `delete` removes a file the plan replaces (a rollback restores it). */
  action: 'create' | 'modify' | 'copy' | 'transform' | 'delete'
  sourcePath?: string
  targetPath: string
  content?: string
  description: string
  transformations?: FileTransformation[]
  /** An app-owned source must still be absent when a synthesized plan is written. */
  createOnly?: boolean
}

export interface FileTransformation {
  type: 'replace-import' | 'replace-path' | 'replace-string'
  from: string
  to: string
}

export interface DependencyChange {
  name: string
  version: string
  type: 'dependency' | 'devDependency' | 'peerDependency'
}

export interface MigrationFile {
  name: string
  content: string
  /** The table the file is named after — the first one it creates. */
  tableName: string
  /** Every table the file creates; absent on plans built before this field existed. */
  tables?: string[]
}

export interface BondSetup {
  providerPackage: string
  interfacePackage: string
  interfaceType: string
  setupCode: string
}

export interface Conflict {
  path: string
  message: string
  resolution?: 'skip' | 'overwrite' | 'merge'
}

export interface InjectionResult {
  success: boolean
  filesCreated: string[]
  filesModified: string[]
  errors: string[]
  warnings: string[]
}

export interface InjectionOptions {
  dryRun?: boolean
  force?: boolean
  autoInstall?: boolean
  verbose?: boolean
}

/** The package root a plan may read, plus the copies it had to skip. */
export interface MoleculePackageLookup {
  /** The usable root, or null when no copy qualifies. */
  path: string | null
  /** Versions of copies that exist but do not declare the intended version. */
  foundVersions: string[]
}

/**
 * Find molecule package path in node_modules or via file: protocol paths.
 * Walks up the directory tree to handle npm workspaces where packages
 * are hoisted to the workspace root's node_modules. Also checks the
 * project's package.json for file: protocol entries (monorepo dev).
 *
 * @param moleculeName - The `@molecule/*` package to locate.
 * @param projectPath - The api workspace whose manifest declares it.
 * @returns The package root, or null when it is not reachable.
 */
export async function findMoleculePackage(
  moleculeName: string,
  projectPath: string,
): Promise<string | null> {
  return (await resolveMoleculePackage(moleculeName, projectPath)).path
}

/**
 * Locate the copy of `moleculeName` a plan may read, bound to the EXACT version
 * the invocation is pinning when it knows one.
 *
 * The injector is the third writer of a package's SQL. The preflight and the
 * `__setup__/` copier both resolve bytes through {@link resolveSetupSqlSources},
 * which refuses a root whose own `package.json` is not the intended version;
 * this planner used to take the NEAREST walk-up copy whatever its version, so a
 * `--skip-install` scaffold beside an older fleet install wrote that release's
 * migrations beside the pinned release's code (`__setup__/` came from 1.0.4, the
 * migration replaying before it came from 1.0.0). The same contract applies
 * here: an installed/source/registry root must declare the intended version to
 * be usable, a matching copy further up still counts, and nothing matching is a
 * refusal — never another version's schema.
 *
 * Without an exact version to bind to (an un-pinned manifest, a `file:` pin the
 * project declared itself), the nearest copy is what the app will run, so it is
 * used as before.
 *
 * @param moleculeName - The `@molecule/*` package to locate.
 * @param projectPath - The api workspace whose manifest declares it.
 * @param version - The exact version the caller is pinning, when it knows one.
 * @returns The usable root (or null) and the versions that were found instead.
 */
export async function resolveMoleculePackage(
  moleculeName: string,
  projectPath: string,
  version?: string,
): Promise<MoleculePackageLookup> {
  const foundVersions: string[] = []
  const exact = isExactVersion(version)
  const matches = (root: string): boolean => {
    const declared = readPackageVersion(root)
    if (declared === version) return true
    foundVersions.push(declared ?? 'of unknown version')
    return false
  }

  if (exact) {
    // The SAME roots the setup-SQL preflight walks (Node's own resolution), so
    // the planner and the copier can only ever read a matching root.
    for (const root of installedPackageRoots(projectPath, moleculeName)) {
      if (matches(root)) return { path: root, foundVersions }
    }
  } else {
    // No exact version to bind to: the nearest copy is what the app will run.
    let current = projectPath
    const stop = dirname(current) === current ? current : '/'
    while (current !== stop) {
      const candidate = join(current, 'node_modules', moleculeName)
      try {
        await access(candidate)
        return { path: candidate, foundVersions }
      } catch (_error) {
        // access() throws when the candidate doesn't exist — safe to walk up
      }
      const parent = dirname(current)
      if (parent === current) break
      current = parent
    }
  }

  // Check file: protocol paths in package.json (for --skip-install / monorepo
  // dev). An explicit local dependency is what the project declared, so it wins
  // — but when the caller names a version it must still declare that version.
  try {
    const packageJsonPath = join(projectPath, 'package.json')
    const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
    const declared =
      packageJson.dependencies?.[moleculeName] ?? packageJson.devDependencies?.[moleculeName]
    if (typeof declared === 'string' && declared.startsWith('file:')) {
      const filePath = declared.slice(5) // Remove 'file:' prefix
      const resolved = filePath.startsWith('/') ? filePath : join(projectPath, filePath)
      try {
        await access(resolved)
        if (!exact || matches(resolved)) return { path: resolved, foundVersions }
      } catch (_error) {
        // file: path not accessible — safe to skip, other resolution paths follow
      }
    }
  } catch (_error) {
    // package.json absent or unreadable — safe to skip, other resolution paths follow
  }

  // Final directory lookup: use the centralized registry's `path` field, which
  // points at the canonical location of each @molecule/* package in the
  // monorepo (e.g. `packages/api/core/entitlements`). Resolved relative
  // to the molecule monorepo dir (overridable via MOLECULE_PACKAGES_DIR).
  // The planner can also use registry metadata directly when this checkout
  // and node_modules are both absent.
  //
  // Gated on the project actually declaring the dependency — otherwise an
  // unrelated empty directory would resolve to the workspace's molecule
  // copy and surface a "found" result the caller never asked for.
  let projectDeclaresDependency = false
  try {
    const packageJsonPath = join(projectPath, 'package.json')
    const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
    projectDeclaresDependency =
      packageJson.dependencies?.[moleculeName] !== undefined ||
      packageJson.devDependencies?.[moleculeName] !== undefined
  } catch (_error) {
    // No package.json — treat as not declared, fall through to null.
  }
  if (projectDeclaresDependency) {
    try {
      const entry = findRegistryPackage(moleculeName)
      if (entry?.path) {
        try {
          await access(entry.path)
          if (!exact || matches(entry.path)) return { path: entry.path, foundVersions }
        } catch (_error) {
          // registry path not accessible (unusual — registry is sync'd); safe to fall through
        }
      }
    } catch (_error) {
      // registry unreadable — safe to give up and return null
    }
  }

  return { path: null, foundVersions }
}

/** What a caller knows about the versions it is pinning — see {@link planInjection}. */
export interface PlanInjectionOptions {
  /**
   * The exact version this invocation is pinning for each molecule: the
   * project manifest's own pin, the selection `create`/`add` is about to write.
   * A molecule with an entry here has its setup SQL read from the version-bound
   * resolver at exactly that version — an installed/source copy that declares
   * it, else the registry's bundled bytes for it. Absent or `undefined` keeps
   * the previous behaviour (read the copy on disk).
   */
  versions?: Readonly<Record<string, string | undefined>>
  /**
   * The registry slice to resolve bundled setup SQL against. Defaults to
   * {@link loadRegistry}; tests pass their own so a fixture package can declare
   * `setupSql` without touching the real registry.
   */
  packages?: readonly InferredPackage[]
}

/**
 * Plan injection for an installed molecule or a package pinned by the CLI registry.
 *
 * @param moleculeName - The package to inject.
 * @param projectPath - The api workspace to inject into.
 * @param sharedCodeDir - Framework shared-code subdirectory, when any.
 * @param options - The exact versions this invocation is pinning, when known.
 * @returns The plan; a plan whose package could not be resolved contributes
 *   nothing and carries the reason in `conflicts`.
 */
export async function planInjection(
  moleculeName: string,
  projectPath: string,
  sharedCodeDir?: string,
  options?: PlanInjectionOptions,
): Promise<InjectionPlan> {
  const plan: InjectionPlan = {
    molecule: moleculeName,
    moleculePackage: null as unknown as InferredPackage,
    files: [],
    dependencies: [],
    migrations: [],
    bondSetup: null,
    conflicts: [],
  }

  // The name is data (see isPackageNameShaped) and every path, identifier and
  // dependency key below is derived from it, so it is checked before any of them
  // exists. The refusal rides the resolution-failure channel the inject command
  // already warns on and exits non-zero for — and a plan with no package
  // contributes no files to execute, so `--force` cannot carry it past this.
  if (!isPackageNameShaped(moleculeName)) {
    plan.conflicts.push({
      path: moleculeName,
      message:
        `"${moleculeName}" is not a package name — its segments become paths and identifiers ` +
        'inside the project, so a name carrying a path separator or a ".." segment is refused.',
    })
    return plan
  }

  // The version this invocation is pinning. An exact pin IS that version. A
  // version RANGE still names the set the app accepts, so it binds to the copy
  // Node resolves for the project when that copy is inside the range, else to
  // the registry's own pin when THAT is inside it; a range nothing available
  // satisfies is refused naming what was found, and a spec that names no
  // evaluable version at all (`file:`, `workspace:*`, a dist-tag) stays unbound
  // and keeps the nearest-copy contract (P18 r11 review, R11-6).
  const registryPackage = findRegistryPackage(moleculeName)
  const registryPin = registryPackage ? getMoleculeVersion(moleculeName) : undefined
  const binding = bindIntendedVersion({
    packageName: moleculeName,
    pin: options?.versions?.[moleculeName],
    projectPath,
    registryPin,
  })
  if (binding.kind === 'refused') {
    plan.conflicts.push({ path: moleculeName, message: binding.message })
    return plan
  }
  const intendedVersion = binding.kind === 'bound' ? binding.version : undefined

  // Prefer a copy at the intended version, then the one the project resolves.
  // The registry can stand in for an absent package only at the intended pin.
  // The fallback copy's version still cannot supply the pinned setup SQL.
  const lookup = await resolveMoleculePackage(moleculeName, projectPath, intendedVersion)
  const registryMatchesPin = intendedVersion !== undefined && intendedVersion === registryPin
  const packagePath =
    lookup.path ??
    (intendedVersion !== undefined ? await findMoleculePackage(moleculeName, projectPath) : null)
  if (packagePath) {
    try {
      const scanned = await scanPackage(packagePath)
      // The manifest name also becomes a generated import and dependency key.
      if (!isPackageNameShaped(scanned.name)) {
        plan.conflicts.push({
          path: packagePath,
          message:
            `the package at ${packagePath} declares the name "${String(scanned.name)}", which is not a ` +
            'package name — refusing to inject it.',
        })
        return plan
      }
      scanned.exports = await packageExports(scanned)
      plan.moleculePackage = scanned
    } catch (error) {
      plan.conflicts.push({
        path: packagePath,
        message: t('lib.injector.errors.scanFailed', { error: String(error) }),
      })
      return plan
    }
  } else if (registryMatchesPin && registryPackage) {
    const metadata = registryPackage.molecule
    plan.moleculePackage = {
      ...registryPackage,
      type: metadata?.type === 'provider' ? 'bond' : registryPackage.type,
      version: intendedVersion,
      tables: registryPackage.tables.map((table) => ({
        ...table,
        sqlFile: join(registryPackage.path, table.sqlFile),
      })),
      dependencies: metadata?.thirdPartyDependencies?.dependencies ?? {},
      peerDependencies: {
        ...metadata?.thirdPartyDependencies?.peerDependencies,
        ...Object.fromEntries(
          (metadata?.moleculePeers ?? []).map((peer) => [peer, getMoleculeVersion(peer)]),
        ),
      },
    }
  } else {
    plan.conflicts.push({
      path: moleculeName,
      message: intendedVersion
        ? t('lib.injector.errors.packageVersionNotFound', {
            name: moleculeName,
            version: intendedVersion,
            found: [...new Set(lookup.foundVersions)].join(', ') || 'no copy',
          })
        : t('lib.injector.errors.packageNotFound', { name: moleculeName }),
    })
    return plan
  }

  const pkg = plan.moleculePackage
  const packageRoot = pkg.path

  // The SQL this plan writes into `migrations/` comes from the SAME version-bound
  // resolver the preflight and `__setup__/` copier use, at the exact version the
  // caller is pinning: an installed/source copy that declares it, else the
  // registry's bundled bytes for it, else a problem (never another release's
  // bytes). Resolved lazily, per file, so a file whose migration already exists
  // is never resolved or judged (r6 acceptance review, F1: nothing replays a
  // plan that writes nothing).
  //
  // A package the registry does not describe (`registry.json` has no entry, or
  // declares no SQL for it: a test fixture's, a third party's, a package whose
  // SQL metadata predates this registry) has no bundle and no declared file list
  // to resolve against — so its own copy on disk is the only source. That copy
  // is NOT necessarily the pinned release: `resolveMoleculePackage` falls back to
  // the nearest one for the METADATA, which is safe to read and unsafe to copy.
  // The fallback reader below therefore re-checks the copy's own version for
  // every file and refuses rather than writing another release's schema beside
  // the pinned code (P18 r11 review, R11-5).
  const registryEntry = options?.packages
    ? options.packages.find((entry) => entry.name === moleculeName)
    : registryPackage
  let setupSqlResolution: Awaited<ReturnType<typeof resolveSetupSqlSources>> | undefined
  const readSetupSql =
    intendedVersion === undefined
      ? undefined
      : registryEntry && registryEntry.tables.length > 0
        ? async (relativeFile: string): Promise<{ sql: string } | { problem: string }> => {
            setupSqlResolution ??= await resolveSetupSqlSources({
              projectPath,
              packageNames: [moleculeName],
              versions: { [moleculeName]: intendedVersion },
              packages: options?.packages,
            })
            const normalized = relativeFile.split(sep).join('/')
            const source = setupSqlResolution.sources.find(
              (candidate) => candidate.sqlFile === normalized || candidate.sqlFile === relativeFile,
            )
            if (source) return { sql: source.sql }
            const problem = setupSqlResolution.problems.find(
              (candidate) =>
                candidate.sqlFile === undefined ||
                candidate.sqlFile === normalized ||
                candidate.sqlFile === relativeFile,
            )
            return {
              problem:
                problem?.message ??
                t('lib.injector.errors.setupSqlUnavailable', {
                  name: moleculeName,
                  file: relativeFile,
                  version: intendedVersion,
                }),
            }
          }
        : async (relativeFile: string): Promise<{ sql: string } | { problem: string }> => {
            const copyVersion = readPackageVersion(packageRoot)
            if (copyVersion !== intendedVersion)
              return {
                problem: t('lib.injector.errors.setupSqlVersionSkewed', {
                  name: moleculeName,
                  version: intendedVersion,
                  copyVersion: copyVersion ?? t('lib.injector.errors.unknownVersion'),
                  path: packageRoot,
                }),
              }
            const file = join(packageRoot, relativeFile)
            if (!isInsideDir(packageRoot, file))
              return {
                problem:
                  `${moleculeName} declares ${relativeFile} outside ${packageRoot} — refusing to ` +
                  'read it; fix the package metadata.',
              }
            try {
              return { sql: await readFile(file, 'utf-8') }
            } catch (error) {
              return {
                problem:
                  `Cannot read ${moleculeName}:${relativeFile} from ${packageRoot} (${String(error)}) — ` +
                  'reinstall the package and re-run.',
              }
            }
          }

  // Plan file operations based on package type
  if (pkg.type === 'resource' && pkg.molecule?.middlewareMountPath) {
    // Router-factory resource (e.g. api-resource-invoice's createInvoiceRouter):
    // mounts as a route set at its registry-declared path, same as route-set
    // middleware — the App/Resource requestHandlerMap convention doesn't apply.
    await planMiddlewareInjection(plan, pkg, projectPath)
  } else if (pkg.type === 'bond') {
    await planBondInjection(plan, pkg, projectPath, sharedCodeDir)
  } else if (pkg.type === 'middleware') {
    await planMiddlewareInjection(plan, pkg, projectPath)
  }
  if (pkg.tables.length > 0) {
    const database = await projectDatabasePackage(projectPath)
    if (
      (pkg.type === 'resource' && !pkg.molecule?.middlewareMountPath) ||
      database === '@molecule/api-database-d1'
    ) {
      await planSqlMigrations(plan, pkg, projectPath, database, readSetupSql)
    }
  }

  // Add the main package as dependency. The pin is the INTENDED exact version
  // when the caller named one: a copy of another release must never replace the
  // dependency the project asked for, even where its code is safe to read.
  plan.dependencies.push({
    name: pkg.name,
    version: pkg.name === moleculeName && intendedVersion ? intendedVersion : `${pkg.version}`,
    type: 'dependency',
  })

  // Whose dependency metadata may be written. `pkg` is the copy the walk-up
  // found, and it is only that release's manifest: when it is NOT the pinned
  // release, its `dependencies`/`peerDependencies` describe a different version —
  // a 1.0.0 copy's `left-pad 1.0.0` beside a 2.0.0 pin installs a dependency the
  // pinned code never declared. Ask for the pinned release's own manifest when one
  // is reachable; when there is none, write no dependency metadata and say so
  // (r10 acceptance review, F11).
  const versionSkewed =
    intendedVersion !== undefined &&
    pkg.name === moleculeName &&
    `${pkg.version}` !== intendedVersion
  const pinnedMetadata = versionSkewed
    ? await readDependencyMetadataAtVersion(
        moleculeName,
        intendedVersion,
        projectPath,
        registryEntry?.path,
      )
    : undefined
  const peerMetadata = versionSkewed
    ? (pinnedMetadata?.peerDependencies ?? {})
    : pkg.peerDependencies
  // An optional peer is an add-on the package works without: every framework binding peers on
  // the IDE, code-editor and live-preview cores, so installing optional peers gave each fresh
  // app those three packages, whose locale bonds were then planned but never installed and
  // `inject` failed. A project that wants one installs it by name.
  const optionalPeers = new Set(
    versionSkewed
      ? (pinnedMetadata?.optionalPeerDependencies ?? [])
      : (pkg.optionalPeerDependencies ?? []),
  )

  // Add required peer dependencies (internal `dependencies` of a `@molecule/*` package
  // are already installed transitively by npm and never imported directly by app code).
  for (const [name, version] of Object.entries(peerMetadata)) {
    if (optionalPeers.has(name)) continue
    plan.dependencies.push({ name, version: version as string, type: 'peerDependency' })
  }

  const closureRegistry = options?.packages
    ? new Map(options.packages.map((p) => [p.name, p]))
    : undefined

  if (versionSkewed && !pinnedMetadata) {
    // The pinned release's manifest is not on disk, so its third-party peers
    // cannot be named. The @molecule peers CAN be: registry.json records each
    // package's REQUIRED molecule peers together with the version it pins (the
    // same list `ensureMoleculePeerClosure` closes a scaffold with), so core and
    // bond peers still land at their registry pins.
    for (const peer of registryEntry?.molecule?.moleculePeers ?? []) {
      plan.dependencies.push({
        name: peer,
        version: resolveMoleculePeerPin(
          peer,
          closureRegistry,
          versionSkewed && !pinnedMetadata ? undefined : projectPath,
        ),
        type: 'peerDependency',
      })
    }
    plan.warnings = [
      ...(plan.warnings ?? []),
      t('lib.injector.warnings.versionSkewedDependencies', {
        name: moleculeName,
        version: intendedVersion!,
        copyVersion: `${pkg.version}` || 'of unknown version',
        path: packageRoot,
        // What this plan did about the copy's own SQL. Saying nothing was how a
        // stale release's schema could be called "not copied" while it was
        // (P18 r11 review, R11-5).
        sql:
          registryEntry && registryEntry.tables.length > 0
            ? registryEntry.molecule?.setupSqlVersion === intendedVersion ||
              registryEntry.molecule?.setupSqlByVersion?.[intendedVersion!]
              ? " Its setup SQL is bound to the pin — a copy at exactly that version, or registry.json's bundle for it — never this copy's."
              : " No copy or bundle of the pin's setup SQL is reachable, so its migration is refused rather than written from this copy."
            : '',
      }),
    ]
  }

  // Close transitive required `@molecule/*` peers through `peer-closure.ts` so `--legacy-peer-deps`
  // installs never leave a required runtime import (such as `@molecule/api-secrets`) absent while
  // keeping optional peers strictly optional.
  const plannedNames = new Set(plan.dependencies.map((d) => d.name))
  const moleculeSeeds = [...plannedNames].filter((name) => name.startsWith('@molecule/'))
  if (moleculeSeeds.length > 0) {
    const transitiveRequired = requiredMoleculePeers(moleculeSeeds, closureRegistry, {
      ...(versionSkewed && !pinnedMetadata ? {} : { projectDir: projectPath }),
    })
    for (const peer of transitiveRequired) {
      if (plannedNames.has(peer) || optionalPeers.has(peer)) continue
      plannedNames.add(peer)
      plan.dependencies.push({
        name: peer,
        version: resolveMoleculePeerPin(
          peer,
          closureRegistry,
          versionSkewed && !pinnedMetadata ? undefined : projectPath,
        ),
        type: 'peerDependency',
      })
    }
  }

  return plan
}

/**
 * The dependency metadata a package's own manifest declares at `version`.
 *
 * Used only when the copy the injector scanned is another release: the manifest
 * at the PIN is the one whose dependencies the pinned code was written against.
 * Every root the setup-SQL resolver walks is consulted, plus the registry's
 * source path, and a root that does not declare `version` is never a candidate —
 * so this can only ever return the pinned release's own words, never a
 * neighbouring release's.
 *
 * @param name - The package.
 * @param version - The exact (intended) version.
 * @param projectPath - The api workspace (for Node's walk-up).
 * @param registryPath - The registry's source path for the package, if it has one.
 * @returns Its dependency maps and root, or null when no such copy is reachable.
 */
async function readDependencyMetadataAtVersion(
  name: string,
  version: string,
  projectPath: string,
  registryPath: string | undefined,
): Promise<{
  dependencies: Record<string, string>
  peerDependencies: Record<string, string>
  optionalPeerDependencies: string[]
  path: string
} | null> {
  const roots = [
    ...new Set([
      ...installedPackageRoots(projectPath, name),
      ...(registryPath ? [registryPath] : []),
    ]),
  ]
  for (const root of roots) {
    if (readPackageVersion(root) !== version) continue
    try {
      const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf-8')) as {
        dependencies?: Record<string, unknown>
        peerDependencies?: Record<string, unknown>
        peerDependenciesMeta?: unknown
      }
      return {
        dependencies: stringRecord(manifest.dependencies),
        peerDependencies: stringRecord(manifest.peerDependencies),
        optionalPeerDependencies: optionalPeersOf(manifest.peerDependenciesMeta),
        path: root,
      }
    } catch (_error) {
      // An unreadable manifest cannot be shown to be the pinned release's.
    }
  }
  return null
}

/**
 * A manifest field as `name → version`, dropping anything not a string.
 *
 * @param value - The parsed manifest field.
 * @returns The entries that are string values.
 */
function stringRecord(value: Record<string, unknown> | undefined): Record<string, string> {
  const record: Record<string, string> = {}
  for (const [key, entry] of Object.entries(value ?? {})) {
    if (typeof entry === 'string') record[key] = entry
  }
  return record
}

export { tablesCreatedBySql } from './scanner.js'

/**
 * A package's tables ordered so each comes after the tables its SQL references
 * (`REFERENCES "other"`). A table whose file cannot be read keeps its place; the
 * caller reports it. A cycle keeps the listed order.
 *
 * `readSql` is how the caller makes the ORDER come from the same bytes the
 * migrations will be written from. Without it each file is read from disk at
 * `sqlFile` — the copy the walk-up found, which may be another release: a stale
 * ancestor that lacks a newer file reads as `''`, its `REFERENCES` are invisible,
 * and the file that needs the referenced table is planned first (r10 acceptance
 * review, F1). The versioned writer therefore passes the same resolver it writes
 * from, and an unresolvable file reads as `''` here too — the writer then refuses
 * it, so no wrong-order app is ever produced silently.
 *
 * @param tables - The package's tables.
 * @param readSql - Reads one table's SQL (absolute `sqlFile` in, SQL out), or
 *   absent to read the file from disk.
 * @returns The same tables, dependencies first.
 */
export async function tablesInDependencyOrder<T extends { name: string; sqlFile?: string }>(
  tables: readonly T[],
  readSql?: (sqlFile: string) => Promise<string>,
): Promise<T[]> {
  const names = new Set(tables.map((t) => t.name))
  // Two entries can name the same table and be different things — the scaffold
  // lists `record_labels` twice, once from the file that creates it and once from
  // the file that only adds a column (`records_position.sql`). Keyed by NAME
  // alone, the second entry was silently dropped (its `state` was already set),
  // so the upgrade SQL never reached the plan. Identity is the entry: name + file.
  const key = (table: T): string => `${table.name}\u0000${table.sqlFile ?? ''}`
  const refs = new Map<string, string[]>()
  for (const table of tables) {
    let sql = ''
    if (table.sqlFile) {
      try {
        sql = readSql ? await readSql(table.sqlFile) : await readFile(table.sqlFile, 'utf-8')
      } catch (_error) {
        // Unreadable here: the migration loop reports it with its reason.
        sql = ''
      }
    }
    refs.set(
      key(table),
      [...sql.matchAll(/REFERENCES\s+["`]?([A-Za-z_][A-Za-z0-9_]*)["`]?/gi)]
        .map((m) => m[1])
        .filter((n) => n !== table.name && names.has(n)),
    )
  }
  const ordered: T[] = []
  const state = new Map<string, 'visiting' | 'done'>()
  // A reference names a TABLE, not an entry: the first entry for it carries the
  // dependency, and either order between two entries of the same name is safe.
  const byName = new Map<string, T>()
  for (const table of tables) if (!byName.has(table.name)) byName.set(table.name, table)
  const visit = (table: T): void => {
    if (state.get(key(table))) return
    state.set(key(table), 'visiting')
    for (const dep of refs.get(key(table)) ?? []) {
      const next = byName.get(dep)
      if (next && !state.get(key(next))) visit(next)
    }
    state.set(key(table), 'done')
    ordered.push(table)
  }
  tables.forEach(visit)
  return ordered
}

/**
 * A setup file's bytes, bound to the exact version the caller is pinning.
 *
 * Returns its SQL, or the resolver's problem when no copy/bundle at that
 * version supplies it — never another release's bytes.
 */
type SetupSqlReader = (relativeFile: string) => Promise<{ sql: string } | { problem: string }>

/**
 * Plan the migrations a package needs when installed into an API.
 *
 * @param plan - The plan to add migrations to.
 * @param pkg - The scanned package (metadata; its own SQL is used only when `readSetupSql` is absent).
 * @param projectPath - The api workspace receiving `migrations/`.
 * @param database - The selected database bond.
 * @param readSetupSql - The version-bound byte reader, when the caller names a version.
 */
async function planSqlMigrations(
  plan: InjectionPlan,
  pkg: InferredPackage,
  projectPath: string,
  database: string | null,
  readSetupSql?: SetupSqlReader,
): Promise<void> {
  // Plan SQL migrations — in dependency order, each with its own timestamp. Every table
  // used to get the same Date.now(), so the files sorted by NAME, and
  // `comment_numbers` (a foreign key to `comments`) ran first and failed on a fresh
  // Postgres database: the API never booted (X1 flash-m38, 2026-10-16).
  //
  // ONE migration per distinct SQL FILE, not per table entry. A package's `tables`
  // metadata names a multi-table file once per table (`records.sql` → `records`
  // AND `record_labels`), and the per-table loop copied the whole file once per
  // entry — two byte-identical migrations for one schema file (X0
  // xr-molecule-flash-l03: the restored pair each told the model the other was the
  // creator and to delete it, and obeying both left the app with no `records`).
  // The file is named after the FIRST table it creates and covers the rest.
  //
  // D1 uses Wrangler instead of an in-app migration runner. Translate the
  // package SQL before writing it so Wrangler can execute the file directly.
  const dialectHeader = migrationDialectHeader(database)
  const translate =
    database === '@molecule/api-database-d1'
      ? (await import('@molecule/api-database-sqlite/utilities.js')).translateDdlToSqlite
      : undefined
  const baseTimestamp = Date.now()
  let fileIndex = 0
  // sqlFile → every table entry the package declares for it, in metadata order.
  const tablesByFile = new Map<string, typeof pkg.tables>()
  for (const table of pkg.tables) {
    if (!table.sqlFile) continue
    tablesByFile.set(table.sqlFile, [...(tablesByFile.get(table.sqlFile) ?? []), table])
  }
  // Dependency order across FILES: a package's `tables` order is not enough, and with
  // several entries pointing at one file the same file must not be ordered twice.
  //
  // The order is derived from the SAME bytes this plan writes. Reading the copy on
  // disk orders by a possibly different release: a stale ancestor that lacks a
  // newer file reads it as `''`, its `REFERENCES` vanish, and the referencing file
  // is emitted first — the app exits 0 at create and then never boots
  // (r10 acceptance review, F1 / X1 flash-m38).
  const readOrderedSql = readSetupSql
    ? async (sqlFile: string): Promise<string> => {
        const resolved = await readSetupSql(relative(pkg.path, sqlFile))
        return 'sql' in resolved ? resolved.sql : ''
      }
    : undefined
  const byFile = [...tablesByFile.values()].map((tables) => tables[0])
  for (const first of await tablesInDependencyOrder(byFile, readOrderedSql)) {
    const sqlFile = first.sqlFile
    if (!sqlFile) continue
    const group = tablesByFile.get(sqlFile) ?? [first]
    // The SQL path is metadata too (see {@link isInside}), and it is read and
    // then written into the project as a migration: a `../…` escape copies a
    // file from OUTSIDE the package — `/etc/passwd`, another project's
    // `.env` — into the user's repo, where it is committed. Refuse it as the
    // unreadable-SQL failure it is (the migration cannot be produced).
    if (!isInside(pkg.path, sqlFile)) {
      plan.migrationFailures = [
        ...(plan.migrationFailures ?? []),
        `${group.map((t) => t.name).join(', ')}: ${sqlFile} is outside ${pkg.path} — refusing to read it`,
      ]
      continue
    }
    try {
      // The bytes are the ones the project PINS, not whichever copy the walk-up
      // found: the same version-bound resolver the preflight and copier use.
      // Without an intended version (an un-pinned project, a `file:` dependency
      // the project declared itself) the copy the app will run is read as before.
      let sqlContent: string
      if (readSetupSql) {
        const resolved = await readSetupSql(relative(pkg.path, sqlFile))
        if ('problem' in resolved) {
          plan.migrationFailures = [
            ...(plan.migrationFailures ?? []),
            `${group.map((t) => t.name).join(', ')}: ${resolved.problem}`,
          ]
          continue
        }
        sqlContent = resolved.sql
      } else {
        sqlContent = await readFile(sqlFile, 'utf-8')
      }
      // The file's own first CREATE TABLE names the migration; metadata order is
      // only the fallback for SQL the parser cannot read. Every table the SQL
      // creates is checked for an existing migration, so a re-run recognizes the
      // single file it wrote.
      const created = tablesCreatedBySql(sqlContent)
      const tableName = created[0] ?? group[0].name
      const covered = [...new Set([...created, ...group.map((t) => t.name)])]
      const timestamp = baseTimestamp + fileIndex++
      // The table name is interpolated into a FILE NAME below; flatten any
      // path separator in it so the migration stays inside `migrations/`
      // (see {@link migrationFileTableSegment}).
      const migrationName = `${timestamp}_create_${migrationFileTableSegment(tableName)}_table.sql`

      // Check for an existing migration — against EVERY table the file creates,
      // not only the one it is named after.
      const migrationsDir = join(projectPath, 'migrations')
      const existingMigration = await existingMigrationCovering(migrationsDir, covered)
      if (existingMigration) {
        plan.conflicts.push({
          path: existingMigration.file,
          message: t('lib.injector.errors.migrationExists', { table: existingMigration.table }),
          resolution: 'skip',
        })
      } else {
        plan.migrations.push({
          name: migrationName,
          content: `${dialectHeader}${translate ? translate(sqlContent) : sqlContent}`,
          tableName,
          tables: covered,
        })
      }
    } catch (error) {
      // A migration whose SQL file cannot be read must not vanish into a
      // console.warn: the preview omits it, the injection exits 0, and the
      // resource's table is missing at runtime ("relation does not exist").
      // Record it on the plan — the inject command warns on each entry and
      // fails the request with exit 1, the same policy an unresolvable
      // package gets.
      plan.migrationFailures = [
        ...(plan.migrationFailures ?? []),
        `${group.map((t) => t.name).join(', ')}: could not read ${sqlFile} — ${String(error)}`,
      ]
    }
  }
}

/**
 * Plan injection for a Bond/Provider type molecule
 */
async function planBondInjection(
  plan: InjectionPlan,
  pkg: InferredPackage,
  projectPath: string,
  sharedCodeDir?: string,
): Promise<void> {
  const bondName = extractBondName(pkg.name)

  // A provider the registry marks `bondWiring.type: 'none'` is wired by the project
  // itself, never into src/bonds/ — test tooling such as the e2e bonds, which the
  // scaffolded e2e/bonds.ts wires at test time. Wiring it here would import a Node
  // test driver (and Playwright) into the app's client bundle (found 2026-09-12:
  // `vite build` failed resolving playwright-core's internals).
  const wiring = (pkg.molecule?.bondWiring ??
    findRegistryPackage(pkg.name)?.molecule?.bondWiring) as { type?: string } | undefined
  if (wiring?.type === 'none') return

  // Primary: use registry `implements` field (single source of truth)
  // Check both the package's own molecule metadata and the centralized registry
  const registryImplements =
    pkg.molecule?.implements ?? findRegistryPackage(pkg.name)?.molecule?.implements

  // Fallback: infer the interface package from the package name pattern
  // @molecule/api-emails-sendgrid -> @molecule/api-emails
  // @molecule/api-payments-stripe -> @molecule/api-payments
  const categoryMatch = registryImplements ? null : pkg.name.match(/@molecule\/(api|app)-([^-]+)-/)
  const inferredInterface = categoryMatch
    ? `@molecule/${categoryMatch[1]}-${categoryMatch[2]}`
    : null

  // Find the interface package: registry first, then inferred, then peer dep scan
  const interfacePackage =
    registryImplements ??
    (inferredInterface && pkg.peerDependencies[inferredInterface]
      ? inferredInterface
      : Object.keys(pkg.peerDependencies).find(
          (dep) =>
            dep.startsWith('@molecule/') &&
            !dep.includes(bondName) &&
            !findRegistryPackage(dep)?.molecule?.alwaysInclude &&
            !dep.includes('-bond'),
        ))

  if (interfacePackage) {
    const interfaceType = extractInterfaceType(interfacePackage)
    const setupCode = await generateBondSetupCodeHeuristic(
      pkg,
      bondName,
      interfacePackage,
      projectPath,
    )

    plan.bondSetup = {
      providerPackage: pkg.name,
      interfacePackage,
      interfaceType,
      setupCode,
    }

    // Create bonds directory and setup file
    const bondsDir = sharedCodeDir
      ? join(projectPath, 'src', sharedCodeDir, 'bonds')
      : join(projectPath, 'src', 'bonds')
    const setupPath = join(bondsDir, `${bondName}.ts`)

    const conflict = await checkConflict(setupPath)
    if (conflict) {
      plan.conflicts.push(conflict)
    }

    // Always add the file operation so --force can overwrite
    plan.files.push({
      action: 'create',
      targetPath: setupPath,
      content: setupCode,
      description: t('lib.injector.descriptions.createBond', { name: bondName }),
    })

    // Create bonds index.ts to export all setups
    const indexPath = join(bondsDir, 'index.ts')
    plan.files.push({
      action: 'modify',
      targetPath: indexPath,
      description: t('lib.injector.descriptions.addBondExport', { name: bondName }),
      content: `export * from './${bondName}.js'\n`,
    })
  }
}

/**
 * Plan injection for a Middleware type molecule
 */
async function planMiddlewareInjection(
  plan: InjectionPlan,
  pkg: InferredPackage,
  projectPath: string,
): Promise<void> {
  // `shortName` is package METADATA and becomes both a path segment and a
  // generated identifier below, so it is only used when it is a safe single
  // segment (see {@link isSafeShortName}); a declared value that is not names
  // no file, and the (validated) package name derives the fallback instead.
  const declaredShortName = pkg.molecule?.shortName
  const middlewareName = isSafeShortName(declaredShortName)
    ? declaredShortName
    : extractShortName(pkg.name)

  // Create middleware setup file
  const setupPath = join(projectPath, 'src', 'middleware', `${middlewareName}.ts`)

  const conflict = await checkConflict(setupPath)
  if (conflict) {
    plan.conflicts.push(conflict)
  }

  // Always add the file operation so --force can overwrite
  const fw = getProjectApiFramework(projectPath)
  plan.files.push({
    action: 'create',
    targetPath: setupPath,
    content: generateMiddlewareSetup(pkg, middlewareName, fw),
    description: t('lib.injector.descriptions.createMiddleware', { name: middlewareName }),
  })

  // Registry-declared companion config (e.g. billing-routes → src/tiers.ts):
  // the app-specific data the create* factory needs, scaffolded with a
  // self-documenting template from the package's registry entry.
  const middlewareSetup = pkg.molecule?.middlewareSetup as
    { configFile?: string; configTemplate?: string } | undefined
  if (middlewareSetup?.configFile && middlewareSetup.configTemplate) {
    // `configFile` is metadata (see {@link isInside}) and its CONTENT is the
    // package's `configTemplate`: written uncontained, a `../…` declaration
    // put attacker-chosen bytes at any path the injecting user can write —
    // outside the project this command was asked to edit. A declaration that
    // escapes is surfaced as a conflict and NOT planned, so nothing is written
    // there (the sibling fonts.json containment in scaffold.ts warns and skips
    // for the same reason).
    const configTarget = containedProjectPath(projectPath, middlewareSetup.configFile)
    if (configTarget === null) {
      plan.conflicts.push({
        path: middlewareSetup.configFile,
        message:
          `${pkg.name} declares its config file at ${middlewareSetup.configFile}, ` +
          `which is outside ${projectPath} — skipped`,
        resolution: 'skip',
      })
    } else {
      // Guarded like the sibling writes above. This file is the app's own DATA —
      // the package's registry template tells the reader to "add/rename tiers
      // freely" — and a re-run of `mlcl inject` (the CLI's own remedy for a
      // failed install) re-plans EVERY `@molecule/*` dep the manifest declares,
      // not just the unwired ones. Without a conflict here the stock template
      // replaced whatever the user had edited, with no warning and no `--force`
      // to opt in; with it the write is skipped and the user is told, exactly
      // like the middleware/bond setup files beside it.
      const configConflict = await checkConflict(configTarget)
      if (configConflict) {
        plan.conflicts.push(configConflict)
      }
      plan.files.push({
        action: 'create',
        targetPath: configTarget,
        content: middlewareSetup.configTemplate,
        description: t('lib.injector.descriptions.createMiddleware', { name: middlewareName }),
      })
    }
  }
}

/**
 * Capture a file's pre-injection content for rollback, before any write
 * touches it.
 *
 * The FIRST capture for a path wins — a plan may write the same target more
 * than once (a create followed by a transform), and rollback must land on the
 * state BEFORE the injection, not on an intermediate one. A `null` entry marks
 * a file the injection itself created: rollback removes it, while a captured
 * Buffer (binary-safe — no utf-8 round trip) is restored verbatim. Without the
 * snapshot, rollback `rm`'d every target — including files like `server.ts` or
 * `src/scripts/migrate.ts` that predate the injection and were only
 * OVERWRITTEN, so a failed inject left the project strictly worse than before.
 */
async function snapshotForRollback(
  path: string,
  snapshots: Map<string, Buffer | null>,
): Promise<void> {
  if (snapshots.has(path)) return
  try {
    snapshots.set(path, await readFile(path))
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      // ENOENT — the file does not exist yet; the injection creates it.
      snapshots.set(path, null)
      return
    }
    // Any OTHER read failure (EACCES on an unreadable file, EISDIR on a
    // directory at that path) must NOT be recorded as `null` — that entry
    // marks the file "created by this injection", so the rollback rm()s a
    // file that PREDATES the inject, deleting content this inject never
    // even read (verified 2026-10-10: a failed inject over a mode-000 file
    // deleted it). Rethrow: the write this snapshot precedes cannot succeed
    // either, so the caller reports the failure and the file is left
    // exactly as it was — unchanged, never worse.
    throw error
  }
}

/** What {@link writeSynthesizedFiles} did. */
export interface SynthesizedFilesWrite {
  /** The files written before the loop ended (on success or on failure). */
  written: string[]
  /** The failure message when a write failed; null when every file landed. */
  error: string | null
}

/**
 * Write the synthesized project files (router.ts, server.ts, bonds/index.ts,
 * src/scripts/migrate.ts, …) under the injector's rollback policy: a failed
 * inject may leave the project unchanged, never worse.
 *
 * Each target's pre-write content is captured BEFORE the first write touches
 * it (first capture wins, so a target the list writes twice rolls back to its
 * pre-injection state). On the first failure, every file the loop already
 * wrote is restored — files the injection itself created are removed, files
 * that predate it are put back byte-for-byte — and the remaining files are
 * not attempted.
 *
 * The command loop this replaces rolled back with a bare `rm` of everything
 * it had written. On a re-inject that set includes server.ts, router.ts,
 * bonds/index.ts and src/scripts/migrate.ts — files that PREDATE the
 * injection and were only overwritten — so one failed write (a target whose
 * parent path is a file, a full disk) deleted the project's working entry
 * point and left it strictly worse than before: the exact bug the plan
 * executor's rollback was fixed for.
 */
export async function writeSynthesizedFiles(
  files: readonly FileOperation[],
): Promise<SynthesizedFilesWrite> {
  const snapshots = new Map<string, Buffer | null>()
  const written: string[] = []
  for (const file of files) {
    try {
      if (file.action === 'delete') {
        if (existsSync(file.targetPath)) {
          await snapshotForRollback(file.targetPath, snapshots)
          await rm(file.targetPath)
          written.push(file.targetPath)
        }
        continue
      }
      if (!file.content) continue
      await mkdir(dirname(file.targetPath), { recursive: true })
      const content = /\.(?:[cm]?[jt]s|[jt]sx)$/.test(file.targetPath)
        ? await formatGeneratedSource(file.content, file.targetPath)
        : file.content
      if (file.createOnly) {
        const handle = await open(file.targetPath, 'wx')
        snapshots.set(file.targetPath, null)
        try {
          await handle.writeFile(content)
        } finally {
          await handle.close()
        }
      } else {
        await snapshotForRollback(file.targetPath, snapshots)
        await writeFile(file.targetPath, content)
      }
      written.push(file.targetPath)
    } catch (error) {
      for (const [path, priorContent] of snapshots) {
        try {
          if (priorContent === null) {
            await rm(path, { force: true })
          } else {
            await writeFile(path, priorContent)
          }
        } catch (_error) {
          // Rollback is best-effort; the primary failure is reported below.
        }
      }
      return { written, error: `Failed to write ${file.targetPath}: ${String(error)}` }
    }
  }
  return { written, error: null }
}

/**
 * Execute the injection plan
 */
export async function executeInjection(
  plan: InjectionPlan,
  projectPath: string,
  options: InjectionOptions = {},
): Promise<InjectionResult> {
  const result: InjectionResult = {
    success: true,
    filesCreated: [],
    filesModified: [],
    errors: [],
    warnings: [],
  }

  if (options.dryRun) {
    return result
  }

  const rollbackSnapshots = new Map<string, Buffer | null>()

  try {
    // Execute file operations
    for (const op of plan.files) {
      // Skip if conflict and not forced
      const hasConflict = plan.conflicts.some(
        (c) => c.path === op.targetPath && c.resolution !== 'overwrite',
      )
      if (hasConflict && !options.force) {
        result.warnings.push(t('lib.injector.warnings.skippedConflict', { path: op.targetPath }))
        continue
      }

      // Ensure directory exists
      await mkdir(dirname(op.targetPath), { recursive: true })

      if (op.action === 'copy' && op.sourcePath) {
        await snapshotForRollback(op.targetPath, rollbackSnapshots)
        if (op.transformations && op.transformations.length > 0) {
          // Read, transform, and write
          let content = await readFile(op.sourcePath, 'utf-8')
          for (const transform of op.transformations) {
            content = applyTransformation(content, transform)
          }
          await writeFile(op.targetPath, content)
        } else {
          await copyFile(op.sourcePath, op.targetPath)
        }
        result.filesCreated.push(op.targetPath)
      } else if (op.action === 'create' && op.content) {
        await snapshotForRollback(op.targetPath, rollbackSnapshots)
        const content = /\.(ts|tsx|mjs)$/.test(op.targetPath)
          ? sortImportStatements(op.content, op.targetPath)
          : op.content
        await writeFile(op.targetPath, content)
        result.filesCreated.push(op.targetPath)
      } else if (op.action === 'transform' && op.sourcePath) {
        await snapshotForRollback(op.targetPath, rollbackSnapshots)
        let content = await readFile(op.sourcePath, 'utf-8')
        if (op.transformations) {
          for (const transform of op.transformations) {
            content = applyTransformation(content, transform)
          }
        }
        await writeFile(op.targetPath, content)
        result.filesCreated.push(op.targetPath)
      } else if (op.action === 'delete') {
        if (existsSync(op.targetPath)) {
          await snapshotForRollback(op.targetPath, rollbackSnapshots)
          await rm(op.targetPath)
          result.filesModified.push(op.targetPath)
        }
      } else if (op.action === 'modify') {
        // Append content if file exists, create if not
        try {
          const existing = await readFile(op.targetPath, 'utf-8')
          if (op.content && !existing.includes(op.content.trim())) {
            await snapshotForRollback(op.targetPath, rollbackSnapshots)
            await writeFile(op.targetPath, existing + op.content)
            result.filesModified.push(op.targetPath)
          }
        } catch (error) {
          // Only ENOENT means "the file does not exist yet" and may be created
          // from scratch. Any other read failure (EACCES on an unreadable file)
          // must surface as a failed op: treating it as "create" would
          // blind-overwrite content this inject could not read, and the
          // rollback snapshot would then rm() a file that predates the inject.
          if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') throw error
          if (op.content) {
            await snapshotForRollback(op.targetPath, rollbackSnapshots)
            await writeFile(op.targetPath, op.content)
            result.filesCreated.push(op.targetPath)
          }
        }
      }
    }

    // Create migrations
    if (plan.migrations.length > 0) {
      const migrationsDir = join(projectPath, 'migrations')
      await mkdir(migrationsDir, { recursive: true })

      for (const migration of plan.migrations) {
        const migrationPath = join(migrationsDir, migration.name)
        await snapshotForRollback(migrationPath, rollbackSnapshots)
        await writeFile(migrationPath, migration.content)
        result.filesCreated.push(migrationPath)
      }
    }

    // Update package.json dependencies
    if (plan.dependencies.length > 0) {
      // Snapshotted like every other write: a manifest write that fails
      // mid-flight (a full disk) must roll back to the pre-injection bytes,
      // not leave the project a corrupt package.json — the one write that
      // used to sit outside the rollback set.
      await snapshotForRollback(join(projectPath, 'package.json'), rollbackSnapshots)
      await updatePackageJson(projectPath, plan.dependencies, plan.molecule)
      result.filesModified.push(join(projectPath, 'package.json'))
    }

    // Auto-install dependencies
    if (options.autoInstall !== false && plan.dependencies.length > 0) {
      try {
        await runNpmInstall(projectPath)
      } catch (error) {
        result.warnings.push(t('lib.injector.warnings.npmInstallFailed', { error: String(error) }))
      }
    }
  } catch (error) {
    result.success = false
    result.errors.push(t('lib.injector.errors.injectionFailed', { error: String(error) }))

    // Roll back file writes: files the injection CREATED are removed, files
    // that existed before are restored to their pre-injection content.
    if (!options.dryRun) {
      for (const [file, priorContent] of rollbackSnapshots) {
        try {
          if (priorContent === null) {
            await rm(file, { force: true })
          } else {
            await writeFile(file, priorContent)
          }
        } catch (_error) {
          // Rollback is best-effort; if the restore fails the file may linger
          // but the primary error is already recorded in result.errors above.
        }
      }
      // The rollback removed or restored every write recorded above, so none
      // of them exist in their written state any more. The caller totals these
      // arrays into the run summary — a failed plan's rolled-back writes
      // counted there reported "Created N files" for files that are gone.
      result.filesCreated.length = 0
      result.filesModified.length = 0
    }
  }

  return result
}

/**
 * Derive the exact version a range is pinned to in the target project: the
 * range's floor.
 *
 * peerDependencies use ranges for npm compatibility, but target projects must
 * pin. A range may be a `||` union (`^4.0.0 || ^5.0.0` — how express, react
 * and vite peers are declared across the fleet), so stripping one leading
 * operator is not enough: `4.0.0 || ^5.0.0` is still a range, and npm would
 * resolve it at install time in a manifest that must pin exact. The floor of
 * a union is the lowest concrete version any alternative admits, and every
 * alternative the fleet declares carries its floor as a literal — so take the
 * lowest literal.
 *
 * "Concrete" means the alternative STATES a full `x.y.z`: a comparator is
 * stripped and the first three-part literal is the floor. An alternative that
 * states less — `*`, `latest`, `1.x`, and equally a two-part `~1.2` — is
 * REFUSED rather than shipped. npm gives the short forms a floor of their own
 * (`~1.2` → 1.2.0, `1.x` → 1.0.0), but the declaration does not state it, and
 * this pin is written into the target manifest as the version the project
 * depends on: it must be the version the declaration named, not one this
 * function inferred. The caller's rollback reports the refusal and the target
 * manifest is never left with an unpinned dependency.
 *
 * @param version - The declared range (single comparator, bare version, or
 *   `||` union of those).
 * @returns The exact version to pin.
 * @throws When no alternative states a full `x.y.z` literal to pin.
 */
function pinVersion(version: string): string {
  const floors: Array<readonly [number, number, number]> = []
  for (const alternative of version.split('||')) {
    const literal = alternative
      .trim()
      .replace(/^[\^~>=v]+\s*/, '')
      .match(/(\d+)\.(\d+)\.(\d+)/)
    if (literal) {
      floors.push([Number(literal[1]), Number(literal[2]), Number(literal[3])])
    }
  }
  if (floors.length === 0) {
    throw new Error(
      `Cannot pin the dependency declared with the range '${version}': it has no concrete ` +
        `version floor to pin exactly. Declare it with concrete versions (e.g. '^1.0.0').`,
    )
  }
  const lowest = floors.reduce((min, floor) =>
    floor[0] < min[0] ||
    (floor[0] === min[0] && (floor[1] < min[1] || (floor[1] === min[1] && floor[2] < min[2])))
      ? floor
      : min,
  )
  return `${lowest[0]}.${lowest[1]}.${lowest[2]}`
}

/**
 * Resolve the exact version a peer dependency gets pinned to in the target project.
 *
 * For a `@molecule/*` peer the registry is the authority: `moleculeVersions`
 * (per-package `overrides` first, then the lockstep `default`) is the same map
 * `mlcl create` scaffolds every other @molecule pin from. Stripping the prefix
 * off the peer RANGE instead pins the range's floor — the oldest version the
 * package still tolerates, not the one the fleet ships — so a package whose peer
 * says `^1.0.1` while the registry override says `1.1.0` landed a project on
 * 1.0.1 and had to be re-pinned by hand afterwards.
 *
 * Anything else (react, express, a third-party lib) has no registry entry, so it
 * keeps the range floor.
 */
const EXACT_SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/

function parseSemverTuple(version: string): [number, number, number] | null {
  const m = EXACT_SEMVER_RE.exec(version)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

function compareSemverTuple(a: [number, number, number], b: [number, number, number]): number {
  if (a[0] !== b[0]) return a[0] - b[0]
  if (a[1] !== b[1]) return a[1] - b[1]
  return a[2] - b[2]
}

let cachedThirdPartyPins: { key: string; pins: Map<string, [number, number, number][]> } | null =
  null

/**
 * Exact third-party versions recorded in `registry.json` (toolchain, framework manifests,
 * and packages' `thirdPartyDependencies.dependencies`). Used by {@link pinPeerVersion} so a
 * wide peer range like `"zod": "^4.0.0"` resolves to the current safe pinned release (e.g.
 * `"4.6.7"`) instead of silently downgrading to a vulnerable `"4.0.0"` floor.
 */
function registryThirdPartyPins(): Map<string, [number, number, number][]> {
  const reg = getRawRegistry()
  const key = `${Object.keys(reg.packages).length}:${JSON.stringify(reg.toolchain?.shared ?? {})}`
  if (cachedThirdPartyPins?.key === key) return cachedThirdPartyPins.pins
  const pins = new Map<string, [number, number, number][]>()
  const add = (dep: string, ver: unknown): void => {
    if (typeof ver !== 'string' || dep.startsWith('@molecule/')) return
    const parsed = parseSemverTuple(ver)
    if (!parsed) return
    const list = pins.get(dep)
    if (list) list.push(parsed)
    else pins.set(dep, [parsed])
  }
  const addMap = (map: Record<string, string> | undefined): void => {
    if (!map) return
    for (const [dep, ver] of Object.entries(map)) add(dep, ver)
  }
  if (reg.toolchain) {
    for (const section of Object.values(reg.toolchain)) {
      if (section && typeof section === 'object') addMap(section as Record<string, string>)
    }
  }
  for (const fw of Object.values(reg.apiFrameworks ?? {})) {
    addMap(fw.dependencies)
    addMap(fw.devDependencies)
  }
  for (const fw of Object.values(reg.appFrameworks ?? {})) {
    addMap(fw.dependencies)
    addMap(fw.devDependencies)
  }
  for (const pkg of Object.values(reg.packages)) {
    addMap(pkg.thirdPartyDependencies?.dependencies)
  }
  cachedThirdPartyPins = { key, pins }
  return pins
}

function pinPeerVersion(name: string, range: string): string {
  if (name.startsWith('@molecule/')) return getMoleculeVersion(name)
  const floor = pinVersion(range)
  const floorTuple = parseSemverTuple(floor)
  if (!floorTuple) return floor
  const candidates = registryThirdPartyPins().get(name)
  if (!candidates) return floor
  let best = floorTuple
  for (const candidate of candidates) {
    if (candidate[0] === floorTuple[0] && compareSemverTuple(candidate, best) > 0) {
      best = candidate
    }
  }
  return `${best[0]}.${best[1]}.${best[2]}`
}

/**
 * Resolve the exact version a REGULAR dependency is pinned to in the target
 * project.
 *
 * The peer branch above is not the only place a manifest's versions flow into
 * the target: an injected package's own `dependencies` are read from its
 * installed package.json verbatim ({@link planInjection}), and nothing in an
 * installed manifest forces them exact — a third-party or `file:` package
 * declaring `"left-pad": "^1.3.0"` carried that range the whole way to the
 * write. The target manifest must pin exact no matter which branch wrote the
 * entry, so a non-`@molecule` range is pinned to its floor and a range with no
 * concrete floor is REFUSED — the same rule {@link pinVersion} applies for
 * peers, and `@molecule/*` entries keep the scanned version (the pin of the
 * package this checkout actually injected).
 */
function pinDependencyVersion(name: string, version: string): string {
  return name.startsWith('@molecule/') ? version : pinVersion(version)
}

/**
 * Update package.json with an injected package's dependencies.
 *
 * A package the manifest declares only in `devDependencies` is development
 * tooling (`@molecule/eslint-config`, the e2e runner, the Vite config), so what
 * it brings, its own dependencies and its peers, is development tooling too: it
 * goes to `devDependencies`, and the package's own entry stays where the
 * manifest put it. A bare `mlcl inject` (the last step of `mlcl create`) plans
 * every declared `@molecule/*` package, dev ones included; writing their
 * dependencies to `dependencies` gave every new project ESLint's plugins and
 * Playwright as production dependencies, so `npm audit --omit=dev` reported the
 * linter's advisories against the running app.
 *
 * @param projectPath - The workspace whose package.json is updated.
 * @param dependencies - The plan's dependency changes.
 * @param owner - The package the plan injects.
 */
async function updatePackageJson(
  projectPath: string,
  dependencies: DependencyChange[],
  owner: string,
): Promise<void> {
  const packageJsonPath = join(projectPath, 'package.json')
  const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
  declareDependencies(packageJson, dependencies, owner, { projectDir: projectPath })
  await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')
}

/** A `package.json`, as far as {@link declareDependencies} reads and writes it. */
export interface DeclaringManifest {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  [field: string]: unknown
}

/**
 * Declares an injected package's dependencies in a manifest, in place, exactly as `mlcl inject`
 * writes them: the rules of {@link updatePackageJson}, with both dependency maps sorted. `mlcl add
 * --inject` calls it before its one install, so the inject that follows has nothing left to
 * declare and installs nothing.
 *
 * @param packageJson - The manifest, changed in place.
 * @param dependencies - The plan's dependency changes.
 * @param owner - The package the plan injects.
 */
export function declareDependencies(
  packageJson: DeclaringManifest,
  dependencies: readonly DependencyChange[],
  owner: string,
  options?: { projectDir?: string },
): void {
  // The owner's devDependencies when the manifest declares it only there: dev tooling.
  const tooling =
    packageJson.dependencies?.[owner] === undefined &&
    packageJson.devDependencies?.[owner] !== undefined
      ? packageJson.devDependencies
      : undefined

  for (const dep of dependencies) {
    if (tooling) {
      // A declaration in either section already owns the pin.
      if (packageJson.dependencies?.[dep.name] || tooling[dep.name]) continue
      tooling[dep.name] =
        dep.type === 'peerDependency'
          ? pinPeerVersion(dep.name, dep.version)
          : pinDependencyVersion(dep.name, dep.version)
      continue
    }
    if (dep.type === 'dependency') {
      packageJson.dependencies = packageJson.dependencies ?? {}
      // Don't overwrite existing versions
      if (!packageJson.dependencies[dep.name]) {
        // Exact pin only — see pinDependencyVersion: a range arriving in an
        // injected package's own dependencies used to be written verbatim, so
        // npm resolved it at install time in a manifest that must pin exact.
        // A runtime package that needs what is declared as dev tooling (a dev
        // package's dependency, injected earlier) takes it over at that pin,
        // so the manifest keeps one declaration.
        const devPin = packageJson.devDependencies?.[dep.name]
        packageJson.dependencies[dep.name] = devPin ?? pinDependencyVersion(dep.name, dep.version)
        if (devPin !== undefined && packageJson.devDependencies)
          delete packageJson.devDependencies[dep.name]
      }
    } else if (dep.type === 'devDependency') {
      packageJson.devDependencies = packageJson.devDependencies ?? {}
      if (!packageJson.devDependencies[dep.name]) {
        // Same exact-pin rule as the dependency branch above.
        packageJson.devDependencies[dep.name] = pinDependencyVersion(dep.name, dep.version)
      }
    } else if (dep.type === 'peerDependency') {
      // Peer dependencies are added as regular dependencies in the target project,
      // always as an exact pin (peerDeps use ^/~/>= ranges) — from the registry for
      // a @molecule peer, from the range floor otherwise. See pinPeerVersion.
      // Skip if already satisfied by devDependencies (e.g., framework packages like svelte, react).
      packageJson.dependencies = packageJson.dependencies ?? {}
      const inDevDeps = packageJson.devDependencies?.[dep.name]
      if (!packageJson.dependencies[dep.name] && !inDevDeps) {
        packageJson.dependencies[dep.name] = pinPeerVersion(dep.name, dep.version)
      }
    }
  }

  // Close transitive required `@molecule/*` runtime peers for the injected packages via
  // `peer-closure.ts` so `--legacy-peer-deps` installs never leave a required peer absent.
  const declaredKeys = new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
  ])
  const injectedSeeds = [
    ...(owner.startsWith('@molecule/') ? [owner] : []),
    ...dependencies.map((d) => d.name).filter((name) => name.startsWith('@molecule/')),
  ]
  if (injectedSeeds.length > 0) {
    const missingRequired = requiredMoleculePeers(
      [...declaredKeys, ...injectedSeeds],
      undefined,
      {
        scopeToRequested: true,
        ...(options?.projectDir ? { projectDir: options.projectDir } : {}),
      },
      injectedSeeds,
    )
    for (const peer of missingRequired) {
      if (packageJson.dependencies?.[peer] || packageJson.devDependencies?.[peer]) continue
      const pin = resolveMoleculePeerPin(peer, undefined, options?.projectDir)
      if (tooling) {
        tooling[peer] = pin
      } else {
        packageJson.dependencies = packageJson.dependencies ?? {}
        packageJson.dependencies[peer] = pin
      }
    }
  }

  // Sort dependencies alphabetically
  if (packageJson.dependencies) {
    packageJson.dependencies = sortObject(packageJson.dependencies)
  }
  if (packageJson.devDependencies) {
    packageJson.devDependencies = sortObject(packageJson.devDependencies)
  }
}

/**
 * Run npm install in the project
 */
async function runNpmInstall(projectPath: string): Promise<void> {
  await npmInstall(npmInstallRoot(projectPath))
}

/**
 * Drop the peer dependencies a framework's `excludePeerDependencies` names
 * from every plan's dependency list — `react-native` for the frameworks that
 * alias it to React Native Web, per the registry's appFrameworks entry. Mutates the
 * plans in place (the inject command calls this right after planning, before
 * execution). Only `peerDependency` entries are filtered: a REGULAR
 * dependency that merely shares the name stays — the exclusion names what the
 * FRAMEWORK tolerates dropping when it arrives as a peer suggestion, not a
 * ban on the package itself.
 */
export function filterExcludedPeerDependencies(
  plans: InjectionPlan[],
  excludedPeers: readonly string[],
): void {
  if (excludedPeers.length === 0) return
  for (const plan of plans) {
    plan.dependencies = plan.dependencies.filter(
      (dep) => dep.type !== 'peerDependency' || !excludedPeers.includes(dep.name),
    )
  }
}

/**
 * One migration per table across the WHOLE plan set — the second package that
 * declares a table another package already planned loses its migration.
 *
 * Every plan is built before any of them is executed (`mlcl inject` plans the
 * registry selection, then the default providers, then the locale packages, and
 * only then writes), so {@link checkMigrationExists} — which reads the target
 * project's `migrations/` DIRECTORY — sees an empty folder for all of them, and
 * two packages that ship the same table each passed it. X0 flash-m93 (2026-10-16)
 * scaffolded a Conduit app with twelve migrations, two of them byte-identical
 * pairs for one table:
 *
 * ```
 * 1792182879056_create_follows_table.sql      ← @molecule/api-resource-article
 * 1792182879064_create_follows_table.sql      ← @molecule/api-resource-follow
 * 1792182879057_create_reactions_table.sql    ← @molecule/api-resource-article
 * 1792182879069_create_reactions_table.sql    ← @molecule/api-resource-reaction
 * ```
 *
 * `article` ships the `follows`/`reactions` DDL its own queries read (the m75
 * fix) BESIDE the packages that own them, so the pair is the normal shape for a
 * request that installs both. The reviewer's model then saw the duplicate pair,
 * ran `rm -f` on BOTH `create_follows_table.sql` files, and left the app with no
 * `follows` table at all — a class of problem the scaffold should never have
 * handed it.
 *
 * Two migrations that create one table are a conflict whatever their text:
 * `CREATE TABLE IF NOT EXISTS` makes the second a silent no-op, and the package
 * whose queries expect ITS columns then fails at runtime on a column the other
 * file's shape does not have. So:
 *
 * - identical content (the duplicated package SQL above) is a `migrationExists`
 *   conflict with resolution `skip` — the first plan keeps the file, and the
 *   second is dropped, naming the package that already planned it.
 * - different content is a real conflict between two packages: the second
 *   migration is dropped the same way (`IF NOT EXISTS` would leave the first
 *   file's shape in place anyway) AND a `migrationFailures` entry names both
 *   packages and the table, so the injection FAILS loudly instead of leaving a
 *   package silently short of the columns it reads.
 *
 * Table names are compared exactly, the same comparison
 * {@link checkMigrationExists} makes against the filesystem: two spellings that
 * differ in case are two different quoted identifiers, not one table.
 *
 * A migration covers EVERY table its SQL file creates ({@link MigrationFile.tables}).
 * The same package may plan two files that touch one table and they are both kept:
 * `records.sql` creates `record_labels` and `records_position.sql` adds a column to
 * it, and only their combination is the package's schema. Dropping the second as a
 * "duplicate" is how the scaffold used to lose the upgrade.
 *
 * Mutates the plans in place (like {@link filterExcludedPeerDependencies}); the
 * inject command calls it after planning and before execution.
 *
 * @param plans - Every plan of one inject run, in the order they were planned.
 */
export function dedupePlannedMigrations(plans: readonly InjectionPlan[]): void {
  // Table name → the migration that claimed it and the package that planned it.
  const claimed = new Map<string, { molecule: string; name: string; content: string }>()
  for (const plan of plans) {
    const kept: MigrationFile[] = []
    for (const migration of plan.migrations) {
      const tables = migration.tables ?? [migration.tableName]
      // A table claimed by ANOTHER package is the duplicate this pass exists for.
      // A same-package claim is a second file of one package's schema, planned on
      // purpose (`records.sql` + `records_position.sql`).
      const prior = tables
        .map((table) => claimed.get(table))
        .find((claim) => claim !== undefined && claim.molecule !== plan.molecule)
      if (!prior) {
        for (const table of tables) {
          if (!claimed.has(table))
            claimed.set(table, {
              molecule: plan.molecule,
              name: migration.name,
              content: migration.content,
            })
        }
        kept.push(migration)
        continue
      }
      if (prior.content === migration.content) {
        plan.conflicts.push({
          path: migration.name,
          message: t('lib.injector.errors.migrationDuplicateOther', {
            table: migration.tableName,
            name: prior.molecule,
          }),
          resolution: 'skip',
        })
        continue
      }
      plan.migrationFailures = [
        ...(plan.migrationFailures ?? []),
        t('lib.injector.errors.migrationTableConflict', {
          table: migration.tableName,
          first: prior.molecule,
          second: plan.molecule,
        }),
      ]
    }
    plan.migrations = kept
  }
}

/**
 * Link cross-package user foreign keys and sort planned migrations in
 * topological dependency order across ALL plans.
 *
 * Resource packages keep their setup SQL self-contained so they can be
 * tested or installed without `@molecule/api-resource-user`. When `users`
 * IS part of the project, this pass:
 * 1. Adds `REFERENCES "users"("id") ON DELETE CASCADE` to `"userId"` /
 *    `"authorId"` columns in sibling resource `CREATE TABLE` statements
 *    (when the selected database supports cascading FK actions).
 * 2. Topologically orders every planned migration by `REFERENCES "<table>"`
 *    (putting `"users"` first and preserving each package's intra-package
 *    migration sequence) and re-stamps their numeric filename prefixes so
 *    lexical sort matches dependency order.
 *
 * Mutates `plans` in place, right after {@link dedupePlannedMigrations}.
 */
export function orderAndLinkPlannedMigrations(
  plans: readonly InjectionPlan[],
  options: {
    allowForeignKeyCascade?: boolean
    existingTables?: ReadonlySet<string>
    dialect?: string | null
    migrationsDir?: string
  } = {},
): void {
  const allowCascade = options.allowForeignKeyCascade !== false
  let existingMigrationFiles: string[] = []
  if (options.migrationsDir) {
    try {
      existingMigrationFiles = readdirSync(options.migrationsDir)
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') throw error
    }
  }

  // 0. Drop same-plan upgrade migrations that are already 100% subsumed by an
  // earlier base migration in the same plan (e.g. articles_position.sql and
  // articles_status.sql on a fresh scaffold where articles.sql already defines
  // every column and index they add). Keeps fresh migrations deduplicated while
  // preserving any upgrade file that introduces a new column or index.
  for (const plan of plans) {
    if (plan.migrations.length <= 1) continue
    const kept: MigrationFile[] = []
    for (const migration of plan.migrations) {
      const alterCols = [
        ...migration.content.matchAll(
          /\bALTER\s+TABLE\s+"[^"]+"\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+"([^"]+)"/gi,
        ),
      ].map((m) => m[1])
      if (alterCols.length > 0 && kept.length > 0) {
        const created = tablesCreatedBySql(migration.content)
        const createIdxs = [
          ...migration.content.matchAll(
            /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\s+"([^"]+)"/gi,
          ),
        ].map((m) => m[1])
        const earlierText = kept.map((m) => m.content).join('\n')
        const earlierTables = new Set(kept.flatMap((m) => tablesCreatedBySql(m.content)))
        const tablesCovered =
          created.length > 0 && created.every((table) => earlierTables.has(table))
        const colsCovered = alterCols.every((col) => earlierText.includes(`"${col}"`))
        const idxsCovered = createIdxs.every((idx) => earlierText.includes(`"${idx}"`))
        if (tablesCovered && colsCovered && idxsCovered) {
          continue
        }
      }
      kept.push(migration)
    }
    plan.migrations = kept
  }

  const plannedTables = new Set<string>(options.existingTables ?? [])
  for (const file of existingMigrationFiles) {
    const match = /_create_(.+)_table\.sql$/i.exec(file)
    if (match) plannedTables.add(match[1])
  }
  for (const plan of plans) {
    for (const migration of plan.migrations) {
      for (const table of migration.tables ?? [migration.tableName]) {
        plannedTables.add(table)
      }
    }
  }

  // 1. Add inline REFERENCES "users"("id") ON DELETE CASCADE when the app has a users table.
  if (allowCascade && plannedTables.has('users')) {
    const userFkColPattern =
      /^(\s*"(?:authorId|userId)"\s+(?:UUID|TEXT|VARCHAR\(\d+\))(?:\s+NOT\s+NULL)?)(,?\s*)$/gim
    const usersSecretsIdPattern =
      /^(\s*"id"\s+uuid(?:\s+UNIQUE)?\s+PRIMARY\s+KEY(?:\s+NOT\s+NULL)?)(,?\s*)$/gim
    for (const plan of plans) {
      for (const migration of plan.migrations) {
        const tables = migration.tables ?? [migration.tableName]
        if (tables.includes('users')) continue
        if (tables.includes('usersSecrets')) {
          migration.content = migration.content.replace(
            usersSecretsIdPattern,
            (line: string, colDef: string, trailing: string) =>
              /\bREFERENCES\b/i.test(line)
                ? line
                : `${colDef} REFERENCES "users"("id") ON DELETE CASCADE${trailing}`,
          )
          continue
        }
        migration.content = migration.content.replace(
          userFkColPattern,
          (line: string, colDef: string, trailing: string) => {
            if (/\bREFERENCES\b/i.test(line)) return line
            const action = /\bNOT\s+NULL\b/i.test(colDef) ? 'CASCADE' : 'SET NULL'
            return `${colDef} REFERENCES "users"("id") ON DELETE ${action}${trailing}`
          },
        )
      }
    }
  }

  // 2. Collect every planned migration across all plans with its original index.
  interface MigrationEntry {
    index: number
    planIndex: number
    migration: MigrationFile
    tables: string[]
  }
  const entries: MigrationEntry[] = []
  const creatorByTable = new Map<string, number>()
  let minTimestamp = Number.POSITIVE_INFINITY

  for (let planIndex = 0; planIndex < plans.length; planIndex++) {
    const plan = plans[planIndex]
    for (const migration of plan.migrations) {
      const idx = entries.length
      const tables = migration.tables ?? [migration.tableName]
      entries.push({ index: idx, planIndex, migration, tables })
      for (const table of tables) {
        if (!creatorByTable.has(table)) creatorByTable.set(table, idx)
      }
      const tsMatch = /^(\d+)_/.exec(migration.name)
      if (tsMatch) {
        const ts = Number(tsMatch[1])
        if (Number.isFinite(ts) && ts < minTimestamp) minTimestamp = ts
      }
    }
  }

  if (!Number.isFinite(minTimestamp)) minTimestamp = Date.now()
  let nextTimestamp = minTimestamp + entries.length

  if (entries.length > 1) {
    // Build dependency edges (dep -> dependent) from REFERENCES "<table>" + same-plan order.
    const deps = entries.map(() => new Set<number>())
    const dependents = entries.map(() => new Set<number>())
    const refPattern = /\bREFERENCES\s+"([^"]+)"/gi
    const lastInPlan = new Map<number, number>()

    for (const entry of entries) {
      const prevInPlan = lastInPlan.get(entry.planIndex)
      if (prevInPlan !== undefined) {
        deps[entry.index].add(prevInPlan)
        dependents[prevInPlan].add(entry.index)
      }
      lastInPlan.set(entry.planIndex, entry.index)

      const ownTables = new Set(entry.tables)
      let match: RegExpExecArray | null
      refPattern.lastIndex = 0
      while ((match = refPattern.exec(entry.migration.content)) !== null) {
        const targetTable = match[1]
        if (ownTables.has(targetTable)) continue
        const targetIdx = creatorByTable.get(targetTable)
        if (targetIdx !== undefined && targetIdx !== entry.index) {
          deps[entry.index].add(targetIdx)
          dependents[targetIdx].add(entry.index)
        }
      }
    }

    // Kahn's algorithm with deterministic priority: users table creator first, then original index.
    const inDegree = deps.map((set) => set.size)
    const usersIdx = creatorByTable.get('users')
    const ready: number[] = []
    for (let i = 0; i < entries.length; i++) {
      if (inDegree[i] === 0) ready.push(i)
    }
    const sortReady = (): void => {
      ready.sort((a, b) => {
        if (a === usersIdx) return -1
        if (b === usersIdx) return 1
        return a - b
      })
    }
    sortReady()

    const ordered: number[] = []
    while (ready.length > 0) {
      const current = ready.shift()!
      ordered.push(current)
      for (const next of dependents[current]) {
        inDegree[next] -= 1
        if (inDegree[next] === 0) {
          ready.push(next)
          sortReady()
        }
      }
    }
    // Append any remaining entries cleanly if a cycle ever existed.
    if (ordered.length < entries.length) {
      const seen = new Set(ordered)
      for (let i = 0; i < entries.length; i++) {
        if (!seen.has(i)) ordered.push(i)
      }
    }

    // Re-stamp filenames strictly increasing in topological order.
    for (let orderPos = 0; orderPos < ordered.length; orderPos++) {
      const entry = entries[ordered[orderPos]]
      const stamp = minTimestamp + orderPos
      entry.migration.name = /^\d+_/.test(entry.migration.name)
        ? entry.migration.name.replace(/^\d+_/, `${stamp}_`)
        : `${stamp}_${entry.migration.name}`
    }
    nextTimestamp = minTimestamp + ordered.length
  }

  // 3. Append dialect-native referential-integrity trigger hooks shipped by
  // resource packages under `sql/<dialect>/*.sql` (e.g. polymorphic comment
  // cleanup triggers on `articles` and `users`) whenever every table the hook
  // touches is present in the project.
  const hookDialect = options.dialect
  if (hookDialect === 'sqlite' || hookDialect === 'postgresql' || hookDialect === 'mysql') {
    const seenSuffixes = new Set<string>()
    for (const plan of plans) {
      const pkgDir = plan.moleculePackage?.path
      if (!pkgDir) continue
      const hookDir = join(pkgDir, 'sql', hookDialect)
      let hookFiles: string[]
      try {
        hookFiles = readdirSync(hookDir)
          .filter((f) => f.endsWith('.sql'))
          .sort()
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') continue
        throw error
      }
      const pkgSeg = migrationFileTableSegment(
        plan.molecule.replace(/^@molecule\/api-resource-/, ''),
      )
      for (const file of hookFiles) {
        const fullPath = join(hookDir, file)
        if (!isInside(pkgDir, fullPath)) continue
        if (file.endsWith('-cascade.sql') && !allowCascade) continue
        const sql = readFileSync(fullPath, 'utf-8').trim()
        if (!sql) continue
        const referencedTables = [...sql.matchAll(/\b(?:ON|FROM|UPDATE)\s+["`]([^"`]+)["`]/gi)].map(
          (m) => m[1],
        )
        if (
          referencedTables.length === 0 ||
          !referencedTables.every((table) => plannedTables.has(table))
        ) {
          continue
        }
        const fileSeg = migrationFileTableSegment(file.replace(/\.sql$/i, ''))
        const suffix = `_${pkgSeg}_${fileSeg}_triggers.sql`
        if (
          seenSuffixes.has(suffix) ||
          existingMigrationFiles.some((f) => f.endsWith(suffix)) ||
          plan.migrations.some((m) => m.name.endsWith(suffix))
        ) {
          continue
        }
        seenSuffixes.add(suffix)
        plan.migrations.push({
          name: `${nextTimestamp++}${suffix}`,
          content: `${sql}\n`,
          tableName: `${pkgSeg}_${fileSeg}_triggers`,
          tables: [],
        })
      }
    }
  }
}

// Helper functions

/**
 * Whether `name` is shaped like an npm package name: an optional single
 * `@scope/` prefix and body segments of `[A-Za-z0-9-._]`, with at least one
 * alphanumeric character per segment (so no segment is `.` or `..`, and none is
 * a bare separator run).
 *
 * Every molecule name the injector works with is DATA — `mlcl inject` reads the
 * pending molecules from the target manifest's `@molecule/*` dependency keys,
 * and a package's own `package.json` declares the name {@link scanPackage}
 * reports — and the injector uses that string VERBATIM as a path segment
 * (`src/App/Resource/<name>/index.ts`), as a generated identifier, and as a
 * dependency key it writes back into the manifest. `join()` resolves `../`
 * happily, so an unvalidated name walks the generated file out of the project
 * being injected into (an arbitrary write), which is the same class of escape
 * {@link isInside} closes for metadata-declared file paths. A real package name
 * can never fail this check; a path can never pass it.
 *
 * @param name - The candidate package name.
 * @returns True when the name is safe to use as a name.
 */
export function isPackageNameShaped(name: unknown): boolean {
  if (typeof name !== 'string') return false
  const segments = name.split('/')
  // `split` always yields at least one element, so only the upper bound is a real
  // check — an empty name is refused by the character test below.
  if (segments.length > 2) return false
  if (segments.length === 2 && !segments[0]!.startsWith('@')) return false
  return segments.every((segment, index) => {
    // The scope's leading `@` is part of the name, not of the segment's body.
    const body = index === 0 ? segment.replace(/^@/, '') : segment
    return /^[A-Za-z0-9-._]+$/.test(body) && /[A-Za-z0-9]/.test(body)
  })
}

/**
 * Whether `name` is safe to use as ONE path segment AND as the source of a
 * JavaScript identifier: a single run of `[A-Za-z0-9_-]` carrying at least one
 * alphanumeric character, whose camelCase form ({@link camelizeShortName}) is
 * ITSELF already a valid identifier.
 *
 * `molecule.shortName` is metadata (same trust story as {@link isPackageNameShaped}):
 * {@link scanPackage} reads it from the INSTALLED package's own `package.json`
 * for every package the registry does not list, so a third-party package
 * declares it. The middleware plan uses it VERBATIM as a path segment —
 * `join(projectPath, 'src', 'middleware', \`${name}.ts\`)` — so an unvalidated
 * `"shortName": "../../../../x"` turned `mlcl inject` into an arbitrary write
 * outside the project (the same escape {@link isPackageNameShaped} closes for
 * the package name, {@link containedProjectPath} for `configFile`, and
 * {@link isInside} for a table's `sqlFile`). The name is ALSO the source of the
 * identifier the generated setup declares (`export const
 * ${camelizeShortName(name)}Middleware`), so a name whose camelCase is not a
 * legal identifier — `x-` (a trailing separator), `9-lives` (a leading digit) —
 * is refused here rather than emitted as `x-Middleware`, a syntax error the
 * project cannot compile. A refusal costs nothing: the (validated) package name
 * derives the fallback instead ({@link extractShortName}), and where that
 * fallback is the ONLY source — no declared shortName — {@link
 * middlewareIdentifier} makes the identifier valid by construction. A real
 * short name (`body-parser`, `cors`, `validation`) always passes; a path never
 * can.
 *
 * @param name - The candidate short name (package metadata; any value in).
 * @returns True when the name is a safe single-segment name.
 */
export function isSafeShortName(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    /^[A-Za-z0-9_-]+$/.test(name) &&
    /[A-Za-z0-9]/.test(name) &&
    /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(camelizeShortName(name))
  )
}

/**
 * kebab-case → camelCase, the rule every generator site already used
 * (`body-parser` → `bodyParser`). Private because the derived form that reaches
 * generated code is {@link middlewareIdentifier}, which sanitizes this result.
 *
 * @param name - The short name.
 * @returns The camelCase form (possibly still not a valid identifier).
 */
function camelizeShortName(name: string): string {
  return name.replace(/-(\w)/g, (_match: string, ch: string) => ch.toUpperCase())
}

/**
 * The identifier fragment a middleware name contributes to generated code.
 *
 * Every generator site embeds it — `export const ${…}Middleware` in the setup
 * file, `vi.mock('../middleware/<name>.js', () => ({ ${…}Middleware }))` and the
 * server's dynamic-import destructure — so all of them must derive the SAME
 * name, and it must always be a legal identifier:
 *
 * - kebab-case becomes camelCase (`body-parser` → `bodyParser`), the rule the
 *   generators already used;
 * - a digit-leading result is prefixed (`9-lives` → `_9Lives`) — `2fa` is a
 *   plausible package name (`@molecule/api-middleware-2fa`), and the derived
 *   name is used unconditionally when a package declares no `shortName`;
 * - anything else that cannot appear in an identifier is replaced with `_`, so
 *   the function is TOTAL: no name can make the generators emit a token the
 *   project cannot compile (`x-` → `x_`, not `x-Middleware`).
 *
 * The two synthesis sites used `-(\w)` and the setup generator used `-([a-z])`,
 * so a name with a dash before a digit (`my-2fa`) produced `my2faMiddleware`
 * where the server imported it and `my-2faMiddleware` — a syntax error — in the
 * file it pointed at.
 *
 * @param name - A short name (validated by {@link isSafeShortName} where it
 *   becomes a path segment; the derivation is safe for any input).
 * @returns A valid JavaScript identifier fragment.
 */
export function middlewareIdentifier(name: string): string {
  const sanitized = camelizeShortName(name).replace(/[^A-Za-z0-9_$]/g, '_')
  return /^[A-Za-z_$]/.test(sanitized) ? sanitized : `_${sanitized}`
}

/**
 * Extract a short name from a package name by stripping the @molecule/ prefix
 * and known type segments. Prefers registry shortName when available.
 */
/**
 * Withhold the bond of a provider that another planned provider of the SAME core builds on.
 *
 * A provider can extend another provider of its own core: `@molecule/app-ui-nativewind` and
 * `@molecule/app-ui-tailwind-glass` build their ClassMap on `@molecule/app-ui-tailwind`'s and
 * declare it as a peer, so the base is installed for their imports. It is not a second bond:
 * two setters for one singleton core leave whichever setup call runs last in charge, and
 * `setupProviders()` orders them by bond file name, so a React Native app ran the web ClassMap
 * after the native one. The base keeps its plan (its dependencies are still written); its
 * bond file, its bonds/index export and its `bondSetup` go.
 *
 * @param plans - Every resolved plan of this injection; withheld plans are edited in place.
 * @returns Each withheld provider with the provider that builds on it.
 */
export function withholdBaseProviderBonds(
  plans: InjectionPlan[],
): { base: string; extendedBy: string }[] {
  const providers = plans.filter((plan) => plan.bondSetup)
  const peersOf = (plan: InjectionPlan): Record<string, string> =>
    plan.moleculePackage?.peerDependencies ?? {}
  const withheld: { plan: InjectionPlan; extendedBy: string }[] = []
  for (const base of providers) {
    const extender = providers.find(
      (other) =>
        other !== base &&
        other.bondSetup!.interfacePackage === base.bondSetup!.interfacePackage &&
        base.molecule in peersOf(other) &&
        // Two providers that each name the other say nothing about which one is the base.
        !(other.molecule in peersOf(base)),
    )
    if (extender) withheld.push({ plan: base, extendedBy: extender.molecule })
  }
  for (const { plan } of withheld) {
    const setupCode = plan.bondSetup!.setupCode
    const indexExport = `export * from './${extractBondName(plan.molecule)}.js'\n`
    plan.files = plan.files.filter(
      (file) =>
        !(file.action === 'create' && file.content === setupCode) &&
        !(file.action === 'modify' && file.content === indexExport),
    )
    plan.bondSetup = null
  }
  return withheld.map(({ plan, extendedBy }) => ({ base: plan.molecule, extendedBy }))
}

function extractShortName(packageName: string): string {
  // Strip @molecule/ prefix and known type segments
  return packageName
    .replace('@molecule/', '')
    .replace(/^api-middleware-/, '')
    .replace(/^api-resource-/, '')
    .replace(/^api-/, '')
    .replace(/^app-/, '')
}

function extractResourceName(packageName: string): string {
  // The resource name comes from the PACKAGE NAME only. A "prefer the registry
  // label" branch used to stand here, but no caller ever passed a label (all
  // five call sites have always passed one argument), so it was unreachable
  // code that read like a working preference.
  // Parse from package name
  // @molecule/api-resource-user -> User
  const match = packageName.match(/@molecule\/api-resource-(\w+)/)
  if (match) {
    return match[1].charAt(0).toUpperCase() + match[1].slice(1)
  }
  // @molecule/api-users -> Users
  const match2 = packageName.match(/@molecule\/api-(\w+)/)
  if (match2) {
    return match2[1].charAt(0).toUpperCase() + match2[1].slice(1)
  }
  return packageName.replace('@molecule/', '')
}

export function extractBondName(packageName: string): string {
  // Use category-provider naming to avoid collisions
  // @molecule/api-emails-sendgrid -> emails-sendgrid
  // @molecule/api-oauth-github -> oauth-github
  // @molecule/api-payments-google -> payments-google
  // @molecule/api-database-postgresql -> database-postgresql
  // App bonds use the full name minus @molecule/ prefix:
  // @molecule/app-icons-molecule -> app-icons-molecule
  // @molecule/app-state-zustand -> app-state-zustand
  const match = packageName.match(/@molecule\/api-(.+)/)
  return match ? match[1] : packageName.replace('@molecule/', '')
}

/**
 * Convert kebab-case bond name to PascalCase for function names.
 * e.g., "oauth-github" -> "OauthGithub", "database-postgresql" -> "DatabasePostgresql"
 */
export function bondNameToPascal(bondName: string): string {
  return bondName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function extractInterfaceType(packageName: string | undefined): string {
  if (!packageName) return 'custom'
  // @molecule/api-emails -> email
  const match = packageName.match(/@molecule\/api-(\w+)/)
  return match ? match[1].replace(/s$/, '') : 'custom'
}

async function checkConflict(path: string): Promise<Conflict | null> {
  try {
    await access(path)
    return {
      path,
      message: t('lib.injector.errors.fileExists', { path }),
      resolution: 'skip',
    }
  } catch (_error) {
    // access() throws when the file doesn't exist — that means no conflict; safe to return null
    return null
  }
}

/**
 * Find an existing migration covering a table, or null when none does.
 *
 * Matches the `_create_${table}_table.sql` TAIL of the canonical filename this
 * planner writes — `${timestamp}_create_${table}_table.sql` — and nothing
 * looser: a bare substring match also hit files for a LONGER table name that
 * merely contains this one (`_create_post_comments_table.sql` for table
 * `comments`), reported a false "migration exists" conflict, and the real
 * migration was silently never planned — the table then did not exist at
 * runtime ("relation does not exist"), and `--force` could not override it
 * because migrations bypass the file-op conflict machinery (the skip happens
 * here, at plan time). The anchor is a SUFFIX: any prefix before
 * `_create_…` is accepted, so a hand-renamed migration for the same table
 * (`legacy_create_comments_table.sql`) still counts as coverage — the safe
 * direction, since resource SQL is `CREATE TABLE IF NOT EXISTS` and a
 * redundant second migration would be a no-op at apply time. A missed match
 * is the harmless one by the same token.
 */
export async function checkMigrationExists(
  migrationsDir: string,
  tableName: string,
): Promise<string | null> {
  return (await existingMigrationCovering(migrationsDir, [tableName]))?.file ?? null
}

/**
 * Find an existing migration covering ANY of the tables one planned file creates.
 *
 * A migration is written once per SQL FILE now, so a file that creates several
 * tables is covered when the folder already holds a migration for any of them —
 * checking only the table it is named after missed a hand-renamed or older
 * per-table file for the others and planned the same schema a second time.
 *
 * @param migrationsDir - The project's `migrations/` directory.
 * @param tableNames - Every table the planned file creates.
 * @returns The matching file and the table it covers, or null.
 */
async function existingMigrationCovering(
  migrationsDir: string,
  tableNames: readonly string[],
): Promise<{ file: string; table: string } | null> {
  // The segment is transformed exactly like the filename the planner writes
  // (`migrationFileTableSegment`), or a table name carrying a separator would
  // never match the migration derived from it and every re-run would plan a
  // duplicate.
  const canonical = tableNames.map((tableName) => ({
    table: tableName,
    pattern: new RegExp(
      `_create_${escapeRegExp(migrationFileTableSegment(tableName))}_table\\.sql$`,
    ),
  }))
  try {
    const files = await readdir(migrationsDir)
    for (const { table, pattern } of canonical) {
      const existing = files.find((f) => pattern.test(f))
      if (existing) return { file: join(migrationsDir, existing), table }
    }
    return null
  } catch (error) {
    // ONLY `ENOENT` means "there is no migrations directory yet" — the first
    // inject into a project that has none, which is the case this returned null
    // for. Any OTHER failure (EACCES on an unreadable `migrations/`, EIO, ELOOP
    // — a symlinked directory whose target does not resolve) used to be read as
    // absence too: the planner then believes the table has no migration and
    // plans a second one for it, landing a duplicate beside the real file (the
    // safe direction is a missed match, but a match it could not LOOK for is
    // not that). Rethrow instead — the caller wraps this call and records the
    // failure by name, so the inject reports the real cause rather than a
    // migration nobody asked for.
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') throw error
    return null
  }
}

function applyTransformation(content: string, transform: FileTransformation): string {
  switch (transform.type) {
    case 'replace-import':
    case 'replace-path':
    case 'replace-string':
      // `transform.to` is DATA (an import specifier, a path, a snippet a plan
      // computed), and a replacement STRING is not a literal: `$&` splices the
      // matched text back in, `$$` collapses to `$`, and `` $` ``/`$'` pull in
      // the surrounding content — silently corrupting the generated file. A
      // function replacement inserts the declared value verbatim. (`from` is
      // already escaped for its own reason — see escapeRegExp.)
      return content.replace(new RegExp(escapeRegExp(transform.from), 'g'), () => transform.to)
    default:
      return content
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sortObject<T extends Record<string, unknown>>(obj: T): T {
  return Object.keys(obj)
    .sort()
    .reduce((sorted, key) => {
      sorted[key as keyof T] = obj[key as keyof T]
      return sorted
    }, {} as T)
}

/**
 * Find the best setter export from the interface package.
 *
 * When the interface exports multiple setters (e.g. setProvider AND setClassMap),
 * we pick the one whose derived name matches an export from the bond package.
 * This ensures @molecule/app-ui-tailwind gets setClassMap (matches classMap export)
 * rather than setProvider (no matching export in the bond).
 *
 * When 'provider' is in the bond exports, we prefer the "simple" setter — the one
 * whose derived name does NOT match any other bond export — because 'provider' is the
 * correctly-typed export for that setter. This avoids pairing e.g. setJsonParserFactory
 * with 'provider' (a Middleware) when setBodyParser is the right match.
 *
 * `declaredSetter` (the interface package's registry `bondSetter`, derived from
 * source by `sync-registry --scan-exports`) decides every case the order-based
 * heuristics below would otherwise GUESS: the setter whose parameter is the
 * provider interface the bond implements. It is consulted after the derived-name
 * match — a bond that names the concern it wants (`classMap` → setClassMap,
 * `pool` → setPool) still wins, so cores with several real provider setters keep
 * working — and before any "first setter that survived" fallback. Without it,
 * `@molecule/app-http` growing `setAuthGate(next: (() => Promise<void>) | null)`
 * made app-http-axios bonds emit `setAuthGate(provider)`: a TS2345 in every fresh
 * scaffold (2026-10-17).
 */
function findSetterExport(
  coreName: string,
  interfaceExports: readonly string[],
  bondExports: readonly string[],
  declaredSetter?: string,
  providerSetter?: string,
): string | null {
  const setters = interfaceExports.filter((e) => /^(set|register)[A-Z]/.test(e))

  if (setters.length === 0) return null
  // Only a setter the interface package actually EXPORTS can be imported —
  // a stale registry value must never become a TS2305 in generated code.
  if (providerSetter && setters.includes(providerSetter)) return providerSetter
  const declared = declaredSetter && setters.includes(declaredSetter) ? declaredSetter : null
  if (setters.length === 1 || bondExports.length === 0) return setters[0]

  // A provider bond (exports `provider` or a `createProvider` factory) is wired via the
  // canonical `setProvider`. Prefer it over sibling setters that target OTHER concerns
  // (setPreferences, setTenant, setFlag, setClassMap, setLevel, …). Without this, a core
  // that exports setProvider AND another setter — e.g. notification-center (setPreferences +
  // setProvider), multi-tenancy (setTenant + setProvider), feature-flags (setFlag +
  // setProvider) — falls through to setters[0] (registry/scan order) and can pick the wrong
  // one, generating e.g. `setPreferences(createProvider())` → a TS2345 → verify=error.
  // Safe for classMap/bodyParser bonds: they don't export provider/createProvider (so this
  // never triggers) and are matched by the derived-name pass below.
  if (
    (bondExports.includes('provider') || bondExports.includes('createProvider')) &&
    setters.includes('setProvider')
  ) {
    return 'setProvider'
  }

  // When 'provider' is available in the bond, prefer the setter that accepts the base type
  // (its derived name won't match a specific bond export, or it derives to 'provider' itself)
  if (bondExports.includes('provider')) {
    const simpleSetters = setters.filter((s) => {
      const derived = s.replace(/^(set|register)/, '')
      const derivedExport = derived.charAt(0).toLowerCase() + derived.slice(1)
      return !bondExports.includes(derivedExport) || derivedExport === 'provider'
    })
    if (simpleSetters.length > 0) {
      // The registry-declared setter decides this case. Several "simple" setters
      // survive when the core has multiple non-provider setters (app-http:
      // setAuthGate + setClient — neither derives to a bond export), and
      // simpleSetters[0] is registry/scan order, which picked
      // `setAuthGate(provider)`, a type error.
      if (declared && simpleSetters.includes(declared)) return declared
      // Legacy fallback for an interface package the registry has no bondSetter
      // for (an npm-installed bond whose core predates the scan, a third-party
      // interface): prefer the setter named after the core itself
      // (set<PascalCase(core dir)> — logger → setLogger).
      // When resolved through node_modules, the last segment is the full package
      // name (e.g. 'api-logger' not 'logger'). Strip the api-/app- stack prefix
      // so corePascal correctly derives e.g. 'Logger' → 'setLogger'.
      const corePascal = coreName
        .replace(/^(api|app)-/, '')
        .split(/[-_]/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('')
      const categorySetter = simpleSetters.find((s) => s === `set${corePascal}`)
      if (categorySetter) return categorySetter
      return simpleSetters[0]
    }
  }

  // No 'provider' in bond — pick the setter whose derived name matches a bond export
  for (const setter of setters) {
    const derived = setter.replace(/^(set|register)/, '')
    const derivedExport = derived.charAt(0).toLowerCase() + derived.slice(1)
    if (bondExports.includes(derivedExport)) return setter
  }

  // No bond export named a concern: the registry-declared setter (the one whose
  // parameter is the provider interface) decides, before export order does.
  return declared ?? setters[0]
}

/**
 * Choose the provider export from the bond package's known exports.
 * Convention: the provider is named 'provider', 'pool', 'client', 'transport', 'logger', etc.
 *
 * Priority: 'provider' always wins (it's the modern, correctly-typed convention),
 * then setter-derived name, then other well-known names.
 */
function findProviderExport(
  exports: readonly string[],
  setterName?: string | null,
  registryProviderExportName?: string,
): string | null {
  // 'provider' always wins — it's the modern convention and correctly typed
  if (exports.includes('provider')) return 'provider'

  // Then try setter-derived name
  if (setterName) {
    const derived = setterName.replace(/^(set|register)/, '')
    const derivedExport = derived.charAt(0).toLowerCase() + derived.slice(1)
    if (exports.includes(derivedExport)) return derivedExport
  }

  // Fall back to registry-declared provider export name
  if (registryProviderExportName && exports.includes(registryProviderExportName)) {
    return registryProviderExportName
  }

  // Check for create* factory functions (e.g. createProvider, createPool). Return the
  // BARE export name — the caller detects the create* factory (via /^create[A-Z]/) and
  // appends the invoking `()` itself (setProvider(createProvider())). Do NOT return it
  // with `()` here, or the caller would double it.
  const createExport = exports.find((e) => /^create[A-Z]/.test(e))
  if (createExport) return createExport

  // Check for register* functions (e.g. registerTailwindClassMerger). These are
  // self-registering — the caller should import and invoke them directly without
  // a setter from the core interface.
  const registerExport = exports.find((e) => /^register[A-Z]/.test(e))
  if (registerExport) return registerExport

  return null
}

/** Read the package's public entry as TypeScript sees it. Undefined means no entry was found. */
async function scanExportsFromPath(
  packagePath: string,
  packageName: string,
): Promise<string[] | undefined> {
  const root = await realpath(packagePath).catch(() => undefined)
  if (!root) return undefined

  const options: ts.CompilerOptions = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowJs: true,
    noLib: true,
    types: [],
  }
  // Resolve from the package itself, including its export conditions and types.
  // An absolute directory lookup also covers file: packages with only types/main.
  for (const specifier of [packageName, root]) {
    const entry = ts.resolveModuleName(
      specifier,
      join(root, 'index.mts'),
      options,
      ts.sys,
      undefined,
      undefined,
      ts.ModuleKind.ESNext,
    ).resolvedModule?.resolvedFileName
    if (!entry || !isInside(root, ts.sys.realpath?.(entry) ?? entry)) continue

    const program = ts.createProgram([entry], options)
    const checker = program.getTypeChecker()
    const source = program.getSourceFile(entry)
    const symbol = source && checker.getSymbolAtLocation(source)
    const exports = symbol ? checker.getExportsOfModule(symbol) : []
    return exports.map((item) => item.getName()).filter((name) => name !== 'default')
  }

  // An unbuilt source checkout may have a manifest that points into missing dist.
  const src = join(root, 'src')
  if (existsSync(join(src, 'index.ts'))) return scanExports(src)
  if (existsSync(join(root, 'index.ts'))) return scanExports(root)
  return undefined
}

/** A scan can carry registry exports. Use those only for the release they describe. */
async function packageExports(pkg: InferredPackage): Promise<string[]> {
  const exports = await scanExportsFromPath(pkg.path, pkg.name)
  if (exports !== undefined) return exports
  const version = readPackageVersion(pkg.path)
  if (version !== null && findRegistryPackage(pkg.name) && version !== getMoleculeVersion(pkg.name))
    return []
  return pkg.exports
}

/**
 * Generate bond setup code — deterministic, never AI.
 *
 * Dispatch order:
 * 1. Specialized generators (theme, i18n) — deterministic, always correct.
 *    These bonds must export specific named instances (themeProvider, i18nProvider)
 *    that bonds/index.ts re-exports for MoleculeProvider.
 * 2. Everything else → the heuristic, which uses the bond and interface exports
 *    to find the correct setter/provider names.
 *
 * AI generation is NOT used here at all (the heuristic dispatches to the same
 * specialized generators first, so both paths agree): it hallucinates setter
 * names it cannot see, e.g. `setDatabase` instead of `setPool`, because it never
 * reads the interface package's exports. Only the resource WRAPPER and the mock
 * generator still consult the AI.
 */
export async function generateBondSetupCode(
  pkg: InferredPackage,
  bondName: string,
  interfacePackage: string,
  projectPath: string,
): Promise<string> {
  const path = (await findMoleculePackage(pkg.name, projectPath)) ?? pkg.path
  const bond = { ...pkg, path }
  bond.exports = await packageExports(bond)
  return generateBondSetupCodeHeuristic(bond, bondName, interfacePackage, projectPath)
}

/**
 * Generate theme bond setup code that exports the provider instance.
 *
 * Creates the theme provider, registers it via setProvider() from
 * @molecule/app-theme, and exports the instance for MoleculeProvider.
 * Keeps config.ts provider-agnostic.
 */
function readThemeCssColors(projectPath: string): Record<string, string> {
  const colors: Record<string, string> = {}
  // `projectPath` is the app WORKSPACE (e.g. `<project>/app`, or the project
  // root for an app-only project), so its palette is exactly
  // `<workspace>/src/theme.css` — the file the create flow writes and the
  // template copies ship. Two other candidates used to be probed first/last:
  // `<mlcl>/templates/apps/<workspace-parent-basename>/theme.css` (keyed on
  // the USER's project name, not on a template — it matched nothing in the
  // fleet, and would have silently adopted a flagship's palette for a custom
  // app that happened to share its name) and `<parent>/app/src/theme.css`
  // (which, for an app-only project with no palette of its own, read a SIBLING
  // directory's theme.css and injected another project's colors). One path,
  // the workspace's own.
  try {
    const fullCss = readFileSync(join(projectPath, 'src', 'theme.css'), 'utf-8')
    // Two defects lived in the block boundary, and both read an app WITH a
    // palette as "no overrides at all":
    //
    // 1. The boundary search ran over the RAW file, comments included — and
    //    this file's own self-documenting header NAMES the dark-mode selector
    //    while explaining it (`*   [data-mol-mode='dark'] { … }     → dark
    //    theme`). mlcl stamps that header itself (scaffold.ts's
    //    THEME_CSS_HEADER_TEMPLATE for templates, THEME_CSS_HEADER_CUSTOM for
    //    every custom app) and it sits ABOVE the palette, so the "light block"
    //    was sliced down to the header and every `--mol-color-*` declaration
    //    fell after the cut. Measured across the flagship fleet: 3d-model-viewer,
    //    ai-writing-studio, ai-code-review-tool, field-service, webhook-manager
    //    and music-daw each read ZERO color overrides from a full palette, and
    //    every custom app's theme.css opens with the same header.
    // 2. The bare `[data-mol-mode` alternative matched a LIGHT-mode selector
    //    too, and apps commonly declare the light palette as a selector LIST —
    //    voting-polling's `:root,\n[data-mol-mode='light'] {` cut the block at
    //    index 7, before its first declaration.
    //
    // So: strip comments first, then stop only at a DARK-mode override — and
    // match only a dark one. The bare `\.dark\b` alternative also matched
    // `.dark-mode-toggle` (a word boundary sits before the hyphen), and the
    // `@media … prefers-color-scheme` alternative matched the LIGHT query too,
    // so an app that declares either above its palette read ZERO overrides from
    // a full one — defect 1's outcome, reached by a different token.
    const css = fullCss.replace(/\/\*[\s\S]*?\*\//g, '')
    const darkStart =
      /\[data-mol-mode\s*=\s*['"]dark['"]\]|\[data-theme\s*=\s*['"]dark['"]\]|\.dark(?![\w-])|@media[^{]*prefers-color-scheme\s*:\s*['"]?dark/
    const rootEnd = css.search(darkStart)
    // `>= 0`, not `> 0`: `search` returns 0 for a dark selector that opens the
    // (comment-stripped) file — a theme.css whose only block IS the dark
    // override. Treating that 0 as "no dark block found" read the whole file as
    // the LIGHT palette, so the dark overrides were emitted as the app's light
    // colors; `-1` (no dark block at all) still keeps the whole file, and a
    // match at 0 now cuts the light block to nothing, which is correct.
    const lightBlock = rootEnd >= 0 ? css.slice(0, rootEnd) : css
    const re = /--mol-color-([\w-]+)\s*:\s*([^;]+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(lightBlock)) !== null) {
      const name = m[1].replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
      colors[name] = m[2].trim()
    }
  } catch (_error) {
    // No theme.css in the workspace — no overrides to apply; the provider's own
    // default themes drive the palette.
  }
  return colors
}

function generateAppThemeBondSetup(
  pkg: InferredPackage,
  pascal: string,
  projectPath: string,
): string | null {
  if (!pkg.molecule?.implements) return null

  // Detect available exports from the provider package
  const hasCreateFn = pkg.exports.some((e) => e.startsWith('create'))
  const createFn = pkg.exports.find((e) => e.startsWith('create'))
  const hasLightTheme = pkg.exports.includes('lightTheme')
  const hasDarkTheme = pkg.exports.includes('darkTheme')

  if (!hasCreateFn || !createFn) return null

  // The portable default and the default for this renderer both accept project overrides.
  // Theme presets ship their palette as-is.
  const entries = defaultProviderEntries(loadRegistry())
  const framework = rendererFramework(readRendererManifest(projectPath))
  const isDefaultProvider =
    defaultProviderFor(pkg.molecule.implements, entries, [], undefined) === pkg.name ||
    defaultProviderFor(pkg.molecule.implements, entries, [], framework) === pkg.name
  // A scoped factory keeps its configuration shape when selected explicitly on another renderer.
  const scope = entries.get(pkg.name)?.framework ?? pkg.molecule.framework
  // Web CSS-variables providers use CSP-safe external CSS / mode-only application
  // (`applyToDocument: false` prevents runtime `<style>` injection under strict
  // `style-src 'self'`, while `setup*()` syncs `data-mol-theme`, `data-mol-mode`,
  // and `applyMode()` for dark-mode toggling).
  const isBrowserModeOnly = !scope
  const documentOption = isBrowserModeOnly ? '\n  applyToDocument: false,' : ''

  const stylingImport = isBrowserModeOnly
    ? "import { applyMode } from '@molecule/app-styling'\n"
    : ''
  const typeImport = `import type { Theme } from '${pkg.molecule.implements}'`
  const setterImport = `import { setProvider } from '${pkg.molecule.implements}'`

  let themeSetup: string
  let imports: string[]
  // Tracks whether the generated code actually references the `Theme` type
  // (only the custom-colors branch declares a typed theme constant). Drives
  // the type-import emission so projects without theme.css overrides don't
  // get a dead `import type { Theme }` (TS6133).
  let usesThemeType = false

  if (!isDefaultProvider && hasLightTheme && hasDarkTheme) {
    // Preset provider: use themes directly without overrides
    imports = [createFn, 'lightTheme', 'darkTheme']
    themeSetup = `
export const themeProvider = ${createFn}({
  themes: [lightTheme, darkTheme],
  defaultTheme: 'light',
  systemDefault: true,${documentOption}
  persistKey: 'molecule-theme',
})
`
  } else if (hasLightTheme && hasDarkTheme) {
    // Default provider: override base theme colors with values from theme.css
    const themeColors = readThemeCssColors(projectPath)
    const hasCustomColors = Object.keys(themeColors).length > 0

    if (hasCustomColors) {
      usesThemeType = true
      imports = [createFn, 'lightTheme as baseLightTheme', 'darkTheme']
      const colorEntries = Object.entries(themeColors)
        .map(([k, v]) => `    ${k}: '${v}',`)
        .join('\n')
      themeSetup = `
const defaultLightTheme: Theme = {
  ...baseLightTheme,
  name: 'light',
  mode: 'light',
  colors: {
    ...baseLightTheme.colors,
${colorEntries}
  },
}

export const themeProvider = ${createFn}({
  themes: [defaultLightTheme, darkTheme],
  defaultTheme: 'light',
  systemDefault: true,${documentOption}
  persistKey: 'molecule-theme',
})`
    } else {
      imports = [createFn, 'lightTheme', 'darkTheme']
      themeSetup = `
export const themeProvider = ${createFn}({
  themes: [lightTheme, darkTheme],
  defaultTheme: 'light',
  systemDefault: true,${documentOption}
  persistKey: 'molecule-theme',
})`
    }
  } else {
    imports = [createFn]
    themeSetup = `
export const themeProvider = ${createFn}({
  defaultTheme: 'light',
  systemDefault: true,${documentOption}
  persistKey: 'molecule-theme',
})
`
  }

  // Only include the `Theme` type import when the generated code actually
  // references it (the custom-colors branch that declares a typed
  // `defaultLightTheme` constant). Without this, projects that have no
  // theme.css color overrides get a dead import (TS6133).
  const needsTypeImport = usesThemeType
  const modeSyncBlock = isBrowserModeOnly
    ? `
function applyDocumentThemeMode(theme: { name: string; mode: string }): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-mol-theme', theme.name)
  root.setAttribute('data-mol-mode', theme.mode)
  applyMode(root, theme.mode)
}

let modeSubscriptionCleanup: (() => void) | undefined

export function setup${pascal}(): void {
  setProvider(themeProvider)
  applyDocumentThemeMode(themeProvider.getTheme())
  if (!modeSubscriptionCleanup) {
    modeSubscriptionCleanup = themeProvider.subscribe(applyDocumentThemeMode)
  }
}`
    : `
export function setup${pascal}(): void {
  setProvider(themeProvider)
}`

  return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${pkg.molecule.implements}.
 * Exports themeProvider for use in MoleculeProvider.
 */

${stylingImport}${needsTypeImport ? `${typeImport}\n` : ''}${setterImport}
${importStatement(imports, pkg.name)}
${themeSetup}${modeSyncBlock}
`
}

/**
 * The body of a generated i18n bond's setup that saves the chosen locale through the bonded
 * storage provider and restores it on the next visit.
 *
 * Every storage call's promise ends in a handler. The read used to sit unreturned inside the
 * import's `.then`, so a rejected read (no storage provider bonded yet) skipped the trailing
 * `.catch` and was an unhandled rejection; a fresh React app's own bonds test reported two
 * (2026-11-22). `@molecule/app-i18n-default`'s setupI18nDefault handles them the same way.
 *
 * @param provider - The bond's i18n provider variable.
 * @param storagePkg - The storage core package.
 * @returns The statements, indented for the setup function's body.
 */
function localePersistenceSetup(provider: string, storagePkg: string): string {
  return `  // Persist locale selection through the bonded storage provider.
  //
  // The import is dynamic for ORDERING, not optionality — the storage core is
  // alwaysInclude, so it ships in every generated app. Deferring by a microtask
  // makes this wiring run after EVERY setup*() call in bonds/index.ts; the i18n
  // bond is set up before the storage bond, so a static import + a direct get()
  // here would throw "no storage provider bonded" and locale restore would break.
  // Bundlers report this as INEFFECTIVE_DYNAMIC_IMPORT — that warning is expected.
  import('${storagePkg}')
    .then(({ get, set }) => {
      ${provider}.onLocaleChange((locale: string) => {
        set('molecule-locale', locale).catch((_error: unknown) => {
          // Storage refused the write (no provider bonded, or the browser blocks
          // storage): the new locale still applies, it is just not remembered.
        })
      })
      // Returned, so a failed read reaches the catch below.
      return get<string>('molecule-locale').then((saved: string | null) => {
        if (saved && saved !== ${provider}.getLocale()) {
          ${provider}.setLocale(saved).catch((_error: unknown) => {
            // The saved locale is no longer registered (pruned as unsupported, or
            // dropped in an app update) — keep the default locale instead of
            // surfacing an unhandled rejection on every boot.
          })
        }
      })
    })
    .catch((_error: unknown) => {
      // No storage provider bonded (or the wiring above threw) — locale
      // persistence is skipped and the default locale still applies.
    })`
}

/**
 * Generate i18n bond setup code that exports the provider instance.
 *
 * The i18n provider has a setter (setProvider) AND needs to be exported
 * for MoleculeProvider. The bond setup creates it, registers it, and
 * sets up locale persistence.
 */
function generateAppI18nBondSetup(
  pkg: InferredPackage,
  pascal: string,
  interfacePackage: string,
  projectPath: string,
): string | null {
  // Only handle app-side i18n bonds (not api-i18n bonds)
  if (getPackageStack(interfacePackage) !== 'app') return null

  // For the built-in createSimpleI18nProvider from the core @molecule/app-i18n,
  // the injection is handled via the i18n-simple bond setup path.
  // For third-party i18n providers (e.g., @molecule/app-i18n-i18next), detect the factory.
  const createFn = pkg.exports.find((e) => e.startsWith('create'))
  const providerExport = pkg.exports.find((e) => e === 'provider')

  if (!createFn && !providerExport) return null
  const locales = projectAppLocales(projectPath)
  if (locales) {
    const manifest = readRendererManifest(projectPath)
    const bindings = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
    const setup = packagesByRole('app', 'feature', 'i18n-default').find((name) =>
      bindings.includes(name),
    )
    if (!setup || !createFn) {
      throw new Error(`${pkg.name} needs a locale-aware provider factory for this scaffold.`)
    }
    return generateI18nDefaultSetupBond(
      undefined,
      setup,
      'i18nProvider',
      pascal,
      bindings,
      loadAppFrameworks()[getProjectAppFramework(projectPath) ?? '']?.bundler ?? 'vite',
      {
        primary: locales[0],
        factory: { package: pkg.name, name: createFn },
        offered: offeredSetupEntry(setup, projectPath),
      },
    )
  }

  const providerRef = createFn ? `${createFn}()` : 'provider'
  const importName = createFn ?? 'provider'
  const storagePkg = requirePackageByRole('app', 'core', 'storage')

  return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${interfacePackage}.
 * Exports i18nProvider for use in MoleculeProvider.
 */

import { setProvider } from '${interfacePackage}'
import { ${importName} } from '${pkg.name}'

import { ui as en } from '../locales/en/ui.js'

// One import per locale: every bundler (Vite, Metro, webpack) splits a static import() path.
const lazyLocale = (load: () => Promise<{ ui: Record<string, string> }>) => () =>
  load().then((m) => m.ui)

export const i18nProvider = ${
    providerRef === 'provider'
      ? 'provider'
      : `${createFn}({
  defaultLocale: 'en',
  locales: [
${generateLocaleArrayCode()},
  ],
})`
  }

export function setup${pascal}(): void {
  setProvider(i18nProvider)

${localePersistenceSetup('i18nProvider', storagePkg)}
}
`
}

/**
 * Generate the app's HTTP client bond with the API base URL both the dev proxy and the
 * deployed front serve.
 *
 * A provider bond whose factory defaults to `baseURL: ''` leaves `getClient().get('/items')`
 * pointing at the PAGE origin: Vite/the front answers its own `index.html` with a 200, so the
 * page receives HTML where it expects JSON. xr-molecule-flash-m206 (+19:08 → +20:46) lost
 * ~1.7 minutes to exactly that — the deploy's render check printed only `Cannot read properties
 * of undefined (reading 'length')`, the run guessed at the tag list twice, and only a
 * hand-written browser probe showed that `GET /tags` had never reached the API. The scaffold's
 * own `config.ts` already exports `API_BASE_URL` (`VITE_API_URL` or `/api`), and the auth bond
 * uses it, so the shared client reads the same value instead of carrying no base at all.
 *
 * The header is the guidance an executor reads before replacing this file (m208): page code
 * calls routes (`/items`), never `/api/items`, and a replacement bond must keep the base.
 *
 * @param pkg - The HTTP provider package (`@molecule/app-http-axios`).
 * @param pascal - The bond name in PascalCase (`AppHttpAxios`).
 * @param interfacePackage - The core package that exports the setter (`@molecule/app-http`).
 * @returns The bond file's source, or null when the provider exports no `create*` factory the
 *   base URL could be passed to (the generic generator then wires its `provider` instance).
 */
function generateAppHttpBondSetup(
  pkg: InferredPackage,
  pascal: string,
  interfacePackage: string,
): string | null {
  const factory = pkg.exports.find((name) => /^create[A-Z]/.test(name))
  if (!factory) return null
  return `/**
 * ${pascal} bond setup
 *
 * This is the app's ONE HTTP client. Its base URL is \`API_BASE_URL\` (\`/api\` unless
 * \`VITE_API_URL\` names another one), so \`getClient().get('/items')\` requests
 * \`/api/items\` — call the API with the route, not with an \`/api\` prefix.
 *
 * Keep the base URL when you replace this bond: a client without one sends page requests to
 * the page origin, whose \`index.html\` answers them with a 200 and the page reads HTML.
 */

import { setClient } from '${interfacePackage}'
import { ${factory} } from '${pkg.name}'

import { API_BASE_URL } from '../config.js'

export function setup${pascal}(): void {
  setClient(${factory}({ baseURL: API_BASE_URL }))
}
`
}

/**
 * Heuristic bond setup code generation (fallback when AI is unavailable).
 *
 * For named bond categories (oauth, payments), uses the bond registry directly:
 *   bond('oauth', 'github', { serverName, verify })
 *   bond('payments', 'stripe', paymentProvider)
 *
 * For singleton bonds with a setter (email, database, etc.), uses the setter:
 *   setTransport(transport)
 */
async function generateBondSetupCodeHeuristic(
  pkg: InferredPackage,
  bondName: string,
  interfacePackage: string,
  projectPath: string,
): Promise<string> {
  const pascal = bondNameToPascal(bondName)
  const meta = pkg.molecule as Record<string, unknown> | undefined
  const appSetup = meta?.appBondSetup as { generatorType?: string } | undefined

  // Data-driven app bond generation: dispatch based on registry appBondSetup.generatorType.
  // Theme and i18n providers need to export their instances so framework templates
  // can pass them to MoleculeProvider. This keeps config.ts provider-agnostic.
  if (appSetup?.generatorType === 'theme') {
    const appThemeSetup = generateAppThemeBondSetup(pkg, pascal, projectPath)
    if (appThemeSetup) return appThemeSetup
  }

  if (appSetup?.generatorType === 'i18n') {
    const appI18nSetup = generateAppI18nBondSetup(pkg, pascal, interfacePackage, projectPath)
    if (appI18nSetup) return appI18nSetup
  }

  if (appSetup?.generatorType === 'http') {
    const appHttpSetup = generateAppHttpBondSetup(pkg, pascal, interfacePackage)
    if (appHttpSetup) return appHttpSetup
  }

  // Check for bondWiring metadata (self-describing named bonds)
  const bondWiring = pkg.molecule?.bondWiring as
    | { type: string; bondCategory: string; nameExport?: string; providerExports?: string[] }
    | undefined

  if (bondWiring?.type === 'named') {
    const { bondCategory, nameExport, providerExports = [] } = bondWiring
    const stack = getPackageStack(interfacePackage) ?? 'api'
    const bondPkg = requirePackageByRole(stack, 'infrastructure', 'bond')

    // Resolve the provider import name. If `providerExports` is set, honor it.
    // Otherwise prefer `provider`, then `createProvider`, then any `*Provider` class.
    // This lets a package whose only public surface is `createProvider()` (e.g.
    // ai-openai, ai-deepseek) still bond cleanly without registry tweaking.
    const pickProviderImport = (exports: readonly string[]): string => {
      if (providerExports.length > 0) return providerExports[0]
      if (exports.includes('provider')) return 'provider'
      if (exports.includes('createProvider')) return 'createProvider'
      const klass = exports.find((e) => /Provider$/.test(e) && /^[A-Z]/.test(e))
      return klass ?? 'provider'
    }
    const importName = pickProviderImport(pkg.exports)
    const imports = providerExports.length > 0 ? providerExports : [importName]
    // Factory exports (create*) need to be called with () in the bond value.
    const isFactory = /^create[A-Z]/.test(importName)
    const providerValue = isFactory ? `${importName}()` : importName

    // For named bonds with a nameExport (e.g., OAuth: serverName), use that as the key
    if (nameExport) {
      return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to the bond registry as ${bondCategory} provider.
 */

import { bond } from '${bondPkg}'
import { ${imports.join(', ')} } from '${pkg.name}'

export function setup${pascal}(): void {
  bond('${bondCategory}', ${nameExport}, { ${imports.join(', ')} })
}
`
    }

    // For named bonds without a nameExport (e.g., payments, ai), derive name from package
    const lastSegment = pkg.name.split('-').pop() ?? pkg.name
    return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to the bond registry as ${bondCategory} provider '${lastSegment}'.
 */

import { bond } from '${bondPkg}'
import { ${imports.join(', ')} } from '${pkg.name}'

export function setup${pascal}(): void {
  bond('${bondCategory}', '${lastSegment}', ${providerValue})
}
`
  }

  // Resolve the interface from the project, then the bond's own dependency tree.
  const bondExports = pkg.exports
  let interfacePath = await findMoleculePackage(interfacePackage, projectPath)
  if (!interfacePath) {
    const resolvedBondPath = await realpath(pkg.path).catch(() => null)
    if (resolvedBondPath) {
      interfacePath = await findMoleculePackage(interfacePackage, resolvedBondPath)
    }
  }
  const interfaceEntry =
    !interfacePath || readPackageVersion(interfacePath) === getMoleculeVersion(interfacePackage)
      ? findRegistryPackage(interfacePackage)
      : undefined
  const interfaceExports =
    (interfacePath ? await scanExportsFromPath(interfacePath, interfacePackage) : undefined) ??
    interfaceEntry?.exports ??
    []
  const providerEntry = findRegistryPackage(pkg.name)
  const providerCategory = pkg.molecule?.category ?? providerEntry?.molecule?.category
  const interfaceCategory = interfaceEntry?.molecule?.category
  const secondaryCategorySetter =
    providerCategory && interfaceCategory && providerCategory !== interfaceCategory
      ? `set${providerCategory
          .split(/[-_]/)
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join('')}`
      : undefined
  const providerSetter =
    pkg.molecule?.bondSetter ??
    providerEntry?.molecule?.bondSetter ??
    (secondaryCategorySetter && interfaceExports.includes(secondaryCategorySetter)
      ? secondaryCategorySetter
      : undefined)
  const setter = findSetterExport(
    basename(interfacePath ?? interfacePackage),
    interfaceExports,
    bondExports,
    interfaceEntry?.molecule?.bondSetter,
    providerSetter,
  )
  const provider = findProviderExport(bondExports, setter, pkg.molecule?.providerExportName)

  // The bond can be used directly when its exports provide no registration pair.
  if (!setter || !provider) {
    // Re-export everything from the bond package
    return `/**
 * ${pascal} bond setup
 *
 * Re-exports ${pkg.name} for use in the app.
 */

export * from '${pkg.name}'

export function setup${pascal}(): void {
  // No explicit setup needed - configured via environment variables
}
`
  }

  // Factory exports (create*) need to be called with () in setup
  const isFactory = /^create[A-Z]/.test(provider)
  // Register exports (register*) are self-registering — call them directly, no setter
  const isRegister = /^register[A-Z]/.test(provider)
  const providerCall = isFactory ? `${provider}()` : provider

  // Registry-declared stub variant (bondSetup.generatorType): realtime bonds
  // (socketio/ws/sse) must DEFER their port bind — the scaffolded server
  // attaches the bonded provider to the API's HTTP server via
  // attachHttpServer (see templates/api/server.ts.tpl), so realtime shares
  // the API port instead of a standalone port a container/proxy may not
  // expose. A zero-config createProvider() binds nothing and silently waits
  // for an attach that never comes — without this, realtime is dead in a
  // fresh scaffold (the flagship templates avoid this via
  // @molecule/api-bonds-default-express; the custom-create path does not).
  const bondSetup = meta?.bondSetup as { generatorType?: string } | undefined
  if (bondSetup?.generatorType === 'realtime-deferred' && isFactory) {
    return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${interfacePackage}
 *
 * deferAttach: the provider binds NO port at creation — the scaffolded server
 * attaches it to the API's HTTP server (attachHttpServer) so realtime shares
 * the API port instead of a standalone port a container/proxy may not expose.
 */

import { ${setter} } from '${interfacePackage}'
import { ${provider} } from '${pkg.name}'

export function setup${pascal}(): void {
  ${setter}(${provider}({ deferAttach: true }))
}
`
  }

  // Self-registering bonds (register*) don't use the setter pattern — just import
  // and call the register function from the bond package.
  if (isRegister) {
    return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${interfacePackage}
 */

import { ${provider} } from '${pkg.name}'

export function setup${pascal}(): void {
  ${provider}()
}
`
  }

  // Check for additional setter/provider pairs (e.g. database exports both setPool/pool and setStore/store)
  const additionalPairs: Array<{ setter: string; provider: string }> = []
  for (const extraSetter of interfaceExports.filter((e) => /^(set|register)[A-Z]/.test(e))) {
    if (extraSetter === setter) continue
    // Derive the expected bond export name from the setter (e.g. setStore -> store)
    const derived = extraSetter.replace(/^(set|register)/, '')
    const derivedExport = derived.charAt(0).toLowerCase() + derived.slice(1)
    if (derivedExport !== provider && bondExports.includes(derivedExport)) {
      additionalPairs.push({ setter: extraSetter, provider: derivedExport })
    }
  }

  const reExportSetup = meta?.appBondSetup as
    | { exportName?: string; reExport?: boolean; reExportSubpath?: string; componentOnly?: boolean }
    | undefined
  const reExportFrom = reExportSetup?.reExportSubpath
    ? `${pkg.name}${reExportSetup.reExportSubpath}`
    : pkg.name

  if (
    reExportSetup?.componentOnly &&
    reExportSetup.reExport &&
    reExportSetup.exportName &&
    bondExports.includes(reExportSetup.exportName)
  ) {
    const componentExports = [`export { ${reExportSetup.exportName} } from '${reExportFrom}'`]
    const propsName = `${reExportSetup.exportName}Props`
    if (bondExports.includes(propsName)) {
      componentExports.push(`export type { ${propsName} } from '${reExportFrom}'`)
    }
    return `/**
 * ${pascal} bond setup
 *
 * Re-exports ${reExportSetup.exportName} from ${reExportFrom} so pages consume it
 * through bonds without eagerly bundling the synchronous root provider.
 */

${componentExports.join('\n')}

export function setup${pascal}(): void {
  // Component-only bond: no eager root provider registration required.
}
`
  }

  const bondReExports: string[] = []
  if (
    reExportSetup?.reExport &&
    reExportSetup.exportName &&
    bondExports.includes(reExportSetup.exportName)
  ) {
    bondReExports.push(`export { ${reExportSetup.exportName} } from '${reExportFrom}'`)
    const propsName = `${reExportSetup.exportName}Props`
    if (bondExports.includes(propsName)) {
      bondReExports.push(`export type { ${propsName} } from '${reExportFrom}'`)
    }
  }
  const bondReExportBlock = bondReExports.length > 0 ? `\n${bondReExports.join('\n')}\n` : ''

  // Consult the canonical shared wiring planner (`planPackageWiring`) so scaffolded bond setup
  // matches contract docs and README Bond Wiring: preserving multi-arg keyed setters such as
  // `setNativeProvider('apn', provider)` and self-contained factory config like
  // `setNativeProvider('apn', createProvider({ platform: 'apn' }))` instead of broken `setProvider(provider)`.
  const isSpecialFontBasePath = setter === 'setFont' && interfacePackage === '@molecule/app-fonts'
  if (!isSpecialFontBasePath) {
    const rawPkgEntry = getRawRegistry().packages[pkg.name]
    const rawCoreEntry = getRawRegistry().packages[interfacePackage]
    let quickStartCode = rawPkgEntry?.quickStart
    if (!quickStartCode) {
      try {
        const readmePath = join(pkg.path, 'README.md')
        if (existsSync(readmePath)) {
          const readmeText = readFileSync(readmePath, 'utf8')
          const qsMatch = readmeText.match(/##\s+Quick\s+Start[\s\S]*?```[^\n]*\n([\s\S]*?)```/i)
          if (qsMatch?.[1]) quickStartCode = qsMatch[1]
        }
      } catch (_error) {
        // Optional README read fallback; planner still runs from exports metadata.
      }
    }
    const planned = planPackageWiring(
      pkg.name,
      {
        implements: interfacePackage,
        type: 'provider',
        category: providerCategory,
        stack: pkg.molecule?.stack ?? rawPkgEntry?.stack,
        bondWiring: pkg.molecule?.bondWiring ?? rawPkgEntry?.bondWiring,
        bondSetter: providerSetter,
        providerExportName: pkg.molecule?.providerExportName ?? rawPkgEntry?.providerExportName,
        exports: bondExports,
        secrets: rawPkgEntry?.secrets,
        ...(quickStartCode ? { quickStart: quickStartCode } : {}),
      },
      {
        category: interfaceCategory,
        bondSetter: interfaceEntry?.molecule?.bondSetter ?? rawCoreEntry?.bondSetter,
        exports: interfaceExports,
      },
    )
    if (
      planned.kind !== 'named_bond' &&
      planned.imports.length > 0 &&
      planned.calls &&
      planned.calls.length > 0 &&
      !planned.requiresRuntimeOptions
    ) {
      const plannedImports = planned.imports
        .map((imp) => importStatement(imp.names, imp.from))
        .join('\n')
      const plannedCalls = planned.calls.map((call) => `  ${call}`).join('\n')
      return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${interfacePackage}
 */

${plannedImports}
${bondReExportBlock}
export function setup${pascal}(): void {
${plannedCalls}
}
`
    }
  }

  // Wrapped as prettier wraps them: three body-parser setters overran the print width.
  const setterImports = importStatement(
    [setter, ...additionalPairs.map((p) => p.setter)],
    interfacePackage,
  )
  const providerImports = importStatement(
    [provider, ...additionalPairs.map((p) => p.provider)],
    pkg.name,
  )
  // Local font faces load from `<basePath>fonts/<file>`; a site served under a
  // sub-path (Vite `base`, BASE_PATH) 404s every face at `/fonts/…` unless the
  // app passes the base it already knows. Only the app knows it — the bond
  // cannot discover it reliably in both dev and the built site. A platform with
  // no document base says so with `fontBasePathExpr: null` (React Native), and
  // the bond then passes no base at all.
  const fontBasePathExpr =
    loadAppFrameworks()[getProjectAppFramework(projectPath) ?? '']?.fontBasePathExpr
  const fontBasePath =
    fontBasePathExpr === undefined ? 'import.meta.env.BASE_URL' : fontBasePathExpr
  const setterCall =
    setter === 'setFont' && interfacePackage === '@molecule/app-fonts'
      ? fontBasePath === null
        ? `${setter}(${providerCall})`
        : `${setter}(${providerCall}, { basePath: ${fontBasePath} })`
      : `${setter}(${providerCall})`
  const allSetupCalls = [setterCall, ...additionalPairs.map((p) => `${p.setter}(${p.provider})`)]
    .map((call) => `  ${call}`)
    .join('\n')

  return `/**
 * ${pascal} bond setup
 *
 * Wires ${pkg.name} to ${interfacePackage}
 */

${setterImports}
${providerImports}
${bondReExportBlock}
export function setup${pascal}(): void {
${allSetupCalls}
}
`
}

/**
 * Generate setup using the middleware instance or factory the package exports.
 */
function generateMiddlewareSetup(
  pkg: InferredPackage,
  middlewareName: string,
  apiFramework: string = DEFAULT_API_FRAMEWORK,
): string {
  const fw = getApiFrameworkConfig(apiFramework)
  // One derivation, shared with every site that names this middleware in
  // generated code — see middlewareIdentifier.
  const camelName = middlewareIdentifier(middlewareName)
  const capitalizedName = camelName.charAt(0).toUpperCase() + camelName.slice(1)

  const exports = pkg.exports

  // Prefer a pre-built instance with the same name (e.g., `cors`, `bodyParser`, `cookieParser`)
  const prebuiltExport = exports.find((e) => e === camelName || e === `${camelName}Middleware`)

  if (prebuiltExport) {
    return `/**
 * ${capitalizedName} middleware setup
 */

${fw.middlewareTypeImport}
import { ${prebuiltExport} } from '${pkg.name}'

export const ${camelName}Middleware: ${fw.middlewareType} = ${prebuiltExport}

export { ${camelName}Middleware as default }
`
  }

  // Registry-declared wiring (e.g. billing-routes): a create* factory that needs
  // arguments. The registry entry's `middlewareSetup` supplies the exact call
  // expression plus a generated config module (e.g. src/tiers.ts) holding the
  // app-specific data the CLI cannot know (price IDs) — keeping package
  // knowledge in the registry, not in this generator.
  const middlewareSetup = pkg.molecule?.middlewareSetup as
    { configFile?: string; configImport?: string; expression: string } | undefined
  if (middlewareSetup) {
    const createImport = exports.find((e) => /^create[A-Z]/.test(e))
    return `/**
 * ${capitalizedName} middleware setup
 */

${fw.middlewareTypeImport}
import { ${createImport} } from '${pkg.name}'
${middlewareSetup.configImport ? `${middlewareSetup.configImport}\n` : ''}
export const ${camelName}Middleware: ${fw.middlewareType} = ${middlewareSetup.expression}

export { ${camelName}Middleware as default }
`
  }

  // Fall back to a create* factory function
  const createFunction =
    exports.find((e) => /^create[A-Z]/.test(e)) ?? `create${capitalizedName}Middleware`

  return `/**
 * ${capitalizedName} middleware setup
 */

${fw.middlewareTypeImport}
import { ${createFunction} } from '${pkg.name}'

export const ${camelName}Middleware: ${fw.middlewareType} = ${createFunction}()

export { ${camelName}Middleware as default }
`
}

// =============================================================================
// Service bond generation
// =============================================================================

/**
 * Generate service bond files.
 *
 * Uses the heuristic which reads `molecule.services` metadata from the
 * registry — deterministic and correct. AI generation is skipped because
 * it hallucinates wrong export/function names.
 */
async function generateServiceBondFiles(
  allMolecules: string[],
  projectPath: string,
  _resourcePlans: InjectionPlan[],
): Promise<FileOperation[]> {
  const { loadRegistry } = await import('./registry.js')
  const allPackages = loadRegistry()
  return generateServiceBondFilesHeuristic(allMolecules, projectPath, allPackages)
}

/**
 * Heuristic service bond file generation (fallback).
 *
 * - Device resource -> bond('device', deviceService)
 * - Payment resource -> bond('plans', planService) + bond('paymentRecords', paymentRecordService)
 */
function generateServiceBondFilesHeuristic(
  allMolecules: string[],
  projectPath: string,
  allPackages?: InferredPackage[],
): FileOperation[] {
  const files: FileOperation[] = []
  const bondPkg = requirePackageByRole('api', 'infrastructure', 'bond')

  // Data-driven: scan all packages for molecule.services metadata
  if (allPackages) {
    for (const pkg of allPackages) {
      const services = pkg.molecule?.services as
        Array<{ export: string; bondCategory: string; bondType?: string }> | undefined

      if (!services || services.length === 0) continue
      if (!allMolecules.includes(pkg.name)) continue

      const shortName = extractShortName(pkg.name)
      const pascal = shortName.replace(/(^|-)(\w)/g, (_: string, __: string, c: string) =>
        c.toUpperCase(),
      )

      const importNames = services.map((s) => s.export)
      const bondLines = services.map((s) => {
        return `  bond('${s.bondCategory}', ${s.export})`
      })

      files.push({
        action: 'create',
        targetPath: join(projectPath, 'src', 'bonds', `service-${shortName}.ts`),
        content: `/**
 * ${pascal} service bond setup
 *
 * Registers services from ${pkg.name} with the bond system.
 */

import { bond } from '${bondPkg}'
import { ${importNames.join(', ')} } from '${pkg.name}'

export function setupService${pascal}(): void {
${bondLines.join('\n')}
}
`,
        description: `Create ${pascal} service bond setup`,
      })
    }
  }

  return files
}

// =============================================================================
// Holistic project file synthesis
// =============================================================================

/** Recognize the default router and any optional provider routers from its module. */
function editableRouterImports(text: string): IterableIterator<RegExpMatchArray> {
  return text.matchAll(
    /import\s+(resource\w+Router)(?:,\s*\{([^}]+)\})?\s+from\s+['"]\.\.\/handlers\/([\w-]+)\.js['"]/g,
  )
}

/**
 * Whether a router file is still the bare template placeholder — nothing mounted, nothing
 * registered, no header.
 *
 * @param text - The file's text.
 * @returns True when the scaffold has not written this file yet.
 */
function untouchedRouter(text: string): boolean {
  return (
    !text.includes(GENERATED_ROUTER_MARKER) &&
    !/\brouter\.(?:use|get|post|put|patch|delete|all)\(/.test(text)
  )
}

/** Recognize the older scaffold placeholder after create mounted its app handler index. */
function scaffoldHandlerOnlyRouter(text: string): boolean {
  const printer = ts.createPrinter({ removeComments: true })
  const normalize = (content: string): string =>
    printer
      .printFile(ts.createSourceFile('router.ts', content, ts.ScriptTarget.ES2022, true))
      .replaceAll('"', "'")
  const { routerImport, routerCreate } = getApiFrameworkConfig(DEFAULT_API_FRAMEWORK)
  return (
    normalize(text) ===
    normalize(`${routerImport}
import handlers from '../handlers/index.js'
export const router = ${routerCreate}
router.use(handlers)
`)
  )
}

/** Locate generated calls by syntax, independent of their old or formatted layout. */
function contractRouterBlocks(text: string): { key: string; start: number; end: number }[] {
  const source = ts.createSourceFile('router.ts', text, ts.ScriptTarget.ES2022, true)
  const blocks: { key: string; start: number; end: number }[] = []
  for (const statement of source.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isCallExpression(statement.expression)) continue
    const call = statement.expression
    if (!ts.isPropertyAccessExpression(call.expression)) continue
    const receiver = call.expression.expression
    if (!ts.isIdentifier(receiver) || receiver.text !== 'router') continue
    const method = call.expression.name.text
    const owner = method === 'use' ? call.arguments[0] : call.arguments.at(-1)
    if (!owner) continue
    let key: string
    if (method === 'use') {
      if (
        call.arguments.length !== 1 ||
        !ts.isCallExpression(owner) ||
        !ts.isPropertyAccessExpression(owner.expression)
      )
        continue
      const gate = owner.expression
      if (
        gate.name.text !== 'verifyMiddleware' ||
        !ts.isIdentifier(gate.expression) ||
        !/^\w+Authorization$/.test(gate.expression.text)
      )
        continue
      key = `gate:${gate.expression.text}`
    } else {
      if (
        !['get', 'post', 'put', 'patch', 'delete', 'all'].includes(method) ||
        !call.arguments[0] ||
        !ts.isNoSubstitutionTemplateLiteral(call.arguments[0]) ||
        !ts.isPropertyAccessExpression(owner) ||
        !ts.isIdentifier(owner.expression) ||
        !/^[A-Z]\w*$/.test(owner.expression.text)
      )
        continue
      key = `route:${owner.expression.text}.${owner.name.text}`
    }
    blocks.push({ key, start: call.getStart(source), end: call.end })
  }
  return blocks
}

/** Update existing mounts of the resource whose auth contract the project controls. */
function mergeContractRouter(existing: string, generated: string, resource: string): string {
  const name = extractResourceName(resource)
  const routePrefix = `route:${name}.`
  const gate = `gate:${name.charAt(0).toLowerCase() + name.slice(1)}Authorization`
  const replacements = new Map(
    contractRouterBlocks(generated)
      .filter(({ key }) => key === gate || key.startsWith(routePrefix))
      .map(({ key, start, end }) => [key, generated.slice(start, end)]),
  )
  let merged = existing
  // Apply edits backwards so earlier offsets and app-owned bytes remain intact.
  for (const { key, start, end } of contractRouterBlocks(existing).reverse()) {
    const replacement = replacements.get(key)
    if (replacement) merged = merged.slice(0, start) + replacement + merged.slice(end)
  }
  return merged
}

/** Fill a stock scaffold router or add to a generated router's existing mounts. */
function routerContentForInjection(
  existing: string | null,
  generated: string,
  contractResource?: string,
): Pick<FileOperation, 'action' | 'content'> | undefined {
  if (existing === null) return undefined
  if (!existing.includes(GENERATED_ROUTER_MARKER)) {
    if (untouchedRouter(existing)) return { action: 'create', content: generated }
    if (!scaffoldHandlerOnlyRouter(existing)) return undefined
    // Retain the app handler mount. The merge inserts auth gates above it and
    // package routes below it, and the generated header describes those routes.
    const source = ts.createSourceFile('router.ts', generated, ts.ScriptTarget.ES2022, true)
    const header = generated.slice(0, source.statements[0]?.getStart(source) ?? 0)
    const withHeader = header + existing
    const merged = extendApiRouter(withHeader, generated)
    if (merged === withHeader) return undefined
    return {
      action: 'modify',
      content: sortImportStatements(merged, 'router.ts'),
    }
  }
  const withContract = contractResource
    ? mergeContractRouter(existing, generated, contractResource)
    : existing
  const merged = extendApiRouter(withContract, generated)
  return merged === existing ? undefined : { action: 'modify', content: merged }
}

/**
 * Synthesize holistic project files from all injection plans.
 *
 * Creates files that require a global view of all molecules:
 * - Editable resource routers and wrappers for packages that expose HTTP maps
 * - router.ts (all routes from all resources)
 * - server.ts (API app with middleware, bonds, error handling)
 * - bonds/index.ts (setupBonds function calling all bond + service setups)
 * - Service bond files (device service, payment services)
 */
interface ConfigurableResourceOptionSlot {
  /** Valid TS identifier used on `ResourceOptions` and `resourceOptions.<slotKey>`. */
  slotKey: string
  /** Imported router factory name (for example `createArticleRouter`). */
  factoryName: string
  /** Exact package specifier the router factory is imported from. */
  moduleSpecifier: string
}

const RESOURCE_ROUTER_FACTORY_RE = /^create[A-Z][A-Za-z0-9_]*Router$/

function toResourceOptionSlotKey(fileStem: string): string {
  const cleaned = fileStem.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  const camel = cleaned.replace(/-+([A-Za-z0-9])/g, (_m, ch: string) => ch.toUpperCase())
  return /^[A-Za-z_$][\w$]*$/.test(camel) ? camel : 'resource'
}

/**
 * Inspect an editable Express resource handler via AST to find a `@molecule/*`
 * `create*Router(...)` factory call whose options object can accept `...resourceOptions.<slotKey>`.
 */
function detectConfigurableRouterFactory(
  source: string,
  fileStem: string,
): {
  slot: ConfigurableResourceOptionSlot
  argsStart: number
  argsEnd: number
  optionsArg: ts.ObjectLiteralExpression | null
  alreadySpreadsResourceOptions: boolean
  hasResourceOptionsImport: boolean
  lastImportEnd: number
  sf: ts.SourceFile
} | null {
  const sf = ts.createSourceFile('handler.ts', source, ts.ScriptTarget.Latest, true)
  const importedFactories = new Map<string, { factoryName: string; moduleSpecifier: string }>()
  let hasResourceOptionsImport = false
  let lastImportEnd = 0
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue
    lastImportEnd = stmt.getEnd()
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue
    const spec = stmt.moduleSpecifier.text
    if (spec === '../resource-options.js' || spec === '../resource-options') {
      hasResourceOptionsImport = true
      continue
    }
    if (!spec.startsWith('@molecule/')) continue
    const nb = stmt.importClause?.namedBindings
    if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) {
        if (el.isTypeOnly) continue
        const orig = (el.propertyName ?? el.name).text
        if (RESOURCE_ROUTER_FACTORY_RE.test(orig)) {
          importedFactories.set(el.name.text, { factoryName: orig, moduleSpecifier: spec })
        }
      }
    }
  }
  if (importedFactories.size === 0) return null

  const slotKey = toResourceOptionSlotKey(fileStem)
  let matchedCall: {
    factoryName: string
    moduleSpecifier: string
    call: ts.CallExpression
    optionsArg: ts.ObjectLiteralExpression | null
  } | null = null

  const visit = (node: ts.Node): void => {
    if (matchedCall) return
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const factory = importedFactories.get(node.expression.text)
      if (factory && node.arguments.length <= 1) {
        const firstArg = node.arguments[0]
        if (!firstArg || ts.isObjectLiteralExpression(firstArg)) {
          matchedCall = {
            factoryName: factory.factoryName,
            moduleSpecifier: factory.moduleSpecifier,
            call: node,
            optionsArg: firstArg ?? null,
          }
          return
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (!matchedCall) return null

  const found = matchedCall as {
    factoryName: string
    moduleSpecifier: string
    call: ts.CallExpression
    optionsArg: ts.ObjectLiteralExpression | null
  }
  const alreadySpreadsResourceOptions = Boolean(
    found.optionsArg?.properties.some(
      (prop) =>
        ts.isSpreadAssignment(prop) &&
        prop.expression.getText(sf).replace(/\s+/g, '') === `resourceOptions.${slotKey}`,
    ),
  )
  const openParen = source.indexOf('(', found.call.expression.getEnd())
  return {
    slot: {
      slotKey,
      factoryName: found.factoryName,
      moduleSpecifier: found.moduleSpecifier,
    },
    argsStart: openParen + 1,
    argsEnd: found.call.getEnd() - 1,
    optionsArg: found.optionsArg,
    alreadySpreadsResourceOptions,
    hasResourceOptionsImport,
    lastImportEnd,
    sf,
  }
}

/**
 * Inject `import { resourceOptions } from '../resource-options.js'` and
 * `...resourceOptions.<slotKey>` into a newly created `create*Router(...)` handler file.
 */
function wireResourceOptionsIntoHandler(
  source: string,
  fileStem: string,
): { content: string; slot: ConfigurableResourceOptionSlot | null } {
  const info = detectConfigurableRouterFactory(source, fileStem)
  if (!info) return { content: source, slot: null }

  const edits: Array<{ start: number; end: number; text: string }> = []
  if (!info.hasResourceOptionsImport && info.lastImportEnd > 0) {
    edits.push({
      start: info.lastImportEnd,
      end: info.lastImportEnd,
      text: `\n\nimport { resourceOptions } from '../resource-options.js'`,
    })
  }
  if (!info.alreadySpreadsResourceOptions) {
    const spreadExpr = `...resourceOptions.${info.slot.slotKey}`
    if (!info.optionsArg) {
      edits.push({
        start: info.argsStart,
        end: info.argsEnd,
        text: `{ ${spreadExpr} }`,
      })
    } else if (info.optionsArg.properties.length === 0) {
      edits.push({
        start: info.optionsArg.getStart(info.sf),
        end: info.optionsArg.getEnd(),
        text: `{ ${spreadExpr} }`,
      })
    } else {
      const objStart = info.optionsArg.getStart(info.sf)
      const objEnd = info.optionsArg.getEnd()
      const objText = source.slice(objStart, objEnd)
      const lastProp = info.optionsArg.properties[info.optionsArg.properties.length - 1]!
      const trailingGap = source.slice(lastProp.getEnd(), objEnd - 1)
      const hasComma = trailingGap.trimStart().startsWith(',')
      if (objText.includes('\n')) {
        const firstPropStart = info.optionsArg.properties[0]!.getStart(info.sf)
        const lineStart = source.lastIndexOf('\n', firstPropStart) + 1
        const propIndent = /^[ \t]*/.exec(source.slice(lineStart, firstPropStart))?.[0] ?? '  '
        const insertPos = hasComma
          ? lastProp.getEnd() + trailingGap.indexOf(',') + 1
          : lastProp.getEnd()
        const prefix = hasComma ? '' : ','
        edits.push({
          start: insertPos,
          end: insertPos,
          text: `${prefix}\n${propIndent}${spreadExpr},`,
        })
      } else {
        const insertPos = objEnd - 1
        const prefix = hasComma ? ' ' : ', '
        edits.push({
          start: insertPos,
          end: insertPos,
          text: `${prefix}${spreadExpr} `,
        })
      }
    }
  }

  if (edits.length === 0) return { content: source, slot: info.slot }
  edits.sort((a, b) => b.start - a.start)
  let updated = source
  for (const edit of edits) {
    updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end)
  }
  return { content: updated, slot: info.slot }
}

/**
 * Render a fresh `api/src/resource-options.ts` or AST-update an existing one with any newly
 * installed configurable resource slots while preserving user edits and policies.
 */
function synthesizeResourceOptionsContent(
  existing: string | null,
  slots: readonly ConfigurableResourceOptionSlot[],
): string | null {
  const deduped = new Map<string, ConfigurableResourceOptionSlot>()
  for (const slot of slots) {
    if (!deduped.has(slot.slotKey)) deduped.set(slot.slotKey, slot)
  }
  const ordered = [...deduped.values()].sort((a, b) => a.slotKey.localeCompare(b.slotKey))

  if (!existing) {
    if (ordered.length === 0) return null
    const importLines = [...ordered]
      .sort((a, b) => a.moduleSpecifier.localeCompare(b.moduleSpecifier))
      .map((slot) => `import type { ${slot.factoryName} } from '${slot.moduleSpecifier}'`)
    const fieldLines = ordered.map(
      (slot) => `  ${slot.slotKey}?: NonNullable<Parameters<typeof ${slot.factoryName}>[0]>`,
    )
    return [
      '/**',
      ' * Application-owned configuration for installed `@molecule/api-resource-*` routers',
      ' * and resource access policies.',
      ' *',
      ' * Edit this file instead of generated `src/handlers/*.ts` or `src/server.ts`.',
      ` * \`${CLI_COMMAND} inject\` manages the typed \`ResourceOptions\` slots while preserving your`,
      ' * configured option values and `registerResourcePolicies()` implementation.',
      ' */',
      '',
      ...importLines,
      '',
      '/** Typed router option slots for installed configurable resources. */',
      'export interface ResourceOptions {',
      ...fieldLines,
      '}',
      '',
      '/** Router option overrides spread into generated `src/handlers/*.ts` factories. */',
      'export const resourceOptions: ResourceOptions = {}',
      '',
      '/**',
      ' * Register parent-resource access policies and startup resource hooks.',
      ' *',
      ' * `server.ts` awaits this in development, test, and production after `setupBonds()`',
      ' * and migrations complete, before `seedDevData()` and `server.listen()`.',
      ' */',
      'export async function registerResourcePolicies(): Promise<void> {',
      '  // Register custom resource access policies here.',
      '}',
      '',
    ].join('\n')
  }

  if (ordered.length === 0) return null
  const sf = ts.createSourceFile('resource-options.ts', existing, ts.ScriptTarget.Latest, true)
  let resourceOptionsInterface: ts.InterfaceDeclaration | undefined
  const existingImports = new Map<string, Map<string, string>>()
  const existingLocalNames = new Set<string>()
  const moleculeImportDecls: Array<{ spec: string; start: number; end: number }> = []
  let lastNonRelativeImportEnd: number | null = null
  let firstRelativeImportStart: number | null = null

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      const start = stmt.getStart(sf)
      const end = stmt.getEnd()
      if (spec.startsWith('.')) {
        if (firstRelativeImportStart === null) firstRelativeImportStart = start
      } else {
        lastNonRelativeImportEnd = end
      }
      if (spec.startsWith('@molecule/')) {
        moleculeImportDecls.push({ spec, start, end })
      }
      const names = existingImports.get(spec) ?? new Map<string, string>()
      if (stmt.importClause?.name) {
        existingLocalNames.add(stmt.importClause.name.text)
      }
      const nb = stmt.importClause?.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          const exportedName = (el.propertyName ?? el.name).text
          const localName = el.name.text
          names.set(exportedName, localName)
          existingLocalNames.add(localName)
        }
      } else if (nb && ts.isNamespaceImport(nb)) {
        existingLocalNames.add(nb.name.text)
      }
      existingImports.set(spec, names)
    } else if (ts.isInterfaceDeclaration(stmt) && stmt.name.text === 'ResourceOptions') {
      resourceOptionsInterface = stmt
    }
  }
  if (!resourceOptionsInterface) return null

  const existingMembers = new Set<string>()
  let placeholderMember: ts.PropertySignature | undefined
  for (const member of resourceOptionsInterface.members) {
    if (
      ts.isPropertySignature(member) &&
      member.name &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
    ) {
      if (member.name.text === '_slot') placeholderMember = member
      else existingMembers.add(member.name.text)
    }
  }

  const missingSlots = ordered.filter((slot) => !existingMembers.has(slot.slotKey))
  if (missingSlots.length === 0) return null

  const localFactoryBySlot = new Map<string, string>()
  const missingImports: Array<{
    moduleSpecifier: string
    factoryName: string
    localName: string
  }> = []
  for (const slot of missingSlots) {
    const importedLocal = existingImports.get(slot.moduleSpecifier)?.get(slot.factoryName)
    if (importedLocal) {
      localFactoryBySlot.set(slot.slotKey, importedLocal)
      continue
    }
    let localName = slot.factoryName
    if (existingLocalNames.has(localName)) {
      let suffix = 2
      while (existingLocalNames.has(`${slot.factoryName}Type${suffix === 2 ? '' : suffix}`)) {
        suffix += 1
      }
      localName = `${slot.factoryName}Type${suffix === 2 ? '' : suffix}`
    }
    existingLocalNames.add(localName)
    localFactoryBySlot.set(slot.slotKey, localName)
    missingImports.push({
      moduleSpecifier: slot.moduleSpecifier,
      factoryName: slot.factoryName,
      localName,
    })
  }
  const compareImportSpec = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
  missingImports.sort((a, b) => compareImportSpec(a.moduleSpecifier, b.moduleSpecifier))

  const newFieldLines = missingSlots.map((slot) => {
    const localFactory = localFactoryBySlot.get(slot.slotKey) ?? slot.factoryName
    return `  ${slot.slotKey}?: NonNullable<Parameters<typeof ${localFactory}>[0]>`
  })

  const edits: Array<{ start: number; end: number; text: string }> = []
  if (placeholderMember) {
    const memberStart = placeholderMember.getStart(sf)
    const memberEnd = placeholderMember.getEnd()
    const lineStart = existing.lastIndexOf('\n', memberStart) + 1
    const nextNewline = existing.indexOf('\n', memberEnd)
    const beforeOnLine = existing.slice(lineStart, memberStart)
    const afterOnLine = existing.slice(
      memberEnd,
      nextNewline === -1 ? existing.length : nextNewline,
    )
    if (beforeOnLine.trim() === '' && afterOnLine.trim() === '') {
      let lineEnd = nextNewline === -1 ? existing.length : nextNewline + 1
      if (nextNewline === -1 && existing[memberEnd] === '\r') lineEnd = memberEnd + 1
      edits.push({
        start: lineStart,
        end: lineEnd,
        text: `${newFieldLines.join('\n')}\n`,
      })
    } else {
      edits.push({
        start: memberStart,
        end: memberEnd,
        text: `\n${newFieldLines.join('\n')}${afterOnLine.trim() ? '\n' : ''}`,
      })
    }
  } else {
    const ifaceCloseBrace = resourceOptionsInterface.getEnd() - 1
    const beforeClose = existing.slice(0, ifaceCloseBrace)
    const needsLeadingNewline = !beforeClose.endsWith('\n')
    edits.push({
      start: ifaceCloseBrace,
      end: ifaceCloseBrace,
      text: `${needsLeadingNewline ? '\n' : ''}${newFieldLines.join('\n')}\n`,
    })
  }

  if (missingImports.length > 0) {
    const formatImport = (entry: {
      moduleSpecifier: string
      factoryName: string
      localName: string
    }): string =>
      entry.localName === entry.factoryName
        ? `import type { ${entry.factoryName} } from '${entry.moduleSpecifier}'`
        : `import type { ${entry.factoryName} as ${entry.localName} } from '${entry.moduleSpecifier}'`
    if (moleculeImportDecls.length > 0) {
      const buckets = new Map<number, string[]>()
      for (const entry of missingImports) {
        let insertIdx = moleculeImportDecls.length
        for (let i = 0; i < moleculeImportDecls.length; i += 1) {
          if (compareImportSpec(entry.moduleSpecifier, moleculeImportDecls[i]!.spec) < 0) {
            insertIdx = i
            break
          }
        }
        const bucket = buckets.get(insertIdx) ?? []
        bucket.push(formatImport(entry))
        buckets.set(insertIdx, bucket)
      }
      for (const [insertIdx, importLines] of buckets) {
        if (insertIdx === 0) {
          const firstMol = moleculeImportDecls[0]!
          edits.push({
            start: firstMol.start,
            end: firstMol.start,
            text: `${importLines.join('\n')}\n`,
          })
        } else {
          const prevMol = moleculeImportDecls[insertIdx - 1]!
          edits.push({
            start: prevMol.end,
            end: prevMol.end,
            text: `\n${importLines.join('\n')}`,
          })
        }
      }
    } else if (lastNonRelativeImportEnd !== null) {
      const importText = missingImports.map(formatImport).join('\n')
      edits.push({
        start: lastNonRelativeImportEnd,
        end: lastNonRelativeImportEnd,
        text: `\n\n${importText}`,
      })
    } else if (firstRelativeImportStart !== null) {
      const importText = missingImports.map(formatImport).join('\n')
      edits.push({
        start: firstRelativeImportStart,
        end: firstRelativeImportStart,
        text: `${importText}\n\n`,
      })
    } else {
      const importText = missingImports.map(formatImport).join('\n')
      const insertAt = sf.statements[0] ? sf.statements[0].getFullStart() : 0
      const leading = sf.statements[0]
        ? existing.slice(insertAt, sf.statements[0].getStart(sf))
        : ''
      // Place imports after any leading file header JSDoc comment, preserving the interface JSDoc.
      const firstCommentEnd = leading.indexOf('*/')
      if (firstCommentEnd !== -1 && leading.indexOf('/**', firstCommentEnd + 2) !== -1) {
        const afterFirstComment = insertAt + firstCommentEnd + 2
        edits.push({
          start: afterFirstComment,
          end: afterFirstComment,
          text: `\n\n${importText}`,
        })
      } else {
        const pos = sf.statements[0] ? sf.statements[0].getStart(sf) : 0
        edits.push({
          start: pos,
          end: pos,
          text: `${importText}\n\n`,
        })
      }
    }
  }

  edits.sort((a, b) => b.start - a.start)
  let updated = existing
  for (const edit of edits) {
    updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end)
  }
  return updated
}

export async function synthesizeProjectFiles(
  plans: InjectionPlan[],
  allMolecules: string[],
  projectPath: string,
  registryPackages?: InferredPackage[],
  apiFramework?: string,
  {
    optionalFeatures = deriveOptionalFeatures(allMolecules, registryPackages),
  }: { optionalFeatures?: ReadonlySet<string> } = {},
): Promise<FileOperation[]> {
  const fw = apiFramework ?? getProjectApiFramework(projectPath)
  const runtime = projectApiRuntimeConfig(projectPath)
  assertRuntimePackages(runtime, allMolecules)
  const files: FileOperation[] = []
  const configurableResourceSlots: ConfigurableResourceOptionSlot[] = []

  const resourcePlans = plans.filter((p) => p.moleculePackage?.type === 'resource')

  const authContract = readProjectAuthContract(projectPath)
  const routerPath = join(projectPath, 'src', 'App', 'router.ts')
  const existingRouter = await readFile(routerPath, 'utf8').catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return ''
      console.warn(`[injector] leaving ${routerPath} untouched — it could not be read`)
      return null
    },
  )
  const resourceRouters = new Map<string, ResourceRouter>()

  // Generate wrappers for resources that have active routes — plus any resource
  // exporting `authorization`, whose wrapper the router imports for the global
  // gate even when the resource's own routes are all inactive (see
  // generateRouterContent: without the wrapper that import is a missing
  // module, TS2307).
  const routablePlans = resourcePlans.filter((plan) => {
    if (!plan.moleculePackage) return false
    if (plan.moleculePackage.exports.includes('authorization')) return true
    return plan.moleculePackage.routes.some((r) =>
      isResourceRouteActive(plan.molecule, r, optionalFeatures),
    )
  })

  // Write the resource's HTTP source into a new app. Previously generated wrappers
  // can hold app configuration, and stay mounted when that app is reinjected.
  for (const plan of routablePlans) {
    const pkg = plan.moleculePackage
    if (!pkg) continue
    const resourceName = extractResourceName(plan.molecule)
    const wrapperPath = join(projectPath, 'src', 'App', 'Resource', resourceName, 'index.ts')
    // `resourceName` is derived from the molecule NAME, which is data:
    // {@link planInjection} refuses an escaping one up front, and that refusal is
    // what normally keeps this path inside the project. This function is
    // exported and takes whatever plans it is handed, so the containment is
    // asserted here too — a name carrying `..` resolves this join ABOVE the
    // project root (the wrapper would be written outside it, with the served
    // tree as its only boundary). Skip loudly rather than write.
    if (!isInside(projectPath, wrapperPath)) {
      console.warn(
        `[injector] skipping the ${resourceName} resource wrapper — it resolves outside ${projectPath}`,
      )
      continue
    }

    const source = pkg.molecule?.expressRouter
    const sourceCompatible =
      !source || isExpressRouterCompatibleWithProject(projectPath, pkg, source)
    const factory = requestHandlerMapFactory(pkg, pkg.exports.length ? pkg.exports : undefined)
    const wrapperExists = lstatSync(wrapperPath, { throwIfNoEntry: false })
    const useEditableSource =
      source && fw === 'express' && authContract?.resourcePackage !== pkg.name
    if ((factory || (useEditableSource && sourceCompatible)) && wrapperExists) continue
    if (useEditableSource) {
      const resource = resourceRouterFile(
        projectPath,
        pkg,
        source,
        existingRouter ?? '',
        resourceRouters,
        optionalFeatures,
      )
      if (resource) {
        const targetPath = join(projectPath, 'src', 'handlers', `${resource.file}.ts`)
        const targetExists = Boolean(lstatSync(targetPath, { throwIfNoEntry: false }))
        if (!sourceCompatible) {
          // Existing pinned app already owns its editable handler file: keep mounting only the
          // routers it actually exports without injecting an unavailable subpath import (such as
          // `/express`). When no handler file exists yet, fall through to the root-import wrapper.
          if (targetExists) {
            const existing = await readFile(targetPath, 'utf8')
            const exportedNames = exportedRouterValueNames(existing)
            const presentFeatures = resource.features.flatMap((feature) => {
              const actualExport = resolveExportedFeatureRouterName(exportedNames, feature.exported)
              return actualExport ? [{ ...feature, exported: actualExport }] : []
            })
            resourceRouters.set(plan.molecule, { ...resource, features: presentFeatures })
            continue
          }
        } else {
          // A feature router's code is written only with its feature (`feature-routers.ts`); a
          // later inject that brings one adds its block to the project's own file.
          const features = [
            ...new Set(pkg.routes.flatMap((route) => (route.optional ? [route.optional] : []))),
          ]
          let finalHandlerContent: string
          if (!targetExists) {
            const rawHandler = routerWithFeatures(source, features, optionalFeatures)
            const wired = wireResourceOptionsIntoHandler(rawHandler, resource.file)
            finalHandlerContent = wired.content
            if (wired.slot) configurableResourceSlots.push(wired.slot)
            files.push({
              action: 'create',
              createOnly: true,
              targetPath,
              description: `Create editable ${pkg.name} Express router`,
              content: finalHandlerContent,
            })
          } else {
            const existing = await readFile(targetPath, 'utf8')
            const routerDeclarations = readInstalledRouterDeclarations(projectPath, pkg)
            const added = routerWithAddedFeatures(existing, source, features, optionalFeatures, {
              ...(routerDeclarations ? { routerDeclarations } : {}),
            })
            finalHandlerContent = added ?? existing
            const existingFactory = detectConfigurableRouterFactory(
              finalHandlerContent,
              resource.file,
            )
            if (existingFactory?.alreadySpreadsResourceOptions) {
              configurableResourceSlots.push(existingFactory.slot)
            }
            if (added)
              files.push({
                action: 'modify',
                targetPath,
                description: `Add the feature routes of ${pkg.name} the stack now has`,
                content: added,
              })
          }
          // Only import/mount feature routers that actually exist in the resulting handler file
          // (including non-colliding fallback names emitted when the canonical export collided
          // with a type-only import or local binding).
          const exportedNames = exportedRouterValueNames(finalHandlerContent)
          const presentFeatures = resource.features.flatMap((feature) => {
            const actualExport = resolveExportedFeatureRouterName(exportedNames, feature.exported)
            return actualExport ? [{ ...feature, exported: actualExport }] : []
          })
          resourceRouters.set(plan.molecule, { ...resource, features: presentFeatures })
          continue
        }
      }
    }

    const rawContent = await generateWrapperContent(
      pkg,
      authContract?.resourcePackage === plan.molecule ? authContract : undefined,
    )
    // The module opens with the package's service declarations, so a handler the map does not
    // cover is written from the real signatures instead of a read of the package's .d.ts files.
    const content =
      renderPackageDeclarationsComment(plan.molecule, getRawRegistry().packages[plan.molecule]) +
      (authContract?.resourcePackage === plan.molecule
        ? await formatGeneratedSource(sortImportStatements(rawContent, wrapperPath), wrapperPath)
        : rawContent)

    files.push({
      action: 'create',
      targetPath: wrapperPath,
      content,
      description: `Create ${resourceName} resource wrapper with factory`,
    })
  }

  const rawRouterContent = generateRouterContent(
    resourcePlans,
    optionalFeatures,
    fw,
    authContract,
    resourceRouters,
  )
  const routerContent = authContract
    ? await formatGeneratedSource(sortImportStatements(rawRouterContent, routerPath), routerPath)
    : rawRouterContent
  const injectedRouterContent = routerContentForInjection(
    existingRouter,
    routerContent,
    authContract?.resourcePackage,
  )
  if (injectedRouterContent !== undefined) {
    files.push({
      ...injectedRouterContent,
      targetPath: routerPath,
      description: 'Generate complete router with all routes',
    })
  }

  // Runtime scaffolds own the host entry point; injection only regenerates wiring.
  if (!runtime) {
    files.push({
      action: 'create',
      targetPath: join(projectPath, 'src', 'server.ts'),
      content: generateServerContent(allMolecules, registryPackages, fw),
      description: 'Generate server entry point',
    })
  }

  // Synthesize or AST-update api/src/resource-options.ts for configurable resource handlers.
  if (!runtime && fw === 'express' && configurableResourceSlots.length > 0) {
    const resourceOptionsPath = join(projectPath, 'src', 'resource-options.ts')
    const existingResourceOptions = await readFile(resourceOptionsPath, 'utf8').catch(() => null)
    const nextResourceOptions = synthesizeResourceOptionsContent(
      existingResourceOptions,
      configurableResourceSlots,
    )
    if (nextResourceOptions !== null) {
      files.push({
        action: existingResourceOptions === null ? 'create' : 'modify',
        targetPath: resourceOptionsPath,
        content: nextResourceOptions,
        description:
          existingResourceOptions === null
            ? 'Generate typed resource-options extension point'
            : 'Add newly installed resource option slots to resource-options.ts',
      })
    }
  }

  // Synthesize shared FE/BE API contracts from actual public resource metadata/exports
  // so app/ can import exact backend resource DTOs at compile time without drift.
  const contractsPath = join(projectPath, 'src', 'types', 'contracts.ts')
  const rawRegistry = getRawRegistry().packages
  const existingContracts = await readFile(contractsPath, 'utf8').catch(() => '')
  if (!existingContracts) {
    files.push({
      action: 'create',
      targetPath: contractsPath,
      content: renderBaseResourceContracts(allMolecules, rawRegistry),
      description: 'Generate shared API contracts',
    })
  } else {
    const updatedContracts = updateResourceContractsContent(
      existingContracts,
      allMolecules,
      rawRegistry,
    )
    if (updatedContracts !== null) {
      files.push({
        action: 'modify',
        targetPath: contractsPath,
        content: updatedContracts,
        description: 'Update shared API resource contract re-exports',
      })
    }
  }

  // Emit the CI workflow when the github-actions package is selected — until
  // now the package was installed but never invoked, so scaffolds shipped no
  // real CI (only the security workflow). Steps mirror the scripts the
  // scaffold ships (lint/typecheck/build/test + db:setup when a database bond
  // is present) so a green local run means a green CI. Full-stack scaffolds
  // run this per-workspace (api/), but the workflow lives at the repo root.
  if (allMolecules.includes('@molecule/api-ci-github-actions')) {
    const hasDatabase = (registryPackages ?? []).some(
      (p) => p.molecule?.category === 'database' && allMolecules.includes(p.name),
    )
    const { generateWorkflow, workflows, workflowPath } =
      await import('@molecule/api-ci-github-actions')
    const repoRoot = projectPath.endsWith(`${sep}api`) ? dirname(projectPath) : projectPath
    files.push({
      action: 'create',
      targetPath: join(repoRoot, workflowPath('ci')),
      content: generateWorkflow(workflows.projectCi({ database: hasDatabase })),
      description: 'Generate GitHub Actions CI workflow (lint, typecheck, build, test, migrations)',
    })
  }

  // Generate service bond setup files for resource packages that expose services
  const serviceBondFiles = await generateServiceBondFiles(allMolecules, projectPath, resourcePlans)
  files.push(...serviceBondFiles)

  // Generate bonds/index.ts
  const bondSetups = plans.filter((p) => p.bondSetup).map((p) => p.bondSetup!)
  const serviceBondNames = serviceBondFiles
    .map((f: FileOperation) => {
      // Extract bond name from path: src/bonds/service-device.ts -> service-device
      const match = f.targetPath.match(/bonds\/(.+)\.ts$/)
      return match ? match[1] : ''
    })
    .filter(Boolean)
  // Collect all secret keys from registry metadata of selected packages
  const secretKeys = (registryPackages ?? [])
    .filter((pkg) => allMolecules.includes(pkg.name))
    .flatMap((pkg) => {
      const secrets = (pkg.molecule?.secrets ?? []) as Array<{ name: string }>
      return secrets.map((s) => s.name)
    })
    .filter((key, i, arr) => arr.indexOf(key) === i) // deduplicate
  // A project created before activity capture was a package has the module an older mlcl
  // generated, `src/bonds/_activity-capture.ts`, awaited last in setupBonds(). The regenerated
  // index keeps awaiting it (an inject used to drop the call, and the Activity panel went empty)
  // until the project installs the package whose `setupLast` has the same name; then the index
  // awaits the package and the old module goes.
  const legacyCapture = join(projectPath, 'src', 'bonds', '_activity-capture.ts')
  const legacyExport = 'setupActivityCapture'
  const captureReplaced = (registryPackages ?? []).some(
    (pkg) => allMolecules.includes(pkg.name) && pkg.molecule?.setupLast === legacyExport,
  )
  const localLastSetups =
    existsSync(legacyCapture) && !captureReplaced
      ? [{ exportName: legacyExport, from: './_activity-capture.js' }]
      : []
  files.push({
    action: 'create',
    targetPath: join(projectPath, 'src', 'bonds', 'index.ts'),
    content: generateBondsIndexContent(
      bondSetups,
      serviceBondNames,
      secretKeys,
      allMolecules,
      registryPackages,
      localLastSetups,
    ),
    description: 'Generate bonds index with setupBonds function',
  })
  if (existsSync(legacyCapture) && captureReplaced) {
    files.push({
      action: 'delete',
      targetPath: legacyCapture,
      description: 'Remove the generated activity-capture module the package replaces',
    })
  }
  const apiLocaleBonds = installedLocaleBonds(allMolecules, 'api')
  if (apiLocaleBonds.length > 0) {
    files.push({
      action: 'create',
      targetPath: join(projectPath, 'src', 'bonds', `${API_LOCALES_BOND}.ts`),
      content: generateApiLocalesBond(apiLocaleBonds),
      description: 'Generate the locale bond registration',
    })
  }

  // Entitlements safety net: when `@molecule/api-entitlements` is selected, the
  // generated bonds/index.ts imports `setupEntitlements` from '../tiers.js'. Flagship
  // templates ship a real `src/tiers.ts` (copied BEFORE injection), but a CUSTOM build
  // (no template) has none — leaving a DANGLING import that crashes the API at boot
  // (ERR_MODULE_NOT_FOUND), which tsc does not catch. Write a no-op placeholder so the
  // import resolves and the server boots — only when one isn't already on disk, so a
  // template's real tier ladder is never clobbered.
  if (
    allMolecules.includes('@molecule/api-entitlements') &&
    !existsSync(join(projectPath, 'src', 'tiers.ts'))
  ) {
    files.push({
      action: 'create',
      targetPath: join(projectPath, 'src', 'tiers.ts'),
      content: `/**
 * Entitlements / tier configuration.
 *
 * No tier ladder is configured for this app yet. setupEntitlements() is a no-op so
 * the "import { setupEntitlements } from '../tiers.js'" in bonds/index.ts resolves and
 * the API boots. Define per-plan limits here (see @molecule/api-entitlements) to gate
 * features by subscription tier.
 */
export function setupEntitlements(): void {
  // No tier checks configured.
}
`,
      description:
        'Generate placeholder tiers.ts so the entitlements import resolves (custom builds)',
    })
  }

  // Generate scripts/migrate.ts when database packages are present (server.ts imports it)
  const hasDatabase = (registryPackages ?? []).some(
    (p) => p.molecule?.category === 'database' && allMolecules.includes(p.name),
  )
  if (hasDatabase) {
    // The runner matching the project's databases — `mlcl swap` rewrites it
    // through the same helper when the database changes. Rendered from the
    // project's own manifest (union the injected list): every inject flow
    // finds a manifest that already declares the injected packages AND the
    // project's earlier ones, so injecting one database into a project that
    // declares another keeps the dual runner instead of silently re-rendering
    // for the injected database alone.
    const migrateContent = await readMigrateRunner(allMolecules, projectPath)
    files.push({
      action: 'create',
      targetPath: join(projectPath, 'src', 'scripts', 'migrate.ts'),
      content: migrateContent,
      description: 'Generate database migration script',
    })
  }

  // Sort imports in all generated source files for consistent lint-clean output
  for (const file of files) {
    if (file.content && /\.(ts|tsx|mjs)$/.test(file.targetPath)) {
      file.content = sortImportStatements(file.content, file.targetPath)
    }
  }

  return files
}

/**
 * Synthesize holistic project files for App (frontend) projects.
 *
 * Generates the provider setup and its smoke tests. The app build owns service workers.
 */
export function synthesizeAppProjectFiles(
  plans: InjectionPlan[],
  allMolecules: string[],
  projectPath: string,
  registryPackages?: InferredPackage[],
  sharedCodeDir?: string,
): FileOperation[] {
  const files: FileOperation[] = []
  // Bonds directory: src/bonds/ by default, src/<sharedCodeDir>/bonds/ for frameworks like SvelteKit
  const bondsDir = sharedCodeDir
    ? join(projectPath, 'src', sharedCodeDir, 'bonds')
    : join(projectPath, 'src', 'bonds')
  // The SAME root the shared config/locales live in (`copyTemplateFiles` writes
  // config.ts, branding.ts, locales/ … under `src/<sharedCodeDir>`). Everything
  // synthesized here that reaches for `../config.js` / `../locales/en/ui.js` /
  // `../bonds/index.js` must sit one level under it, or the relative import
  // names a module the same run never wrote: the app bonds smoke test was
  // hardcoded to `src/__tests__` (its imports point at `src/bonds`,
  // `src/config.ts`, `src/locales`), so a SvelteKit scaffold — the one
  // framework with a sharedCodeDir — shipped a test whose every import was
  // dangling, and the config rewrite below silently read ENOENT and never
  // populated the named-provider lists (oauth/payments) at all.
  const sharedSrcDir = sharedCodeDir ? join('src', sharedCodeDir) : 'src'
  const projectLocales = projectAppLocales(projectPath)

  // Generate bonds/index.ts with setupProviders()
  const bondSetups = plans.filter((p) => p.bondSetup).map((p) => p.bondSetup!)
  const bondNames = bondSetups.map((b) => extractBondName(b.providerPackage))

  // Which bond FILE each package emitted, and which packages a bond's setup must
  // follow — the inputs of the setup-call order below. A bond that reads another
  // bond's setup (app-auth mirrors the auth client's token into the HTTP client)
  // names it in registry `defaultBondSetup.setupAfter`, so the order comes from the
  // registry rather than from registry ITERATION order (which put auth before http
  // and made the auth setup keep a client the scaffold replaced — xr-molecule-flash-m156).
  const bondFileByPackage = new Map<string, string>()
  const setupAfterByPackage = new Map<string, string[]>()
  for (const setup of bondSetups) {
    bondFileByPackage.set(setup.providerPackage, extractBondName(setup.providerPackage))
  }

  // Detect bond categories and appBondSetup metadata for re-exports
  const bondCategories = new Map<string, string>()
  const bondAppSetup = new Map<string, { exportName: string; reExport?: boolean }>()
  for (const setup of bondSetups) {
    const pkg = plans.find((p) => p.bondSetup === setup)?.moleculePackage
    const meta = pkg?.molecule as Record<string, unknown> | undefined
    const cat = meta?.category as string | undefined
    if (cat) {
      bondCategories.set(cat, extractBondName(setup.providerPackage))
      const appSetup = meta?.appBondSetup as { exportName: string; reExport?: boolean } | undefined
      if (appSetup) bondAppSetup.set(cat, appSetup)
    }
  }

  // Generate default bond setups for core packages that declare defaultBond in the registry
  const registry = getRawRegistry()
  if (registryPackages) {
    // A PROVIDER bond for a category is already wired at this point; a default one is added
    // later in this loop (registry order). Snapshot the provider set so a bond that bridges
    // to another default bond (the HTTP client → the auth client) can tell whether that file
    // is going to exist, whichever entry the loop reaches first.
    const providerBondCategories = new Set(bondCategories.keys())
    for (const pkg of registryPackages) {
      if (!allMolecules.includes(pkg.name)) continue
      const meta = pkg.molecule as Record<string, unknown> | undefined
      const defaultBond = meta?.defaultBond as string | undefined
      if (!defaultBond) continue
      const cat = meta?.category as string | undefined
      if (!cat || bondCategories.has(cat)) continue

      const pascal = bondNameToPascal(defaultBond)
      // The setup file's metadata is read FIRST, and a `defaultBond` with no
      // `defaultBondSetup` registers nothing: the loops below emit
      // `import { setup<Pascal> } from './<defaultBond>.js'` (and, when the core
      // declares `appBondSetup`, an `export { … } from './<defaultBond>.js'`) for
      // every registered name — so registering the name before knowing a file
      // would be written shipped a bonds/index.ts importing a module nothing
      // generated (TS2307, then ERR_MODULE_NOT_FOUND at boot). The two fields are
      // independent optionals; a registry entry carrying only one is a data
      // error, and the honest answer is to wire neither.
      const setupMeta = (meta?.defaultBondSetup ??
        registry.packages[pkg.name]?.defaultBondSetup) as
        | {
            factory: string
            setter: string
            configImport?: string
            configImports?: string[]
            extraImports?: Array<{ names: string[]; from: string }>
            configExtend?: string[]
            header?: string[]
            /** Packages whose setup must run before this bond's setup (see `bondFileByPackage`). */
            setupAfter?: string[]
            authBridge?: { package: string; bond: string; client: string; schemeConfig: string }
            cacheBridge?: { package: string; accessor: string }
          }
        | undefined
      if (!setupMeta) continue

      // The bridged bond's file is only on disk when its package is in this scaffold and no
      // provider bond replaced its default — otherwise the import would name a module the
      // same run never wrote. Drop the bridge instead of generating a broken file.
      const bridged = setupMeta.authBridge
        ? registryPackages.find((p) => p.name === setupMeta.authBridge!.package)
        : undefined
      const bridgedMeta = bridged?.molecule as Record<string, unknown> | undefined
      const authBridge =
        setupMeta.authBridge &&
        bridged &&
        allMolecules.includes(bridged.name) &&
        bridgedMeta?.defaultBond === setupMeta.authBridge.bond &&
        !providerBondCategories.has(String(bridgedMeta?.category ?? ''))
          ? setupMeta.authBridge
          : undefined
      // The read cache is bridged only when its package ships in this scaffold, for the same reason.
      const cacheBridge =
        setupMeta.cacheBridge && allMolecules.includes(setupMeta.cacheBridge.package)
          ? setupMeta.cacheBridge
          : undefined

      bondNames.push(defaultBond)
      bondCategories.set(cat, defaultBond)
      bondFileByPackage.set(pkg.name, defaultBond)
      if (setupMeta.setupAfter?.length) setupAfterByPackage.set(pkg.name, setupMeta.setupAfter)

      // Capture appBondSetup from core package for re-exports (only if no provider override)
      const coreAppSetup = meta?.appBondSetup as
        { exportName: string; reExport?: boolean } | undefined
      if (coreAppSetup && !bondAppSetup.has(cat)) bondAppSetup.set(cat, coreAppSetup)

      files.push({
        action: 'create',
        targetPath: join(bondsDir, `${defaultBond}.ts`),
        content: generateDefaultBondSetup(
          pkg.name,
          { ...setupMeta, authBridge, cacheBridge },
          pascal,
          cat!,
          coreAppSetup,
          allMolecules,
          loadAppFrameworks()[getProjectAppFramework(projectPath) ?? '']?.bundler,
          projectLocales?.[0],
          projectPath,
        ),
        description: `Generate default ${cat} bond setup`,
      })
    }
  }

  const imports: string[] = []
  const setupCalls: string[] = []

  for (const bondName of orderBondSetups(bondNames, bondFileByPackage, setupAfterByPackage)) {
    const pascal = bondNameToPascal(bondName)
    imports.push(`import { setup${pascal} } from './${bondName}.js'`)
    setupCalls.push(`  setup${pascal}()`)
  }

  // Re-export provider instances that framework templates need from MoleculeProvider.
  // This lets templates import from './bonds/index.js' instead of hardcoding provider packages.
  // Driven by appBondSetup.reExport + appBondSetup.exportName from the registry.
  const reExports: string[] = []
  const hasAnalyticsBond = bondCategories.has('analytics')
  // Names imported as local bindings for auto-tracking (instead of direct re-exports)
  const autoTrackSources: string[] = []

  for (const [cat, bondFile] of bondCategories) {
    const appSetup = bondAppSetup.get(cat)
    if (appSetup?.reExport && appSetup?.exportName) {
      // When analytics is present, convert auth re-export to import + export so we can
      // pass the instance to setupAutoTracking() inside setupProviders().
      if (hasAnalyticsBond && cat === 'auth') {
        imports.push(`import { ${appSetup.exportName} } from './${bondFile}.js'`)
        reExports.push(`export { ${appSetup.exportName} }`)
        autoTrackSources.push(appSetup.exportName)
      } else {
        reExports.push(`export { ${appSetup.exportName} } from './${bondFile}.js'`)
      }
    }
  }

  // Wire routing and HTTP client into auto-tracking via their core package getters.
  // These don't use appBondSetup because they're accessed through getRouter()/getClient()
  // rather than being pre-exported instances from bond setup files.
  if (hasAnalyticsBond) {
    if (allMolecules.includes('@molecule/app-routing')) {
      imports.push(`import { getRouter } from '@molecule/app-routing'`)
      autoTrackSources.push('router: getRouter()')
    }
    if (allMolecules.includes('@molecule/app-http')) {
      imports.push(`import { getClient as getHttpClient } from '@molecule/app-http'`)
      autoTrackSources.push('httpClient: getHttpClient()')
    }
  }

  // Wire setupAutoTracking() when an analytics provider and trackable sources are present.
  // This auto-tracks auth events, route changes, and HTTP errors via @molecule/app-analytics.
  if (hasAnalyticsBond && autoTrackSources.length > 0) {
    imports.push(`import { setupAutoTracking } from '@molecule/app-analytics'`)
    setupCalls.push(`  setupAutoTracking({ ${autoTrackSources.join(', ')} })`)
  }

  const reExportBlock = reExports.length > 0 ? `\n${reExports.join('\n')}\n` : ''

  const bondsContent = `/**
 * Use the installed packages' public interfaces and this provider wiring first.
 * Build the feature and verify the app's end-to-end behavior; do not audit
 * package internals or duplicate their implementation tests before using them.
 * Investigate a package when an observed failure contradicts its contract or
 * the feature needs a capability the public interface does not provide.
 * Configure or compose existing bonds; use a typed adapter/provider for custom
 * behavior, and retain a minimal reproducer when a shared package needs a fix.
 */
${imports.join('\n')}
${reExportBlock}
/**
 * Initialize all providers.
 * Call this during application startup, before mounting the app.
 */
export function setupProviders(): void {
${setupCalls.join('\n') || '  // No providers configured'}
}
`

  files.push({
    action: 'create',
    targetPath: join(bondsDir, 'index.ts'),
    content: existsSync(join(bondsDir, 'index.ts'))
      ? extendAppBonds(readFileSync(join(bondsDir, 'index.ts'), 'utf8'), bondsContent)
      : bondsContent,
    description: 'Generate bonds index with setupProviders function',
  })

  // Update config.ts with named bond provider lists (e.g. oauthProviders, paymentsProviders)
  // Named bond providers live on the API side (e.g. @molecule/api-oauth-github) but the
  // app config needs to know about them. Check both app molecules AND sibling API project.
  if (registryPackages) {
    const namedProviders = new Map<string, string[]>()

    // Collect all molecule names to check: app molecules + sibling API molecules
    const allMoleculesToCheck = new Set(allMolecules)
    try {
      const parentDir = dirname(projectPath)
      const siblingApiPkg = join(parentDir, 'api', 'package.json')
      const apiPkgJson = JSON.parse(readFileSync(siblingApiPkg, 'utf-8'))
      const apiDeps = { ...apiPkgJson.dependencies, ...apiPkgJson.devDependencies }
      for (const dep of Object.keys(apiDeps)) {
        if (dep.startsWith('@molecule/')) allMoleculesToCheck.add(dep)
      }
    } catch (_error) {
      // Sibling api/package.json absent or unreadable — safe to check app molecules only
    }

    for (const pkg of registryPackages) {
      if (!allMoleculesToCheck.has(pkg.name)) continue
      const meta = pkg.molecule as Record<string, unknown> | undefined
      const bondWiring = meta?.bondWiring as { type?: string; bondCategory?: string } | undefined
      if (bondWiring?.type !== 'named' || !bondWiring.bondCategory) continue
      const shortName = pkg.name.split('-').pop()!
      if (!namedProviders.has(bondWiring.bondCategory))
        namedProviders.set(bondWiring.bondCategory, [])
      namedProviders.get(bondWiring.bondCategory)!.push(shortName)
    }

    if (namedProviders.size > 0) {
      // Same root the file actually lives in — see sharedSrcDir.
      const configPath = join(projectPath, sharedSrcDir, 'config.ts')
      try {
        let configContent = readFileSync(configPath, 'utf-8')
        for (const [category, providers] of namedProviders) {
          const key = `${category}Providers`
          const providerList = providers.map((p) => `'${p}'`).join(', ')
          const regex = new RegExp(`(${key}:\\s*)\\[[^\\]]*\\]`)
          configContent = configContent.replace(regex, `$1[${providerList}]`)
        }
        files.push({
          action: 'create',
          targetPath: configPath,
          content: configContent,
          description: 'Update config.ts with named bond providers (OAuth, payments, etc.)',
        })
      } catch (_error) {
        // config.ts absent or unreadable — safe to skip provider name update
      }
    }
  }

  // Sort imports in all generated source files for consistent lint-clean output
  for (const file of files) {
    if (file.content && /\.(ts|tsx|mjs)$/.test(file.targetPath)) {
      file.content = sortImportStatements(file.content, file.targetPath)
    }
  }

  return files
}

/**
 * Orders the `setupProviders()` calls so a bond whose setup reads another bond runs after it.
 *
 * A core package's registry `defaultBondSetup.setupAfter` names the PACKAGES whose setup must
 * have run first; each is resolved to the bond file that package emitted in this scaffold (a
 * provider bond replaces its core's default bond, and is found the same way). Registry order
 * alone is not enough: it puts `@molecule/app-auth` before `@molecule/app-http`, so the auth
 * bond's setup ran while no HTTP client was bonded, kept the no-baseURL fallback, and every
 * request after a reload went out without `Authorization` (xr-molecule-flash-m156, 401
 * `{"errors":{"token":["is missing"]}}`).
 *
 * Stable for bonds that declare nothing, so an unrelated scaffold's order does not move. A
 * dependency on a package that emitted no bond here is satisfied by construction (not in this
 * scaffold), and a cycle is broken by emitting the first remaining bond rather than failing a
 * scaffold over its own metadata.
 *
 * @param bondNames - The bond file names, in the order the scaffold discovered them.
 * @param bondFileByPackage - The bond file each package emitted.
 * @param setupAfterByPackage - The packages a bond's setup must follow (`defaultBondSetup.setupAfter`).
 * @returns The same names, ordered so every declared dependency precedes its dependant.
 */
function orderBondSetups(
  bondNames: readonly string[],
  bondFileByPackage: ReadonlyMap<string, string>,
  setupAfterByPackage: ReadonlyMap<string, readonly string[]>,
): string[] {
  const packageByBondFile = new Map<string, string>()
  for (const [pkg, bondFile] of bondFileByPackage) packageByBondFile.set(bondFile, pkg)

  const remaining = [...bondNames]
  const emitted = new Set<string>()
  const ordered: string[] = []
  while (remaining.length > 0) {
    const ready = remaining.findIndex((bondName) => {
      const packages = setupAfterByPackage.get(packageByBondFile.get(bondName) ?? '') ?? []
      return packages.every((dependency) => {
        const dependencyFile = bondFileByPackage.get(dependency)
        // Not emitted by this scaffold, or this bond itself: nothing to wait for.
        return (
          dependencyFile === undefined || dependencyFile === bondName || emitted.has(dependencyFile)
        )
      })
    })
    // `ready === -1` means a dependency cycle: emit in the original order and move on.
    const [next] = remaining.splice(ready === -1 ? 0 : ready, 1)
    if (!next) break
    emitted.add(next)
    ordered.push(next)
  }
  return ordered
}

/**
 * Sort two named import specifiers the way the scaffold's
 * `simple-import-sort`/`sortImportStatements` does: by lowercased name, so
 * `createBrowserStorageAdapter` precedes `createJWTAuthClient` precedes
 * `setClient`.
 */
function bySpecifierName(a: string, b: string): number {
  return a.toLowerCase().localeCompare(b.toLowerCase())
}

/**
 * A workspace's companion locale bonds: every installed package the registry types as
 * `locales` for that stack, except the ones `setupPackage` peers on, which it merges itself
 * (`@molecule/app-locales-common`). Each comes with the local name it is imported under
 * (`authLocales`).
 *
 * @param bindings - Every package the workspace installs.
 * @param stack - `app` or `api`.
 * @param setupPackage - The package that loads the bonds, if it merges some itself.
 * @returns The bonds, sorted by package name.
 */
export function installedLocaleBonds(
  bindings: readonly string[],
  stack: 'api' | 'app',
  setupPackage?: string,
): { pkg: string; local: string }[] {
  const registry = getRawRegistry().packages
  const mergedBySetup = new Set(setupPackage ? (registry[setupPackage]?.moleculePeers ?? []) : [])
  const localePrefix = `@molecule/${stack}-locales-`
  return [...new Set(bindings)]
    .filter((name) => {
      if (mergedBySetup.has(name)) return false
      const meta = registry[name]
      if (meta) return meta.type === 'locales' && meta.stack === stack
      // Newly published companion locale packages installed before `mlcl` itself is upgraded
      // are absent from the static registry; recognize them by the canonical `@molecule/<stack>-locales-*` name.
      return name.startsWith(localePrefix)
    })
    .sort()
    .map((pkg) => {
      const stem = pkg.replace(/^@molecule\/(api|app)-locales-/, '')
      const camel = stem.replace(/-([a-z0-9])/g, (_match, ch: string) => ch.toUpperCase())
      return { pkg, local: `${camel}Locales` }
    })
}

/** Refresh the compiler's view after the injector wires the app's installed locale bonds. */
export async function refreshAppTranslationCatalogs(
  projectPath: string,
  locales = projectAppLocales(projectPath),
): Promise<void> {
  if (!locales) return
  const manifest = readRendererManifest(projectPath)
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies }
  const bonds = installedLocaleBonds(Object.keys(dependencies), 'app')
  const resolvePackage = async (name: string): Promise<string | null> =>
    (await resolveMoleculePackage(name, projectPath)).path
  const keys = await appBondLocaleKeys(
    locales,
    bonds.map(({ pkg }) => pkg),
    resolvePackage,
  )
  await writeAppLocaleTypes(appLocaleDirectory(projectPath), locales, keys)
  // The bonds the i18n bond loads: those its setup package does not already merge itself.
  const setup = packagesByRole('app', 'feature', 'i18n-default').find(
    (name) => name in dependencies,
  )
  await writeAppPackageLocales(
    appLocaleDirectory(projectPath),
    locales,
    installedLocaleBonds(
      Object.keys(dependencies),
      'app',
      setup && !offeredSetupEntry(setup, projectPath) ? setup : undefined,
    ),
    resolvePackage,
  )
}

/**
 * The header of the i18n bond of an app with managed locales (package.json `molecule.locales`).
 *
 * @param setupPackage - The package exporting `setupI18nDefault`.
 * @returns The doc comment.
 */
function managedBondHeader(setupPackage: string): string {
  return `/**
 * Default i18n bond setup
 *
 * Uses setupI18nDefault from ${setupPackage}. The primary dictionary loads at startup.
 * Every other language this app offers loads when the app switches to it, from the app's
 * locales/<code>/ui.ts and from the companion locale bonds in locales/packages.ts.
 * \`${CLI_COMMAND} locale add <code>\` adds a language, and \`${CLI_COMMAND} add <package> --inject\`
 * a locale bond, to both. Swap to a different i18n provider by replacing this bond.
 */`
}

/**
 * The default i18n bond of an app that installs the i18n default-setup package: that
 * package's `setupI18nDefault` call with the app's own `ui.ts` files and a loader for every
 * installed companion locale bond. Without the loaders, each bond's strings stay English in
 * every other locale: the bond is installed and nothing reads it.
 *
 * The loaders are imported from each bond's `/loader.js` entry, which fetches one language
 * at a time; importing the bond itself would put every language in the entry chunk. An app
 * with managed locales (`project`) instead takes `loadPackageLocales` from its generated
 * locales/packages.ts, which imports only the languages it offers. Written the way the app's
 * prettier config prints it, so the scaffold's own format check passes.
 *
 * @param capabilityHeader - The capability doc comment the registry gives this bond, if any;
 *   otherwise the file says what it loads and what rewrites it.
 * @param setupPackage - The package exporting `setupI18nDefault`.
 * @param exportName - The exported provider instance's name (`i18nProvider`).
 * @param pascal - The bond's PascalCase name (`I18nDefault`), for its setup function.
 * @param bindings - Every package the app installs.
 * @param bundler - The app's bundler (`appFrameworks[framework].bundler`). Vite lists the
 *   languages with `import.meta.glob`; Metro has no such call and bundles only an `import()` of
 *   a literal path, so a Metro app gets one import per language the scaffold writes.
 * @param project - A managed locale selection and optional alternate provider factory.
 * @returns The bond file's source.
 */
export function generateI18nDefaultSetupBond(
  capabilityHeader: string | undefined,
  setupPackage: string,
  exportName: string,
  pascal: string,
  bindings: readonly string[],
  bundler: 'vite' | 'metro' | 'next' | 'astro' | 'sveltekit' | 'nuxt' = 'vite',
  project?: { primary: string; factory?: { package: string; name: string }; offered?: string },
): string {
  const bonds = installedLocaleBonds(bindings, 'app', setupPackage)
  const bondHeader =
    capabilityHeader ??
    `/**
 * Default i18n bond setup
 *
 * Uses setupI18nDefault from ${setupPackage}. The primary dictionary loads at startup.
 * Every other language loads when the app switches to it, from the app's
 * locales/<code>/ui.ts and from each companion locale bond the app installs, listed below.
 * \`${CLI_COMMAND} add <package> --inject\` (or \`${CLI_COMMAND} inject\`) rewrites this file with the new list.
 * Swap to a different i18n provider by replacing this bond.
 */`
  const setupEntry = project && project.primary !== 'en' ? `${setupPackage}/setup.js` : setupPackage
  const imports = [
    `import { setupI18nDefault as setupI18nProvider } from '${setupEntry}'`,
    ...bonds.map(
      ({ pkg, local }) => `import { loadLocaleModule as ${local} } from '${pkg}/loader.js'`,
    ),
  ]
  const inline = `  packageLocaleLoaders: [${bonds.map(({ local }) => local).join(', ')}],`
  const loaders =
    bonds.length === 0
      ? ''
      : inline.length <= PRETTIER_PRINT_WIDTH
        ? `\n${inline}`
        : `\n  packageLocaleLoaders: [\n${bonds.map(({ local }) => `    ${local},`).join('\n')}\n  ],`
  if (project) {
    const primary =
      project.primary === 'en' ? '  enUi: primaryUi,' : '  primaryLocale,\n  primaryUi,'
    const names =
      project.primary === 'en'
        ? 'lazyLoadUi, primaryUi, supportedLocales'
        : 'lazyLoadUi, primaryLocale, primaryUi, supportedLocales'
    const factory = project.factory
    // The app offers the languages in its package.json `molecule.locales`, so the bonds' strings
    // come from locales/packages.ts, one module per offered language (writeAppPackageLocales).
    // Each bond's loader.js lists all 79 languages, and a bundler builds a chunk for each.
    // An installed setup package with an entry that loads no locale bond leaves the common bond's
    // strings to locales/packages.ts as well (offeredSetupEntry).
    const managedBonds = project.offered ? installedLocaleBonds(bindings, 'app') : bonds
    const managedImports = [
      project.offered
        ? `import { setupI18nDefault as setupI18nProvider } from '${project.offered}'`
        : imports[0]!,
      ...(factory ? [`import { ${factory.name} } from '${factory.package}'`] : []),
      ...(managedBonds.length > 0
        ? [`import { loadPackageLocales } from '../locales/packages.js'`]
        : []),
      `import { ${names} } from '../locales/project.js'`,
    ]
    const managedLoaders =
      managedBonds.length > 0 ? '\n  packageLocaleLoaders: [loadPackageLocales],' : ''
    return `${capabilityHeader ?? managedBondHeader(setupPackage)}

${managedImports.join('\n')}

export const ${exportName} = setupI18nProvider({
${primary}
  lazyLoadUi,
  supportedLocales,${managedLoaders}${
    factory
      ? `\n  createProvider: (code, locales) =>
    ${factory.name}({ defaultLocale: code, fallbackLocale: code, detection: false, locales }),`
      : ''
  }
})

export function setup${pascal}(): void {
  // The provider above is already bonded.
}
`
  }
  // A key prettier leaves bare (`it`) or quotes (`'zh-TW'`), as the app's format check expects.
  const metroImports = SUPPORTED_LOCALES.map(({ code }) => {
    const key = /^[a-z]+$/.test(code) ? code : `'${code}'`
    return `  ${key}: () => import('../locales/${code}/ui.js'),`
  }).join('\n')
  const languages =
    bundler === 'metro' || bundler === 'next'
      ? `// One import per language the scaffold wrote: ${bundler === 'next' ? 'Next.js' : 'Metro'} bundles literal import() paths
// instead of Vite's import.meta.glob. Each file runs only when the app switches to that language.
const localeFiles: Record<string, () => Promise<{ ui: Record<string, string> }>> = {
${metroImports}
}

const lazyLoadUi = async (code: string): Promise<Record<string, string>> => {
  const load = localeFiles[code]
  return load ? (await load()).ui : {}
}

export const ${exportName} = setupI18nProvider({
  enUi: en,
  lazyLoadUi,
  supportedLocales: Object.keys(localeFiles),${loaders}
})`
      : `// A language is offered when its locales/<code>/ui.ts exists. Each file is a separate chunk,
// fetched only when the app switches to that language; nothing is fetched to build the list.
const localeFiles = import.meta.glob<{ ui: Record<string, string> }>('../locales/*/ui.ts')

/** \`../locales/it/ui.ts\` → \`it\`. */
const localeCode = (file: string): string => file.replace('../locales/', '').replace('/ui.ts', '')

const lazyLoadUi = async (code: string): Promise<Record<string, string>> => {
  const load = localeFiles[\`../locales/\${code}/ui.ts\`]
  return load ? (await load()).ui : {}
}

export const ${exportName} = setupI18nProvider({
  enUi: en,
  lazyLoadUi,
  supportedLocales: Object.keys(localeFiles).map(localeCode),${loaders}
})`
  return `${bondHeader}

${imports.join('\n')}

import { ui as en } from '../locales/en/ui.js'

${languages}

/**
 * Called from bonds/index.ts. \`setupI18nProvider\` above already bonded the provider, loads each
 * companion locale bond's language when the app switches to it, and persists the choice.
 */
export function setup${pascal}(): void {
  // Nothing left to wire: see the provider above.
}
`
}

/**
 * Generate a default bond setup file from registry `defaultBondSetup` metadata.
 *
 * Emitted when a core package declares `defaultBond` and `defaultBondSetup` in
 * the registry and no explicit provider bond exists for that category.
 *
 * Handles the generic pattern (factory + setter + optional config) and
 * category-specific templates (i18n with locale support).
 */
function generateDefaultBondSetup(
  packageName: string,
  setup: {
    factory: string
    setter: string
    configImport?: string
    configImports?: string[]
    extraImports?: Array<{ names: string[]; from: string }>
    configExtend?: string[]
    header?: string[]
    /**
     * The auth bond this setup has to carry a token from. Absent when the app has no auth
     * bond in the same run (the caller drops it), so the generated file never imports a
     * module the scaffold did not write.
     */
    authBridge?: { package: string; bond: string; client: string; schemeConfig: string }
    /**
     * The read cache a successful write must mark stale. Absent when the app has no such
     * package in the same run (the caller drops it), so the file never imports a missing module.
     */
    cacheBridge?: { package: string; accessor: string }
  },
  pascal: string,
  category: string,
  appBondSetup?: { exportName?: string; reExport?: boolean; generatorType?: string } | null,
  bindings: readonly string[] = [],
  bundler: 'vite' | 'metro' | 'next' | 'astro' | 'sveltekit' | 'nuxt' = 'vite',
  primaryLocale?: string,
  projectPath?: string,
): string {
  const imports: string[] = []
  // An extraImport FROM the bond's own package is not a second module: it names
  // exports of the same import, so it merges into the one statement instead of
  // emitting `import { createBrowserStorageAdapter } from '@molecule/app-auth'`
  // beneath `import { createJWTAuthClient, setClient } from '@molecule/app-auth'`
  // (two imports of one module — what the scaffold's own lint rejects, and what
  // `sortImportStatements` would not join back together).
  const ownNames = [
    ...new Set([
      ...(setup.authBridge ? ['setAuthGate', 'setAuthTokenSource'] : []),
      ...(setup.extraImports ?? [])
        .filter((imp) => imp.from === packageName)
        .flatMap((imp) => imp.names),
      setup.factory,
      setup.setter,
    ]),
  ].sort(bySpecifierName)
  imports.push(importStatement(ownNames, packageName))
  // `configImport` is spread into the factory call; `configImports` are names a
  // `configExtend` entry reads without being spread (`baseURL: API_BASE_URL`). Both
  // come from the app's own `../config.js`, so they share one import statement.
  const configNames = [
    ...new Set([
      ...(setup.authBridge ? [setup.authBridge.schemeConfig] : []),
      ...(setup.configImports ?? []),
      ...(setup.configImport ? [setup.configImport] : []),
    ]),
  ].sort(bySpecifierName)
  if (configNames.length > 0) {
    imports.push(importStatement(configNames, '../config.js'))
  }
  for (const imp of setup.extraImports ?? []) {
    if (imp.from === packageName) continue
    imports.push(importStatement(imp.names, imp.from))
  }
  if (setup.cacheBridge) {
    imports.push(importStatement([setup.cacheBridge.accessor], setup.cacheBridge.package))
  }
  if (setup.authBridge) {
    imports.push(importStatement([setup.authBridge.client], `./${setup.authBridge.bond}.js`))
  }

  const packages = getRawRegistry().packages
  const capability = capabilityEntryFromRegistry(
    packageName,
    packages[packageName],
    [''],
    bindings,
    packages,
  )
  const fallbackHeaderLines = [
    ` * Uses ${setup.factory} from ${packageName}.`,
    ...(configNames.length > 0
      ? [` * Local config: ${configNames.join(', ')} (../config.js).`]
      : []),
    ` * Installed contract: read_package_doc({ name: '${packageName}' }).`,
  ]
  const bondHeader = capability
    ? renderCapabilityBondHeader(capability, `Default ${category} bond setup`).trimEnd()
    : `/**\n * Default ${category} bond setup\n *\n${fallbackHeaderLines.join('\n')}\n */`

  // i18n generatorType needs locale-specific template
  if (appBondSetup?.generatorType === 'i18n') {
    const exportName = appBondSetup.exportName ?? `${category}Provider`
    // The default-setup package the app installs. Both @molecule/app-i18n-default and the name it
    // replaced, @molecule/app-i18n-default-react, have this role; the bond imports the one the app has.
    const defaultSetupPackage = packagesByRole('app', 'feature', 'i18n-default').find((name) =>
      bindings.includes(name),
    )
    if (defaultSetupPackage) {
      return generateI18nDefaultSetupBond(
        capability ? bondHeader : undefined,
        defaultSetupPackage,
        exportName,
        pascal,
        bindings,
        bundler,
        primaryLocale
          ? {
              primary: primaryLocale,
              offered: projectPath
                ? offeredSetupEntry(defaultSetupPackage, projectPath)
                : undefined,
            }
          : undefined,
      )
    }
    const storagePkg = requirePackageByRole('app', 'core', 'storage')
    // Only import storage statically if it's in extraImports; use dynamic import for persistence
    const i18nImports = imports.filter((imp) => !imp.includes(storagePkg))
    if (primaryLocale) {
      return `${bondHeader}

${i18nImports.join('\n')}

import { lazyLoadUi, localeDefinitions, primaryLocale, primaryUi } from '../locales/project.js'

export const ${exportName} = ${setup.factory}(
  primaryLocale,
  localeDefinitions.map((locale) => ({
    ...locale,
    ...(locale.code === primaryLocale
      ? { translations: primaryUi }
      : { loader: () => lazyLoadUi(locale.code) }),
  })),
  primaryLocale,
)

export function setup${pascal}(): void {
  ${setup.setter}(${exportName})

${localePersistenceSetup(exportName, storagePkg)}
}
`
    }
    i18nImports.push(`import { ui as en } from '../locales/en/ui.js'`)
    return `${bondHeader}

${i18nImports.join('\n')}

// One import per locale: every bundler (Vite, Metro, webpack) splits a static import() path.
const lazyLocale = (load: () => Promise<{ ui: Record<string, string> }>) => () =>
  load().then((m) => m.ui)

export const ${exportName} = ${setup.factory}('en', [
${generateLocaleArrayCode()},
])

export function setup${pascal}(): void {
  ${setup.setter}(${exportName})

${localePersistenceSetup(exportName, storagePkg)}
}
`
  }

  // Generic pattern: create instance from factory, call setter
  const instanceName = appBondSetup?.exportName ?? `${category}Client`
  let declaration: string
  if (setup.configExtend?.length) {
    // The config the factory is called with, one entry per line when the single-line
    // form would not fit the fleet's 100-column prettier config — a generated file the
    // scaffold's own `prettier --check` refuses is a lint failure in a file nobody
    // wrote (the auth bond's `storage: createBrowserStorageAdapter()` entry was
    // exactly that, 2026-10-17).
    const entries = [
      ...(setup.configImport ? [`...${setup.configImport}`] : []),
      ...setup.configExtend,
      ...(setup.authBridge ? [`authScheme: ${setup.authBridge.schemeConfig}.authScheme`] : []),
    ]
    const inline = `export const ${instanceName} = ${setup.factory}({ ${entries.join(', ')} })`
    declaration =
      inline.length <= 100
        ? inline
        : `export const ${instanceName} = ${setup.factory}({\n  ${entries.join(',\n  ')},\n})`
  } else {
    declaration = `export const ${instanceName} = ${setup.factory}(${setup.configImport ?? ''})`
  }
  const bridge = setup.authBridge
    ? `

// Attach active session token and re-validate on 401.
setAuthTokenSource(() => ${setup.authBridge.client}.getAccessToken())
${instanceName}.onAuthError(() => {
  void ${setup.authBridge.client}.validateSession?.()
})`
    : ''
  const gate = setup.authBridge
    ? `\n  setAuthGate(() => ${setup.authBridge.client}.whenRestored?.() ?? Promise.resolve())`
    : ''
  const authCacheClear =
    setup.authBridge && setup.cacheBridge
      ? `

// Clear query cache on auth boundary transitions so account data never leaks across sessions.
${setup.authBridge.client}.addEventListener((event) => {
  if (event.type === 'login' || event.type === 'logout' || event.type === 'register') {
    ${setup.cacheBridge.accessor}().clear()
  }
})`
      : ''
  const cache = setup.cacheBridge
    ? `

// Invalidate cached reads after accepted writes; clear cache on auth boundary endpoints.
${instanceName}.addResponseInterceptor((response) => {
  if (!/^(?:GET|HEAD|OPTIONS)$/i.test(response.config.method)) {
    const url = String(response.config.url ?? '')
    if (/\\/users(?:\\/(?:log-?in|log-?out|oauth)|$)/i.test(url)) {
      ${setup.cacheBridge.accessor}().clear()
    } else {
      ${setup.cacheBridge.accessor}().invalidate([])
    }
  }
  return response
})${authCacheClear}`
    : ''
  return `${bondHeader}

${imports.join('\n')}

${declaration}${bridge}${cache}

export function setup${pascal}(): void {
  ${setup.setter}(${instanceName})${gate}
}
`
}

/**
 * Generate resource wrapper — dispatches between AI and heuristic.
 */
async function generateWrapperContent(
  pkg: InferredPackage,
  authContract?: AuthContract,
): Promise<string> {
  if (authContract || pkg.molecule?.requestHandlerMapFactory)
    return generateWrapperContentHeuristic(pkg, authContract)
  if (isAIAvailable()) {
    try {
      return await generateWrapperContentAI(pkg)
    } catch (error) {
      console.warn(
        `[injector] AI wrapper generation failed for '${pkg.name}', using heuristic: ${String(error)}`,
      )
    }
  }
  return generateWrapperContentHeuristic(pkg)
}

/**
 * AI-driven resource wrapper generation.
 * Reads README.md to determine exports (authorization, services, handler map, etc.)
 */
async function generateWrapperContentAI(pkg: InferredPackage): Promise<string> {
  await loadMoleculeMdBatch([pkg])
  const context = buildPackageContext([pkg])
  const resourcePkg = requirePackageByRole('api', 'infrastructure', 'resource')
  return generateCode(
    buildWrapperPrompt(),
    context,
    `Generate resource wrapper for ${pkg.name}.
Package exports: [${pkg.exports.join(', ')}]
If it exports createRequestHandlerMap, call it with createRequestHandler from ${resourcePkg}.
Re-export any extra exports described in README.md (like authorization).`,
  )
}

/**
 * The accessor exports the GENERATED `router.ts` imports from a resource
 * wrapper besides the handler map.
 *
 * `generateRouterContent` emits the app-wide gate
 * (`router.use(xAuthorization.verifyMiddleware())`) for every resource whose
 * package `exports` include `authorization`, and imports it as
 * `{ authorization as xAuthorization }` from that resource's wrapper. The
 * wrapper is what has to export it, so this list is its contract — not a
 * per-package special case: the router keys the import on the package's own
 * scanned `exports`, while `molecule.reExports` is hand-maintained registry
 * metadata, so a wrapper that re-exported only `reExports` produced a router
 * importing a name that does not exist (TS2305) in every scaffolded project
 * using such a resource. Registry `reExports` stays the place for ADDITIONAL
 * accessors (e.g. Device's `deviceService`).
 */
const ROUTER_ACCESSOR_EXPORTS: readonly string[] = ['authorization']

/** The accessor exports of `exports` the generated router will import from the wrapper. */
function routerAccessorExports(exports: readonly string[]): string[] {
  return exports.filter((e) => ROUTER_ACCESSOR_EXPORTS.includes(e))
}

/** Resolve an explicitly declared options factory before any fixed-map fallback. */
function requestHandlerMapFactory(
  pkg: InferredPackage,
  exports?: readonly string[],
): string | undefined {
  const factory = pkg.molecule?.requestHandlerMapFactory
  if (factory === undefined) return undefined
  if (
    typeof factory !== 'string' ||
    !/^[A-Za-z_$][\w$]*$/.test(factory) ||
    (exports !== undefined && !exports.includes(factory))
  )
    throw new Error(
      `${pkg.name}: requestHandlerMapFactory must name an exported function; got ${JSON.stringify(factory)}`,
    )
  return factory
}

interface ResourceRouter {
  file: string
  binding: string
  features: { exported: string; binding: string }[]
}

/** Use the existing mount on reinjection, or pick a free path beside the app's handlers. */
function semverRangeFloorLessThan(declared: string, target: string): boolean {
  const cleaned = declared.trim().replace(/^[~^=v]+/, '')
  const match = /^(\d+\.\d+\.\d+)/.exec(cleaned)
  if (!match) return false
  const ta = parseSemverTuple(match[1]!)
  const tb = parseSemverTuple(target)
  if (!ta || !tb) return false
  return compareSemverTuple(ta, tb) < 0
}

/**
 * Verify that every package subpath imported by `source` (for example
 * `@molecule/api-resource-article/express`) is actually exported by the version of `pkg`
 * installed or pinned in `projectPath`, so older pinned apps never receive an unavailable
 * `/express` subpath import.
 */
function isExpressRouterCompatibleWithProject(
  projectPath: string,
  pkg: InferredPackage,
  source: string,
): boolean {
  const subpaths = extractPackageSubpathImports(pkg.name, source)
  if (subpaths.length === 0) return true

  const pkgSegments = pkg.name.split('/')
  const projectPkgPath =
    pkg.path && (isInside(projectPath, pkg.path) || isInside(dirname(projectPath), pkg.path))
      ? [pkg.path]
      : []
  const candidateDirs = [
    join(projectPath, 'node_modules', ...pkgSegments),
    join(dirname(projectPath), 'node_modules', ...pkgSegments),
    ...projectPkgPath,
  ]
  for (const dir of candidateDirs) {
    const pkgJsonPath = join(dir, 'package.json')
    if (!existsSync(pkgJsonPath)) continue
    try {
      const installed = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as {
        exports?: unknown
      }
      // Under NodeNext ESM, extensionless subpath imports (`@molecule/pkg/express`) require an
      // explicit matching entry in `package.json`'s `"exports"` map (root `express.js`,
      // `express/index.js`, or `dist/express.js` alone are not resolvable without `"exports"`).
      return (
        installed.exports !== undefined &&
        subpaths.every((sub) => packageExportsSubpath(installed.exports, sub))
      )
    } catch (_error) {
      // Try next candidate directory.
    }
  }

  // No installed node_modules package found on disk: check if the project's package.json pins an
  // older version of `pkg.name` than the current registry version carrying this subpath router.
  const registryVersion = getMoleculeVersion(pkg.name)
  for (const manifestDir of [projectPath, dirname(projectPath)]) {
    const manifestPath = join(manifestDir, 'package.json')
    if (!existsSync(manifestPath)) continue
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
      }
      const declared = manifest.dependencies?.[pkg.name] ?? manifest.devDependencies?.[pkg.name]
      if (declared && semverRangeFloorLessThan(declared, registryVersion)) {
        return false
      }
    } catch (_error) {
      // Ignore invalid or unreadable package.json.
    }
  }
  return true
}

/**
 * Read installed `dist/router.d.ts` (when present in project `node_modules`) so generic
 * cross-format router feature reinjection can inspect documented option JSDoc metadata.
 */
function readInstalledRouterDeclarations(
  projectPath: string,
  pkg: InferredPackage,
): string | undefined {
  const pkgSegments = pkg.name.split('/')
  const candidateDirs = [
    join(projectPath, 'node_modules', ...pkgSegments),
    join(dirname(projectPath), 'node_modules', ...pkgSegments),
    ...(pkg.path ? [pkg.path] : []),
  ]
  for (const dir of candidateDirs) {
    const routerDts = join(dir, 'dist', 'router.d.ts')
    if (!existsSync(routerDts)) continue
    try {
      const content = readFileSync(routerDts, 'utf8')
      if (content.trim()) return content
    } catch (_error) {
      // Try next candidate directory.
    }
  }
  return undefined
}

function resourceRouterFile(
  projectPath: string,
  pkg: InferredPackage,
  content: string,
  existingRouter: string,
  selected: ReadonlyMap<string, ResourceRouter>,
  enabled: ReadonlySet<string>,
): ResourceRouter | undefined {
  const category = pkg.molecule?.category
  if (!category || !/^[a-z][a-z0-9-]*$/.test(category) || category === 'index') return undefined
  const name = extractResourceName(pkg.name)
  if (!/^\w+$/.test(name)) return undefined
  const binding = `resource${name}Router`
  const features = [...new Set(pkg.routes.map((route) => route.optional))]
    .filter((feature): feature is string => feature !== undefined && enabled.has(feature))
    .map((feature) => ({
      exported: `${camelizeShortName(feature)}Router`,
      binding: `resource${name}${bondNameToPascal(feature)}Router`,
    }))

  const source = join(projectPath, 'src')
  const handlers = join(source, 'handlers')
  for (const dir of [source, handlers]) {
    const entry = lstatSync(dir, { throwIfNoEntry: false })
    if (entry && !entry.isDirectory()) return undefined
  }
  const used = new Set([...selected.values()].map((resource) => resource.file))
  const mounted = [...editableRouterImports(existingRouter)].find(
    (match) => match[1] === binding,
  )?.[3]
  if (mounted && !used.has(mounted)) return { file: mounted, binding, features }
  for (const file of [category, `${category}-resource`]) {
    if (used.has(file)) continue
    const target = join(handlers, `${file}.ts`)
    const entry = lstatSync(target, { throwIfNoEntry: false })
    // A flagship can carry the package's complete router at its usual path.
    if (!entry || (entry.isFile() && readFileSync(target, 'utf8') === content)) {
      return { file, binding, features }
    }
  }
}

/**
 * Heuristic resource wrapper generation (fallback).
 *
 * Prefer a declared options factory, then the `createRequestHandlerMap`
 * wrapper convention, then a static `requestHandlerMap` object.
 * Extra exports a resource makes available to the app (e.g. `authorization`) are
 * re-exported when the registry entry names them in `molecule.reExports` — the
 * mapping is registry metadata, never a per-package special case here — plus
 * the accessors the generated router imports (see
 * {@link ROUTER_ACCESSOR_EXPORTS}), which the wrapper must export for that
 * import to resolve.
 */
function generateWrapperContentHeuristic(
  pkg: InferredPackage,
  authContract?: AuthContract,
): string {
  const exports = pkg.exports
  const accessors = routerAccessorExports(exports)
  const optionsFactory = requestHandlerMapFactory(pkg, exports)

  if (optionsFactory) {
    const reExports = new Set([...(pkg.molecule?.reExports ?? []), ...accessors])
    const extraReExports = exports
      .filter((name) => reExports.has(name))
      .map((name) => `export { ${name} } from '${pkg.name}'`)
      .join('\n')
    return `import { ${optionsFactory} } from '${pkg.name}'

${extraReExports ? extraReExports + '\n\n' : ''}// Configure this map's wire format here; the package keeps validation and authorization.
// mapRequest returns overrides such as { body: req.body?.entry } or { query }.
// mapResponse can project a whole page. It also receives errors and empty deletes.
export const requestHandlerMap = ${optionsFactory}({
  // mapRequest: (req) => ({ body: req.body?.entry }),
  // mapResponse: (response) => response,
})
`
  }

  if (exports.includes('createRequestHandlerMap')) {
    const resourcePkg = requirePackageByRole('api', 'infrastructure', 'resource')
    // Re-export special exports declared in registry metadata, plus the
    // accessors the generated router imports from this wrapper.
    const reExportList = (pkg.molecule?.reExports as string[] | undefined) ?? []
    const extraExports = exports.filter((e) => reExportList.includes(e) || accessors.includes(e))
    const extraImports = extraExports.length > 0 ? `, ${extraExports.join(', ')}` : ''
    const extraReExports =
      extraExports.length > 0 ? extraExports.map((e) => `export { ${e} }`).join('\n') + '\n\n' : ''
    if (authContract) {
      const adapted = renderApiAuthContractWrapper(
        authContract,
        pkg.name,
        resourcePkg,
        extraExports,
      )
      if (adapted) return adapted
    }

    return `import { createRequestHandler } from '${resourcePkg}'
import { createRequestHandlerMap${extraImports} } from '${pkg.name}'

${extraReExports}export const requestHandlerMap = createRequestHandlerMap(createRequestHandler)
`
  }

  if (exports.includes('requestHandlerMap')) {
    // The accessor re-exports the generated router's
    // `import { authorization as … }` resolves against.
    const accessorReExports =
      accessors.length > 0
        ? accessors.map((e) => `export { ${e} } from '${pkg.name}'`).join('\n') + '\n'
        : ''
    return `export { requestHandlerMap } from '${pkg.name}'
${accessorReExports}`
  }

  // Fallback: re-export individual handler functions (not types)
  const handlerExports = exports.filter(
    (e) => /^[a-z]/.test(e) && e !== 'default' && !e.endsWith('Schema'),
  )

  if (handlerExports.length === 0) {
    // `export *` carries every accessor too.
    return `export * from '${pkg.name}'
`
  }

  // An accessor that is ALSO a handler export is already a local binding from
  // the import below — re-export the binding rather than the module, so the
  // file names it once.
  const importedNames = new Set(handlerExports)
  const accessorReExports =
    accessors
      .map((e) => (importedNames.has(e) ? `export { ${e} }` : `export { ${e} } from '${pkg.name}'`))
      .join('\n') + (accessors.length > 0 ? '\n' : '')

  return `import { ${handlerExports.join(', ')} } from '${pkg.name}'

${accessorReExports}export const requestHandlerMap = { ${handlerExports.join(', ')} } as const
`
}

/**
 * The first line of every `api/src/App/router.ts` `mlcl` generates.
 *
 * It is a marker, not prose decoration: the file is the scaffold's route table, and a model
 * that opened it saw a plain source file, rewrote it four times, and silently unmounted the
 * package routes the app still used (X1 xr-molecule-flash-m133 +07:02 → +09:20). The line
 * names the file as generated and says what replacing it costs, in the place the model is
 * already looking. molecule-dev holds a write that drops a mount and matches this literal
 * (`GENERATED_ROUTER_MARKER` in `api/src/ai/entry-file-advisory.ts`) — keep the two byte-equal.
 */
export const GENERATED_ROUTER_MARKER =
  "// Generated by mlcl create from the packages you selected: the mounts below are the scaffold's route set. Keep them (the app's own router is mounted FIRST, so your routes win at the same paths) or serve every path they cover yourself."

/**
 * The comment block a generated router opens with: what it mounts (each package's routes, at
 * the `/api` prefix `server.ts` gives this router) and the extension point to use instead of
 * replacing the file.
 *
 * @param resourcePlans - The resource plans the router is generated from.
 * @param optionalFeatures - The optional features this project selected.
 * @returns The header comment, one line per mount.
 */
/**
 * Whether a resource package's route should be mounted given the project's enabled optional
 * features. A route with its own `optional` feature requires that feature; otherwise, a package
 * gated by `selectedBy` in `features.json` (e.g. a peer resource like `follow` or `reaction`
 * pulled in by `article`) mounts its default routes only when explicitly selected.
 */
function isResourceRouteActive(
  packageName: string,
  route: { optional?: string },
  optionalFeatures: ReadonlySet<string>,
): boolean {
  if (route.optional) return optionalFeatures.has(route.optional)
  const required = requiredFeatureForPackage(packageName)
  return !required || optionalFeatures.has(required)
}

function generatedRouterHeader(
  resourcePlans: InjectionPlan[],
  optionalFeatures: ReadonlySet<string>,
  authContract?: AuthContract,
  resourceRouters = new Map<string, ResourceRouter>(),
): string {
  const mounted = resourcePlans.flatMap((plan) => {
    const pkg = plan.moleculePackage
    if (!pkg) return []
    const routes = pkg.routes.filter((route) =>
      isResourceRouteActive(plan.molecule, route, optionalFeatures),
    )
    return routes.length > 0
      ? [{ package: plan.molecule, name: extractResourceName(plan.molecule), routes }]
      : []
  })
  const lines = [GENERATED_ROUTER_MARKER, '//']
  if (mounted.length > 0) {
    lines.push('// Mounted here — server.ts mounts this router at /api:')
    for (const mount of mounted) {
      const resource = resourceRouters.get(mount.package)
      if (resource) {
        lines.push(`//   ${mount.package}: edit api/src/handlers/${resource.file}.ts`)
      } else {
        lines.push(`//   ${mount.package} (${mount.name}): ${scaffoldRouteList(mount.routes)}`)
      }
    }
  } else {
    lines.push('// It mounts no package routes for the selected features.')
  }
  lines.push('//')
  lines.push(
    '// To ADD a route, put it in api/src/handlers/index.ts — the app router the scaffold mounts ' +
      'here. To change a resource route, edit its handler file above and call the package services.',
  )
  // Sign-up and sign-in at the app's own paths or envelopes are the routes a project most often
  // writes beside these mounts, and the ones it hand-signed a token for (12 of 14 clean X1
  // P314/P315 runs). Named here, in the file every run reads, when the user package this
  // project installs exports the functions.
  const accounts = resourcePlans.find(
    (plan) =>
      plan.molecule === '@molecule/api-resource-user' &&
      ['createAccount', 'signIn'].every((name) => plan.moleculePackage?.exports?.includes(name)),
  )
  if (accounts) {
    const editable = resourceRouters.get(accounts.molecule)
    lines.push('//')
    lines.push(
      (editable
        ? `// Edit sign-up and sign-in paths or JSON in api/src/handlers/${editable.file}.ts. New account routes can `
        : '// For sign-up or sign-in with your own paths or JSON, write routes in api/src/handlers/ and ') +
        'call createAccount({ username, email, password }, { req, res }) ' +
        'and signIn({ email, password }, { req, res }) from @molecule/api-resource-user. Each ' +
        'resolves to { ok, user, token } — token is the session these mounts accept — so no ' +
        'route calls sign(), hash() or compare() for an account.',
    )
    if (authContract?.resourcePackage !== accounts.molecule) {
      lines.push(
        '// For an API whose contract requires an Authorization header, use this mount:',
        '// router.use(userAuthorization.verifyMiddleware({ allowCookieSession: false }))',
        '// This stops sign-in from setting session cookies and stops protected routes accepting them.',
        '// For a custom header scheme, set scheme here and authScheme on the app HTTP client.',
      )
    }
  }
  return lines.join('\n')
}

/**
 * The print width every scaffolded project's `.prettierrc` sets — the line budget the
 * generated-source emitters below must respect, so what they emit is exactly what the
 * project's own `prettier --write` keeps.
 */
const PRETTIER_PRINT_WIDTH = 100

/**
 * An import statement as the project's own prettier keeps it: one line when it fits
 * the print width, otherwise one specifier per line with a trailing comma (the
 * expanded form is stable — prettier preserves a newline directly after `{`).
 */
function importStatement(names: string[], from: string): string {
  const oneLine = `import { ${names.join(', ')} } from '${from}'`
  if (oneLine.length <= PRETTIER_PRINT_WIDTH) return oneLine
  return [`import {`, ...names.map((n) => `  ${n},`), `} from '${from}'`].join('\n')
}

/**
 * Split a parameter-list string (`(a: A, b: B)`, as the registry states a framework's
 * error-handler signature) into its top-level parameters. Commas nested in brackets,
 * braces, parens or generics do not split.
 */
function splitTopLevelParams(signature: string): string[] {
  const inner = signature.trim().replace(/^\(/, '').replace(/\)$/, '')
  const params: string[] = []
  let depth = 0
  let current = ''
  for (const ch of inner) {
    if ('([{<'.includes(ch)) depth++
    else if (')]}>'.includes(ch)) depth--
    if (ch === ',' && depth === 0) {
      params.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) params.push(current.trim())
  return params
}

/**
 * Generate router.ts content.
 *
 * Uses the heuristic which derives routes from registry metadata —
 * deterministic and correct. AI generation is skipped because it
 * hallucinates wrong authorization imports and route patterns.
 */
/**
 * Normalize a route path mounted onto Express's `/api` router (`app.use('/api', router)`) so
 * contracts providing `/api/accounts` mount at `/accounts` (live URL `/api/accounts`, never
 * `/api/api/accounts`), while preserving unrelated paths like `/api-keys` or `/accounts`.
 */
function stripLeadingApiMountPrefix(rawPath: string): string {
  return normalizeApiMountedRoutePath(rawPath.startsWith('/') ? rawPath : `/${rawPath}`)
}

function generateRouterContent(
  resourcePlans: InjectionPlan[],
  optionalFeatures: ReadonlySet<string>,
  apiFramework: string,
  authContract?: AuthContract,
  resourceRouters = new Map<string, ResourceRouter>(),
): string {
  const normalizedRoutes = new WeakSet<object>()
  if (authContract?.resourcePackage) {
    const replacements = new Map(authContract.routes.map((route) => [route.handler, route]))
    resourcePlans = resourcePlans.map((plan) => {
      if (plan.molecule !== authContract.resourcePackage || !plan.moleculePackage) return plan
      return {
        ...plan,
        moleculePackage: {
          ...plan.moleculePackage,
          routes: plan.moleculePackage.routes.map((route) => {
            const replacement = replacements.get(route.handler)
            if (!replacement) return route
            const mountedPath = stripLeadingApiMountPrefix(replacement.path)
            const nextRoute = {
              ...route,
              method: replacement.method,
              path: mountedPath,
              middlewares: mountedPath.includes(':id')
                ? route.middlewares
                : route.middlewares.map((middleware) =>
                    middleware === 'authSelf' ? 'auth' : middleware,
                  ),
            }
            normalizedRoutes.add(nextRoute)
            return nextRoute
          }),
        },
      }
    })
  }
  const fw = getApiFrameworkConfig(apiFramework)
  const lines: string[] = []

  // Find resources that export authorization
  const authorizationResources = resourcePlans.filter((p) => {
    if (!p.moleculePackage) return false
    return p.moleculePackage.exports.includes('authorization')
  })

  // Determine which resources have active routes (to avoid unused imports)
  const resourcesWithRoutes = new Set<string>()
  for (const plan of resourcePlans) {
    if (!plan.moleculePackage) continue
    const activeRoutes = plan.moleculePackage.routes.filter((r) =>
      isResourceRouteActive(plan.molecule, r, optionalFeatures),
    )
    if (activeRoutes.length > 0) {
      resourcesWithRoutes.add(plan.molecule)
    }
  }

  // A resource exporting `authorization` supplies the app's GLOBAL auth gate
  // (`router.use(xAuthorization.verifyMiddleware())` below), which runs for every
  // route in the app — so it must be imported even when none of its OWN routes
  // are active. Gating that import on `resourcesWithRoutes` (while the `router.use`
  // loop iterates every authorization resource) is what emitted a `router.use`
  // for an identifier nothing had imported: a scaffolded project that cannot
  // compile (TS2304). Dropping the middleware instead would silently un-gate every
  // OTHER resource's routes, so the import is what has to follow the use.
  const authorizationImports = new Set(authorizationResources.map((plan) => plan.molecule))
  const resourceImports = new Set([...resourcesWithRoutes, ...authorizationImports])

  // The header comes FIRST so both `sortImportStatements` and a reader keep it above the
  // imports: it is the file's own statement of what it is and what it mounts.
  lines.push(generatedRouterHeader(resourcePlans, optionalFeatures, authContract, resourceRouters))
  lines.push(fw.routerImport)

  // Import from resource wrappers: the handler map where the resource has active
  // routes, the authorization accessor where its global gate is emitted below.
  for (const plan of resourcePlans) {
    if (!plan.moleculePackage) continue
    if (!resourceImports.has(plan.molecule)) continue
    const name = extractResourceName(plan.molecule)
    const camelName = name.charAt(0).toLowerCase() + name.slice(1)
    const resource = resourceRouters.get(plan.molecule)
    if (authorizationImports.has(plan.molecule)) {
      const from = resource ? plan.molecule : `./Resource/${name}/index.js`
      lines.push(`import { authorization as ${camelName}Authorization } from '${from}'`)
    }
    if (resource) {
      const { binding, features, file } = resource
      const from = `from '../handlers/${file}.js'`
      const names = features.map((feature) => `${feature.exported} as ${feature.binding}`)
      const named = names.length ? `, { ${names.join(', ')} }` : ''
      const singleLine = `import ${binding}${named} ${from}`
      if (singleLine.length <= PRETTIER_PRINT_WIDTH || !names.length) lines.push(singleLine)
      else lines.push(`import ${binding}, {`, ...names.map((name) => `  ${name},`), `} ${from}`)
    } else if (resourcesWithRoutes.has(plan.molecule)) {
      lines.push(`import { requestHandlerMap as ${name} } from './Resource/${name}/index.js'`)
    }
  }

  lines.push('')
  lines.push(`export const router = ${fw.routerCreate}`)
  lines.push('')

  // Global authorization middleware from resources that provide it
  for (const plan of authorizationResources) {
    const name = extractResourceName(plan.molecule)
    const camelName = name.charAt(0).toLowerCase() + name.slice(1)
    const scheme = authContract?.resourcePackage === plan.molecule ? authContract.scheme : undefined
    lines.push(
      `router.use(${camelName}Authorization.verifyMiddleware(${scheme ? `{ scheme: ${JSON.stringify(scheme)} }` : ''}))`,
    )
  }
  if (authorizationResources.length > 0) {
    lines.push('')
  }

  // Wire routes for each resource
  for (const plan of resourcePlans) {
    if (!plan.moleculePackage) continue
    const resource = resourceRouters.get(plan.molecule)
    if (resource) {
      lines.push(
        ...resource.features.map((feature) => `router.use(${feature.binding})`),
        `router.use(${resource.binding})`,
        '',
      )
      continue
    }
    const importName = extractResourceName(plan.molecule)

    for (const route of plan.moleculePackage.routes) {
      if (!isResourceRouteActive(plan.molecule, route, optionalFeatures)) continue

      // Emit the call exactly as the scaffold's own prettier formats it: one line
      // when it fits the print width, otherwise every argument on its own line
      // with a trailing comma. A route mount prettier would rewrite is dirt on
      // the project's first format run.
      // Normalize route paths AT MOST ONCE so repeated prefixes like `/api/api/sessions` strip
      // only the single `/api` mount prefix identically to `auth-contract.ts`.
      const mountedRoutePath = normalizedRoutes.has(route)
        ? route.path
        : stripLeadingApiMountPrefix(route.path)
      const args = [
        `\`${mountedRoutePath}\``,
        ...route.middlewares.map((mw) => `${importName}.${mw}`),
        `${importName}.${route.handler}`,
      ]
      const oneLine = `router.${route.method}(${args.join(', ')})`
      if (oneLine.length <= PRETTIER_PRINT_WIDTH) {
        lines.push(oneLine)
      } else {
        lines.push(`router.${route.method}(`)
        for (const arg of args) lines.push(`  ${arg},`)
        lines.push(`)`)
      }
      lines.push('')
    }
  }

  return lines.join('\n')
}

/**
 * Generate server.ts content.
 *
 * Uses the heuristic which detects middleware from registry metadata —
 * deterministic and correct. AI generation is skipped because it
 * hallucinates wrong imports (e.g. @molecule/pem) and export patterns.
 */
function generateServerContent(
  allMolecules: string[],
  registryPackages?: InferredPackage[],
  apiFramework: string = DEFAULT_API_FRAMEWORK,
): string {
  return generateServerContentHeuristic(allMolecules, registryPackages, apiFramework)
}

/**
 * Heuristic server.ts generation.
 * Detects middleware from registry metadata instead of hardcoded names.
 */
function generateServerContentHeuristic(
  allMolecules: string[],
  registryPackages?: InferredPackage[],
  apiFramework: string = DEFAULT_API_FRAMEWORK,
): string {
  const fw = getApiFrameworkConfig(apiFramework)

  // Detect config core from registry metadata (so server.ts reads runtime config
  // through the bonded @molecule/api-config provider rather than bypassing it).
  const configPkg = (registryPackages ?? []).find(
    (p) => p.type === 'core' && p.molecule?.category === 'config',
  )
  const configPackageName = configPkg?.name ?? '@molecule/api-config'
  const hasConfig = allMolecules.includes(configPackageName)

  // Detect logger from registry metadata instead of hardcoding the package name
  const loggerPkg = (registryPackages ?? []).find(
    (p) => p.type === 'core' && p.molecule?.category === 'logger',
  )
  const hasLogger = loggerPkg ? allMolecules.includes(loggerPkg.name) : false
  const loggerPackageName = loggerPkg?.name

  // Detect monitoring from registry metadata
  const monitoringPkg = (registryPackages ?? []).find(
    (p) => p.type === 'core' && p.molecule?.category === 'monitoring',
  )
  const hasMonitoring = monitoringPkg ? allMolecules.includes(monitoringPkg.name) : false

  // Detect database packages (determines whether to run migrations on startup)
  const hasDatabase = (registryPackages ?? []).some(
    (p) => p.molecule?.category === 'database' && allMolecules.includes(p.name),
  )

  // Discover installed middleware from registry by type — plus router-factory
  // RESOURCES (e.g. api-resource-invoice) that mount as route sets via their
  // registry middlewareMountPath instead of the requestHandlerMap convention.
  const installedMiddleware = (registryPackages ?? []).filter(
    (p) =>
      (p.type === 'middleware' || (p.type === 'resource' && p.molecule?.middlewareMountPath)) &&
      allMolecules.includes(p.name),
  )
  const middlewareNames = installedMiddleware.map((p) => {
    const declared = p.molecule?.shortName
    const shortName = isSafeShortName(declared) ? declared : extractShortName(p.name)
    const camelName = middlewareIdentifier(shortName)
    // Packages whose "middleware" is really a route set (e.g. billing-routes →
    // /api/billing/*) declare their mount path in the registry. They mount
    // AFTER the /api router so the session annotation + body parsing are in
    // place and the bare /api router can't shadow their paths.
    const mountPath = (p.molecule?.middlewareMountPath as string | undefined) ?? null
    return { shortName, camelName, varName: `${camelName}Middleware`, mountPath }
  })

  const logError = hasLogger ? 'logger.error(error)' : 'console.error(error)'
  const logInfo = hasLogger ? 'logger.info' : 'console.log'

  const lines: string[] = []

  // External/node imports (alphabetical)
  const isExpress = apiFramework === 'express'
  const externalImports = [
    isExpress
      ? `import { createHash, randomUUID } from 'crypto'`
      : `import { randomUUID } from 'crypto'`,
    fw.serverImport,
    isExpress
      ? `import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'fs'`
      : `import { appendFileSync, existsSync, renameSync, writeFileSync } from 'fs'`,
    `import http from 'http'`,
    `import https from 'https'`,
    `import { createRequire } from 'module'`,
    isExpress
      ? `import { dirname, join, resolve } from 'path'`
      : `import { dirname, join } from 'path'`,
    `import process from 'process'`,
    `import { fileURLToPath, pathToFileURL } from 'url'`,
  ].sort()
  lines.push(...externalImports)

  // @molecule/ imports
  const hasLifecycle = allMolecules.includes('@molecule/api-process-lifecycle-express')
  const moleculeImportLines: string[] = []
  if (hasConfig) {
    moleculeImportLines.push(`import { get as getConfig } from '${configPackageName}'`)
  }
  if (hasLifecycle && hasDatabase) {
    moleculeImportLines.push(
      `import { end as closeDatabasePool, hasPool, query } from '@molecule/api-database'`,
    )
  }
  if (hasLogger) {
    moleculeImportLines.push(`import { logger } from '${loggerPackageName}'`)
  }
  if (hasMonitoring) {
    const monitoringSpecifiers = [
      `  getOptionalProvider as getMonitoringProvider,`,
      `  runAll as runMonitoringChecks,`,
    ]
    const monitoringOneLine = `import { getOptionalProvider as getMonitoringProvider, runAll as runMonitoringChecks } from '${monitoringPkg!.name}'`
    if (monitoringOneLine.length <= PRETTIER_PRINT_WIDTH) {
      moleculeImportLines.push(monitoringOneLine)
    } else {
      moleculeImportLines.push(
        [`import {`, ...monitoringSpecifiers, `} from '${monitoringPkg!.name}'`].join('\n'),
      )
    }
  }
  // The lifecycle packages are `alwaysInclude` in the registry, so every
  // generated API has them. `inject` may also run against a project created
  // before they existed, so the wiring is emitted only when the selected
  // package list actually carries the bond.
  if (hasLifecycle) {
    if (hasDatabase) {
      moleculeImportLines.push(
        `import { registerReadinessCheck, registerShutdownHook } from '@molecule/api-process-lifecycle'`,
      )
    }
    moleculeImportLines.push(
      `import { installExpressLifecycle } from '@molecule/api-process-lifecycle-express'`,
    )
  }
  if (moleculeImportLines.length > 0) {
    lines.push('')
    lines.push(...moleculeImportLines)
  }

  // Local imports (alphabetical) — router is NOT imported statically; it must be
  // dynamically imported after setupBonds() so bond-conditional handler maps are built
  // with providers already registered. Middleware files are dynamic for the same
  // reason: their factories read config/env (e.g. billing tiers' Stripe price IDs)
  // at module evaluation, which only exists after setupBonds() has loaded .env.
  const localImports = [
    `import { setupBonds } from './bonds/index.js'`,
    ...(hasDatabase ? [`import { runMigrations } from './scripts/migrate.js'`] : []),
  ].sort()
  lines.push('')
  lines.push(...localImports)

  lines.push('')
  // Observe fatal errors without replacing Node's nonzero exit behavior. An
  // unhandledRejection listener that only logs makes a failed boot exit 0.
  lines.push(
    `// The molecule.dev IDE sets MOL_API_ERROR_LOG to the file it reads fatal API errors from.`,
  )
  lines.push(`const ERROR_LOG = process.env.MOL_API_ERROR_LOG ?? ''`)
  lines.push(`process.on('uncaughtExceptionMonitor', (error) => {`)
  lines.push(
    `  const entry = \`[\${new Date().toISOString()}] Uncaught exception: \${error.stack || error.message}\\n\``,
  )
  lines.push(`  if (ERROR_LOG) {`)
  lines.push(`    try {`)
  lines.push(`      appendFileSync(ERROR_LOG, entry)`)
  lines.push(`    } catch (_error) {`)
  lines.push(`      // An unavailable IDE log must not replace the original fatal error.`)
  lines.push(`    }`)
  lines.push(`  }`)
  lines.push(`  ${logError}`)
  lines.push(`})`)
  lines.push('')

  // `pem` is CommonJS and the API is an ES module, where a bare `require` is undefined: the
  // generated HTTPS branch threw "require is not defined" from mlcl 2.0.0 on. The same loader
  // as `@molecule/api-server-default-express`, which the flagship templates use.
  lines.push(
    `/** The slice of the optional \`pem\` package used for self-signed dev certificates. */`,
  )
  lines.push(`interface PemModule {`)
  lines.push(`  createCertificate(`)
  lines.push(`    options: { days: number; selfSigned: boolean },`)
  lines.push(
    `    callback: (error: Error | null, keys: { serviceKey: string; certificate: string }) => void,`,
  )
  lines.push(`  ): void`)
  lines.push(`}`)
  lines.push('')
  lines.push(`/**`)
  lines.push(` * Load the optional \`pem\` dependency (CommonJS) from this ES module.`)
  lines.push(` *`)
  lines.push(` * @returns The \`pem\` module.`)
  lines.push(` * @throws {Error} With an install hint when \`pem\` is not installed.`)
  lines.push(` */`)
  lines.push(`function loadPem(): PemModule {`)
  lines.push(`  try {`)
  lines.push(`    return createRequire(import.meta.url)('pem') as PemModule`)
  lines.push(`  } catch (error) {`)
  lines.push(`    throw new Error(`)
  lines.push(
    `      'HTTPS mode needs the optional dependency \`pem\` to create a self-signed certificate. Install it with \`npm install pem\`, or unset HTTPS.',`,
  )
  lines.push(`      { cause: error },`)
  lines.push(`    )`)
  lines.push(`  }`)
  lines.push(`}`)
  lines.push('')

  lines.push(`function resolvePort(raw: string | undefined): number {`)
  lines.push(`  if (raw === undefined || raw.trim() === '') return 4000`)
  lines.push(`  const parsed = Number(raw)`)
  lines.push(`  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {`)
  lines.push(`    throw new Error(\`Invalid PORT value: \${raw}\`)`)
  lines.push(`  }`)
  lines.push(`  return parsed`)
  lines.push(`}`)
  lines.push('')
  lines.push(`function normalizeOrigin(raw: string): string {`)
  lines.push(`  try {`)
  lines.push(`    const parsed = new URL(raw)`)
  lines.push(
    `    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.origin`,
  )
  lines.push(`  } catch (_error) {`)
  lines.push(`    // Non-URL custom scheme — keep trimmed string.`)
  lines.push(`  }`)
  lines.push(`  return raw`)
  lines.push(`}`)
  lines.push('')
  const envRead = (key: string): string =>
    hasConfig ? `readConfig('${key}')` : `process.env.${key}`
  lines.push(
    `export const create = async (port?: number): Promise<http.Server | https.Server> => {`,
  )
  lines.push(`  await setupBonds()`)
  if (hasConfig) {
    lines.push(`  const readConfig = (key: string): string | undefined => getConfig<string>(key)`)
  }
  lines.push(`  const listenPort = port ?? resolvePort(${envRead('PORT')})`)
  if (hasDatabase) {
    lines.push(`  await runMigrations()`)
  }
  lines.push(``)
  lines.push(`  // Import router after bonds are set up — handler maps are built at module`)
  lines.push(`  // evaluation time, so bond-conditional handlers need providers registered first.`)
  lines.push(`  const { router } = await import('./App/router.js')`)
  if (middlewareNames.length > 0) {
    lines.push(`  // Middleware likewise evaluates config/env at module scope (e.g. billing`)
    lines.push(`  // tiers' price IDs) — import only after setupBonds() has loaded .env.`)
    for (const mw of middlewareNames) {
      lines.push(`  const { ${mw.varName} } = await import('./middleware/${mw.shortName}.js')`)
    }
  }
  lines.push(``)
  lines.push(`  const app = ${fw.serverCreate}`)
  lines.push(`  const trustProxy = ${envRead('TRUST_PROXY')}?.trim()`)
  lines.push(`  if (trustProxy && trustProxy.toLowerCase() !== 'false' && trustProxy !== '0') {`)
  lines.push(`    app.set(`)
  lines.push(`      'trust proxy',`)
  lines.push(`      trustProxy.toLowerCase() === 'true'`)
  lines.push(`        ? 1`)
  lines.push(`        : /^\\d+$/.test(trustProxy)`)
  lines.push(`          ? Number(trustProxy)`)
  lines.push(`          : trustProxy,`)
  lines.push(`    )`)
  lines.push(`  }`)
  lines.push(`  app.disable('x-powered-by')`)
  lines.push(`  app.use((req, res, next) => {`)
  lines.push(`    res.setHeader('X-Content-Type-Options', 'nosniff')`)
  lines.push(`    res.setHeader('X-Frame-Options', 'DENY')`)
  lines.push(`    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')`)
  lines.push(`    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')`)
  lines.push(
    `    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")`,
  )
  lines.push(
    `    if (${envRead('NODE_ENV')} === 'production' && (req.secure || req.protocol === 'https')) {`,
  )
  lines.push(
    `      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')`,
  )
  lines.push(`    }`)
  lines.push(`    if (req.headers.cookie || req.headers.authorization) {`)
  lines.push(`      res.setHeader('Cache-Control', 'private, no-store')`)
  lines.push(`    }`)
  lines.push(
    `    const isWrite = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS'`,
  )
  lines.push(`    if (isWrite && req.headers.cookie && !req.headers.authorization) {`)
  lines.push(`      const origin = req.headers.origin`)
  lines.push(`      const host = req.headers.host`)
  lines.push(`      const secFetchSite = req.headers['sec-fetch-site']`)
  lines.push(`      const allowed = [`)
  lines.push(`        ${envRead('APP_ORIGIN')},`)
  lines.push(`        ${envRead('SITE_ORIGIN')},`)
  lines.push(`        ${envRead('CORS_ORIGIN')},`)
  lines.push(`        ${envRead('APP_URL')},`)
  lines.push(`      ]`)
  lines.push(`        .filter(Boolean)`)
  lines.push(`        .join(',')`)
  lines.push(`        .split(',')`)
  lines.push(`        .map((entry) => entry.trim())`)
  lines.push(`        .filter(Boolean)`)
  lines.push(`        .map(normalizeOrigin)`)
  lines.push(`      const normalizedOrigin =`)
  lines.push(
    `        typeof origin === 'string' && origin.length > 0 ? normalizeOrigin(origin) : ''`,
  )
  lines.push(
    `      const isAllowedOrigin = normalizedOrigin.length > 0 && allowed.includes(normalizedOrigin)`,
  )
  lines.push(`      let crossOrigin =`)
  lines.push(
    `        (secFetchSite === 'cross-site' || secFetchSite === 'same-site') && !isAllowedOrigin`,
  )
  lines.push(`      if (!crossOrigin && typeof origin === 'string' && origin && host) {`)
  lines.push(`        try {`)
  lines.push(`          const parsedOrigin = new URL(origin)`)
  lines.push(`          const expectedOrigin = \`\${req.protocol}://\${host}\``)
  lines.push(`          // Behind a TLS-terminating reverse proxy (e.g. dev preview proxy with`)
  lines.push(
    `          // changeOrigin: false and TRUST_PROXY unset), Express sees req.protocol === 'http'`,
  )
  lines.push(
    `          // while the browser sends Origin: https://<host> and Sec-Fetch-Site: same-origin.`,
  )
  lines.push(`          const sameOriginBehindTlsProxy =`)
  lines.push(`            secFetchSite === 'same-origin' &&`)
  lines.push(`            parsedOrigin.protocol === 'https:' &&`)
  lines.push(`            req.protocol === 'http' &&`)
  lines.push(`            parsedOrigin.origin === new URL(\`https://\${host}\`).origin`)
  lines.push(`          crossOrigin =`)
  lines.push(
    `            parsedOrigin.origin !== expectedOrigin && !sameOriginBehindTlsProxy && !isAllowedOrigin`,
  )
  lines.push(`        } catch (_error) {`)
  lines.push(`          // Malformed Origin header is treated as cross-origin.`)
  lines.push(`          crossOrigin = true`)
  lines.push(`        }`)
  lines.push(`      } else if (`)
  lines.push(`        !crossOrigin &&`)
  lines.push(`        !secFetchSite &&`)
  lines.push(`        !origin &&`)
  lines.push(`        ${envRead('NODE_ENV')} === 'production'`)
  lines.push(`      ) {`)
  lines.push(
    `        const contentType = String(req.headers['content-type'] ?? '').trim().toLowerCase()`,
  )
  lines.push(`        const isNonSimple =`)
  lines.push(
    `          /^application\\/json(?:\\s*;|$)/.test(contentType) || Boolean(req.headers['x-requested-with'])`,
  )
  lines.push(`        if (!isNonSimple) crossOrigin = true`)
  lines.push(`      }`)
  lines.push(`      if (crossOrigin) {`)
  lines.push(`        res.status(403).json({ error: 'Cross-site request blocked.' })`)
  lines.push(`        return`)
  lines.push(`      }`)
  lines.push(`    }`)
  lines.push(`    next()`)
  lines.push(`  })`)
  lines.push(``)
  lines.push(`  app.use((req, res, next) => {`)
  lines.push(`    const incoming = req.headers['x-request-id']`)
  lines.push(`    const rawRequestId = typeof incoming === 'string' ? incoming.trim() : ''`)
  lines.push(
    `    const requestId = /^[A-Za-z0-9._-]{1,128}$/.test(rawRequestId) ? rawRequestId : randomUUID()`,
  )
  lines.push(`    res.setHeader('X-Request-Id', requestId)`)
  lines.push(`    if (${envRead('NODE_ENV')} === 'test') {`)
  lines.push(`      next()`)
  lines.push(`      return`)
  lines.push(`    }`)
  lines.push(`    const startedAt = Date.now()`)
  lines.push(`    res.on('finish', () => {`)
  lines.push(`      if (req.path === '/health/live') return`)
  lines.push(`      ${logInfo}(`)
  lines.push(`        JSON.stringify({`)
  lines.push(`          event: 'http_request',`)
  lines.push(`          requestId,`)
  lines.push(`          method: req.method,`)
  lines.push(`          path: req.path,`)
  lines.push(`          status: res.statusCode,`)
  lines.push(`          durationMs: Date.now() - startedAt,`)
  lines.push(`        }),`)
  lines.push(`      )`)
  lines.push(`    })`)
  lines.push(`    next()`)
  lines.push(`  })`)
  lines.push(``)
  if (hasLifecycle) {
    lines.push(`  // Mount the process lifecycle before any route: in-flight request tracking,`)
    lines.push(`  // GET /health/live + GET /health/ready, and SIGTERM/SIGINT graceful shutdown`)
    lines.push(`  // (drain bound SHUTDOWN_TIMEOUT_MS, default 25 s; hooks run in order; exit 0).`)
    lines.push(`  const lifecycle = installExpressLifecycle({ app })`)
    if (hasDatabase) {
      lines.push(`  registerReadinessCheck({`)
      lines.push(`    name: 'database',`)
      lines.push(`    check: async () => {`)
      lines.push(`      await query('SELECT 1')`)
      lines.push(`    },`)
      lines.push(`  })`)
      lines.push(`  registerShutdownHook({`)
      lines.push(`    name: 'database-pool',`)
      lines.push(`    run: async () => {`)
      lines.push(`      if (hasPool()) await closeDatabasePool()`)
      lines.push(`    },`)
      lines.push(`  })`)
    }
    lines.push(``)
  }

  // Mount CORS before body-parser so preflight OPTIONS and 400/413 parse errors carry CORS headers.
  const orderedMiddleware = [...middlewareNames].sort((a, b) => {
    const rank = (name: string): number => (name === 'cors' ? 0 : name === 'body-parser' ? 2 : 1)
    return rank(a.shortName) - rank(b.shortName)
  })
  for (const mw of orderedMiddleware) {
    if (mw.mountPath) continue
    lines.push(`  app.use(${mw.varName})`)
  }
  if (!middlewareNames.some((mw) => mw.shortName === 'body-parser')) {
    // The parser's verify callback (part of the registry's jsonBodyParser
    // expression — the CLI never hardcodes framework code) saves the RAW
    // request bytes to req.rawBody before the stream is consumed: webhook
    // signature verification (Stripe, GitHub, …) HMACs the exact bytes, which
    // the parsed req.body no longer carries.
    lines.push(`  app.use(${fw.jsonBodyParser})`)
  }
  lines.push(``)

  lines.push(`  app.use('/api', router)`)

  // Route-set middleware (registry middlewareMountPath, e.g. billing-routes →
  // /api/billing/*): mounts after the /api router so session annotation and
  // body parsing apply, and unmatched /api/* requests fall through to it.
  for (const mw of middlewareNames) {
    if (!mw.mountPath) continue
    lines.push(`  app.use('${mw.mountPath}', ${mw.varName})`)
  }
  lines.push(`  app.use('/api', (_req, res) => {`)
  lines.push(`    res.status(404).json({ error: 'Not found.' })`)
  lines.push(`  })`)
  lines.push(``)
  lines.push(`  app.get('/health', (_req, res) => {`)
  lines.push(`    res.json({ status: 'ok', timestamp: new Date().toISOString() })`)
  lines.push(`  })`)
  lines.push(``)

  if (hasMonitoring) {
    lines.push(`  app.get('/status', async (_req, res) => {`)
    lines.push(`    const provider = getMonitoringProvider()`)
    lines.push(`    if (!provider) {`)
    lines.push(
      `      res.json({ status: 'operational', checks: {}, timestamp: new Date().toISOString() })`,
    )
    lines.push(`      return`)
    lines.push(`    }`)
    lines.push(`    const health = await runMonitoringChecks()`)
    lines.push(`    const statusCode = health.status === 'down' ? 503 : 200`)
    lines.push(`    res.status(statusCode).json(health)`)
    lines.push(`  })`)
    lines.push(``)
  }

  if (isExpress) {
    lines.push(`  const serveStatic =`)
    lines.push(`    ${envRead('SERVE_STATIC')} !== '0' &&`)
    lines.push(`    ${envRead('NODE_ENV')} !== 'test' &&`)
    lines.push(`    (${envRead('NODE_ENV')} === 'production' ||`)
    lines.push(`      ${envRead('SERVE_STATIC')} === '1' ||`)
    lines.push(`      import.meta.url.includes('/dist/'))`)
    lines.push(`  if (serveStatic) {`)
    lines.push(
      `    const appDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../app/dist')`,
    )
    lines.push(`    if (existsSync(join(appDist, 'index.html'))) {`)
    lines.push(`      const indexHtml = readFileSync(join(appDist, 'index.html'), 'utf8')`)
    lines.push(
      `      const styleHashes = [...indexHtml.matchAll(/<style(?:\\s[^>]*)?>([\\s\\S]*?)<\\/style>/gi)].map(`,
    )
    lines.push(
      `        ([, css = '']) => \`'sha256-\${createHash('sha256').update(css).digest('base64')}'\`,`,
    )
    lines.push(`      )`)
    lines.push(`      const scriptHashes = [`)
    lines.push(
      `        ...indexHtml.matchAll(/<script(?![^>]*\\bsrc\\s*=)(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/gi),`,
    )
    lines.push(`      ]`)
    lines.push(`        .filter(([, js = '']) => js.trim().length > 0)`)
    lines.push(
      `        .map(([, js = '']) => \`'sha256-\${createHash('sha256').update(js).digest('base64')}'\`)`,
    )
    lines.push(
      `      const styleSrc = styleHashes.length > 0 ? \`'self' \${styleHashes.join(' ')}\` : "'self'"`,
    )
    lines.push(
      `      const scriptSrc = scriptHashes.length > 0 ? \`'self' \${scriptHashes.join(' ')}\` : "'self'"`,
    )
    lines.push(`      const spaCsp =`)
    lines.push(
      `        \`default-src 'self'; script-src \${scriptSrc}; style-src \${styleSrc}; style-src-attr 'unsafe-inline'; \` +`,
    )
    lines.push(`        \`img-src 'self' data: https:; base-uri 'self'; form-action 'self'; \` +`)
    lines.push(`        \`object-src 'none'; frame-ancestors 'none'\``)
    lines.push(`      app.use((req, res, next) => {`)
    lines.push(`        if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {`)
    lines.push(`          res.setHeader('Content-Security-Policy', spaCsp)`)
    lines.push(`        }`)
    lines.push(`        next()`)
    lines.push(`      })`)
    lines.push(`      app.use((req, res, next) => {`)
    lines.push(`        let decodedPath = req.path`)
    lines.push(`        try {`)
    lines.push(`          decodedPath = decodeURIComponent(req.path)`)
    lines.push(`        } catch (_error) {`)
    lines.push(`          // Malformed percent-encoding falls through to the raw path check.`)
    lines.push(`        }`)
    lines.push(`        if (`)
    lines.push(`          req.path.toLowerCase().endsWith('.map') ||`)
    lines.push(`          decodedPath.toLowerCase().endsWith('.map')`)
    lines.push(`        ) {`)
    lines.push(`          res.status(404).end()`)
    lines.push(`          return`)
    lines.push(`        }`)
    lines.push(`        next()`)
    lines.push(`      })`)
    lines.push(`      app.use(express.static(appDist))`)
    lines.push(`      app.use((req, res, next) => {`)
    lines.push(
      `        if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/health')) {`,
    )
    lines.push(`          next()`)
    lines.push(`          return`)
    lines.push(`        }`)
    lines.push(`        res.sendFile(join(appDist, 'index.html'))`)
    lines.push(`      })`)
    lines.push(`    }`)
    lines.push(`  }`)
    lines.push(``)
  }

  // The cast keeps the arrow parenthesized (`app.use(((…) => { … }) as …)`), so the
  // prettier-stable broken form puts each parameter on its own line. Emitted to match
  // the project's own formatter exactly, or the first `prettier --write` rewrites it.
  const errorHandlerOneLine = `  app.use((${fw.errorHandlerSignature} => {`
  if (errorHandlerOneLine.length <= PRETTIER_PRINT_WIDTH) {
    lines.push(errorHandlerOneLine)
  } else {
    // The one-liner's shape is `app.use(((params) => {`: the call paren, the
    // paren the cast needs, and the parameter list. The broken form keeps all
    // three, one parameter per line.
    lines.push(`  app.use(((`)
    for (const param of splitTopLevelParams(fw.errorHandlerSignature)) {
      lines.push(`    ${param},`)
    }
    lines.push(`  ) => {`)
  }
  lines.push(`    // Auth middleware passes the i18n-translated 'Unauthorized'`)
  lines.push(`    // string through next(); return consistent JSON instead of plain text.`)
  lines.push(`    const errStr = typeof error === 'string' ? error : ''`)
  lines.push(`    if (errStr === 'Unauthorized' || errStr === 'Unauthorized.') {`)
  lines.push(`      if (!res.headersSent) {`)
  lines.push(
    `        res.status(401).json({ error: errStr, errorKey: 'resource.error.unauthorized' })`,
  )
  lines.push(`      }`)
  lines.push(`      return`)
  lines.push(`    }`)
  lines.push(`    const errStatus =`)
  lines.push(
    `      error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'`,
  )
  lines.push(`        ? error.status`)
  lines.push(`        : error &&`)
  lines.push(`            typeof error === 'object' &&`)
  lines.push(`            'statusCode' in error &&`)
  lines.push(`            typeof error.statusCode === 'number'`)
  lines.push(`          ? error.statusCode`)
  lines.push(`          : undefined`)
  lines.push(`    if (errStatus === 401) {`)
  lines.push(`      if (!res.headersSent) {`)
  lines.push(`        res.status(401).json({`)
  lines.push(`          error: error instanceof Error ? error.message : 'Unauthorized',`)
  lines.push(`          errorKey: 'resource.error.unauthorized',`)
  lines.push(`        })`)
  lines.push(`      }`)
  lines.push(`      return`)
  lines.push(`    }`)
  lines.push(`    if (errStatus === 400 || errStatus === 413) {`)
  lines.push(`      if (!res.headersSent) {`)
  lines.push(`        res`)
  lines.push(`          .status(errStatus)`)
  lines.push(`          .json({ error: errStatus === 413 ? 'Payload Too Large' : 'Bad Request' })`)
  lines.push(`      }`)
  lines.push(`      return`)
  lines.push(`    }`)
  lines.push(`    ${logError}`)
  lines.push(`    // Never delegate to the framework's default error handler — it can`)
  lines.push(`    // leak stack traces (absolute paths, dependency internals, error`)
  lines.push(`    // text) to clients whenever NODE_ENV !== 'production'. Always send a`)
  lines.push(`    // sanitized response so non-disclosure is independent of NODE_ENV.`)
  lines.push(`    if (!res.headersSent) {`)
  lines.push(`      res.status(500).json({ error: 'Internal Server Error' })`)
  lines.push(`    }`)
  lines.push(`  }) ${fw.errorHandlerCast})`)
  lines.push(``)

  lines.push(`  let server: http.Server | https.Server = http.createServer(app)`)
  lines.push(`  if (${envRead('HTTPS')}) {`)
  lines.push(`    // A self-signed certificate for local HTTPS development.`)
  lines.push(`    const pem = loadPem()`)
  lines.push(`    server = await new Promise<https.Server>((resolve, reject) => {`)
  lines.push(`      pem.createCertificate({ days: 1, selfSigned: true }, (error, keys) => {`)
  lines.push(`        if (error) reject(error)`)
  lines.push(
    `        else resolve(https.createServer({ key: keys.serviceKey, cert: keys.certificate }, app))`,
  )
  lines.push(`      })`)
  lines.push(`    })`)
  lines.push(`  }`)
  lines.push(``)
  lines.push(`  // A realtime provider bonded with deferAttach (the socketio/ws/sse bond`)
  lines.push(`  // stubs) binds no port of its own, so it is attached to this server before it`)
  lines.push(`  // listens: realtime shares the API port (/socket.io, /sse) instead of a`)
  lines.push(`  // standalone port a container or proxy may not expose. The specifier is a`)
  lines.push(`  // variable so a project without the package still compiles. Only an absent`)
  lines.push(`  // package skips the attach; an installed one that fails to load stops startup.`)
  lines.push(`  const realtimePackage = '@molecule/api-realtime'`)
  lines.push(`  let realtimeEntry: string | null = null`)
  lines.push(`  try {`)
  lines.push(`    realtimeEntry = import.meta.resolve(realtimePackage)`)
  lines.push(`  } catch (error) {`)
  lines.push(`    const absent = \`Cannot find package '\${realtimePackage}' imported from \``)
  lines.push(`    if (!(error instanceof Error && error.message.startsWith(absent))) throw error`)
  lines.push(`  }`)
  lines.push(`  if (realtimeEntry) {`)
  lines.push(`    const realtime = (await import(realtimeEntry)) as {`)
  lines.push(`      hasProvider(): boolean`)
  lines.push(`      getProvider(): { attachHttpServer?: (server: unknown) => void }`)
  lines.push(`    }`)
  lines.push(`    if (realtime.hasProvider()) realtime.getProvider().attachHttpServer?.(server)`)
  lines.push(`  }`)
  lines.push(``)
  lines.push(`  // Optional resource access policy hook: add or edit api/src/resource-options.ts`)
  lines.push(
    `  // exporting registerResourcePolicies() to wire policies before devSeed and listen.`,
  )
  lines.push(`  {`)
  lines.push(`    const policyDir = dirname(fileURLToPath(import.meta.url))`)
  lines.push(`    const resourceOptionsPath = ['resource-options.js', 'resource-options.ts']`)
  lines.push(`      .map((file) => join(policyDir, file))`)
  lines.push(`      .find((file) => existsSync(file))`)
  lines.push(`    if (resourceOptionsPath) {`)
  lines.push(
    `      const resourceOptionsMod = (await import(pathToFileURL(resourceOptionsPath).href)) as {`,
  )
  lines.push(`        registerResourcePolicies?: () => Promise<void> | void`)
  lines.push(`      }`)
  lines.push(`      if (typeof resourceOptionsMod.registerResourcePolicies === 'function') {`)
  lines.push(`        await resourceOptionsMod.registerResourcePolicies()`)
  lines.push(`      }`)
  lines.push(`    }`)
  lines.push(`  }`)
  lines.push(``)
  lines.push(`  // Optional dev-only seed hook: add api/src/devSeed.ts exporting seedDevData`)
  lines.push(`  // (or default) to populate local fixtures without editing server.ts.`)
  lines.push(`  if (`)
  lines.push(`    ${envRead('NODE_ENV')} !== 'production' &&`)
  lines.push(`    ${envRead('NODE_ENV')} !== 'test' &&`)
  lines.push(`    !process.env.VITEST`)
  lines.push(`  ) {`)
  lines.push(`    const serverDir = dirname(fileURLToPath(import.meta.url))`)
  lines.push(`    const devSeedPath = ['devSeed.js', 'devSeed.ts']`)
  lines.push(`      .map((file) => join(serverDir, file))`)
  lines.push(`      .find((file) => existsSync(file))`)
  lines.push(`    if (devSeedPath) {`)
  lines.push(`      const devSeedMod = (await import(pathToFileURL(devSeedPath).href)) as {`)
  lines.push(`        seedDevData?: () => Promise<void> | void`)
  lines.push(`        devSeed?: () => Promise<void> | void`)
  lines.push(`        default?: () => Promise<void> | void`)
  lines.push(`      }`)
  lines.push(
    `      const runDevSeed = devSeedMod.seedDevData ?? devSeedMod.devSeed ?? devSeedMod.default`,
  )
  lines.push(`      if (typeof runDevSeed === 'function') await runDevSeed()`)
  lines.push(`    }`)
  lines.push(`  }`)
  lines.push(``)
  lines.push(`  const listener = server`)
  if (hasLifecycle) {
    lines.push(`  // Signal handlers are installed before any request is served, so a SIGTERM`)
    lines.push(`  // arriving during boot still drains instead of killing the process mid-boot.`)
    lines.push(`  lifecycle.attachServer(listener)`)
  }
  lines.push(``)
  lines.push(`  await new Promise<void>((resolveListen, rejectListen) => {`)
  lines.push(`    const onError = (error: Error): void => {`)
  lines.push(`      listener.off('listening', onListening)`)
  lines.push(`      rejectListen(error)`)
  lines.push(`    }`)
  lines.push(`    const onListening = (): void => {`)
  lines.push(`      listener.off('error', onError)`)
  lines.push(`      const address = listener.address()`)
  lines.push(
    `      const actualPort = typeof address === 'object' && address ? address.port : listenPort`,
  )
  if (hasLifecycle) {
    lines.push(`      lifecycle.markReady()`)
  }
  lines.push(`      const descriptorPath = process.env.MLCL_RUNTIME_DESCRIPTOR?.trim()`)
  lines.push(`      if (descriptorPath) {`)
  lines.push(`        const descriptorTmp = \`\${descriptorPath}.\${process.pid}.tmp\``)
  lines.push(`        const protocol = ${envRead('HTTPS')} ? 'https' : 'http'`)
  lines.push(`        writeFileSync(`)
  lines.push(`          descriptorTmp,`)
  lines.push(`          JSON.stringify({`)
  lines.push(`            role: 'api',`)
  lines.push(`            pid: process.pid,`)
  lines.push(`            port: actualPort,`)
  lines.push(`            origin: \`\${protocol}://127.0.0.1:\${actualPort}\`,`)
  lines.push(`            readyPath: '/health/ready',`)
  lines.push(`          }),`)
  lines.push(`        )`)
  lines.push(`        renameSync(descriptorTmp, descriptorPath)`)
  lines.push(`      }`)
  const startedMessage = `\`Started \${${envRead('NODE_ENV')} || 'development'} \${${envRead('HTTPS')} ? 'HTTPS' : 'HTTP'} server on port \${actualPort}.\``
  const startedOneLine = `      ${logInfo}(${startedMessage})`
  if (startedOneLine.length <= PRETTIER_PRINT_WIDTH) {
    lines.push(startedOneLine)
  } else {
    lines.push(`      ${logInfo}(`)
    lines.push(`        ${startedMessage},`)
    lines.push(`      )`)
  }
  lines.push(`      resolveListen()`)
  lines.push(`    }`)
  lines.push(`    listener.once('error', onError)`)
  lines.push(`    listener.once('listening', onListening)`)
  lines.push(`    listener.listen(listenPort)`)
  lines.push(`  })`)
  lines.push(``)
  lines.push(`  return server`)
  lines.push(`}`)
  lines.push(``)
  lines.push(`if (process.argv[1] === fileURLToPath(import.meta.url)) {`)
  lines.push(
    `  // Fatal boot rejections propagate to uncaughtExceptionMonitor above (logs + MOL_API_ERROR_LOG + nonzero exit).`,
  )
  lines.push(`  create()`)
  lines.push(`}`)
  lines.push(``)

  return lines.join('\n')
}

/** Where an API workspace's locale bond registration lives, next to bonds/index.ts. */
export const API_LOCALES_BOND = 'locales'

/**
 * An API workspace's `bonds/locales.ts`: registers the translations of every installed
 * `@molecule/api-locales-*` bond with the i18n core, so each package's error messages reach
 * users in their language. A resource registers its own bond on import, but a core or provider
 * bond (`api-config`, `api-secrets`, `api-payments-stripe`) cannot depend on its locale bond,
 * so before 2026-11-13 their translations were installed and never loaded. Written the way the
 * workspace's prettier config prints it.
 *
 * @param bonds - The installed bonds, from `installedLocaleBonds(…, 'api')`.
 * @returns The file's source.
 */
export function generateApiLocalesBond(bonds: readonly { pkg: string; local: string }[]): string {
  const i18nPkg = requirePackageByRole('api', 'core', 'i18n')
  const inline = `const localeModules = [${bonds.map(({ local }) => local).join(', ')}]`
  const list =
    inline.length <= PRETTIER_PRINT_WIDTH
      ? inline
      : `const localeModules = [\n${bonds.map(({ local }) => `  ${local},`).join('\n')}\n]`
  return `/**
 * The translations of every installed API locale bond. \`${CLI_COMMAND} add <package> --inject\` (or
 * \`${CLI_COMMAND} inject\`) rewrites this file with each package's locale bond.
 */
import { registerLocaleModule } from '${i18nPkg}'
${bonds.map(({ pkg, local }) => `import * as ${local} from '${pkg}'`).join('\n')}

${list}

/**
 * Registers every installed locale bond's translations. Called first from bonds/index.ts, so
 * a message raised while the other bonds are wired is already translated.
 */
export function setupLocales(): void {
  for (const locales of localeModules) registerLocaleModule(locales)
}
`
}

/**
 * Generate bonds/index.ts content with a setupBonds function.
 *
 * `localLastSetups` are functions of the project's own modules awaited last, beside the installed
 * packages' `setupLast` functions (the activity-capture module an older mlcl generated).
 */
export function generateBondsIndexContent(
  bondSetups: BondSetup[],
  serviceBondNames: string[] = [],
  secretKeys: string[] = [],
  allMolecules: string[] = [],
  registryPackages?: InferredPackage[],
  localLastSetups: Array<{ exportName: string; from: string }> = [],
): string {
  const hasLocales = installedLocaleBonds(allMolecules, 'api').length > 0
  const localesImport = hasLocales
    ? `import { setupLocales } from './${API_LOCALES_BOND}.js'\n`
    : ''
  // Every setup is awaited. A setup may bond its provider only after its own `await` (the
  // shared package's lazy ones do), so a bare call let `setupBonds()` resolve before that
  // provider existed, and let a failing setup reject outside the boot path.
  const localesCall = hasLocales ? '  await setupLocales()\n' : ''
  // A package that wraps bonded providers (its registry `setupLast`, e.g. setupActivityCapture)
  // is awaited after every one of them, in package-name order.
  const lastSetups = (registryPackages ?? [])
    .filter((p) => allMolecules.includes(p.name) && p.molecule?.setupLast)
    .map((p) => ({ name: p.name, exportName: p.molecule!.setupLast! }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .concat(localLastSetups.map(({ exportName, from }) => ({ name: from, exportName })))
  const lastImports = lastSetups
    .map(({ name, exportName }) => `import { ${exportName} } from '${name}'\n`)
    .join('')
  const lastCalls = lastSetups.map(({ exportName }) => `\n  await ${exportName}()`).join('')
  if (bondSetups.length === 0 && serviceBondNames.length === 0) {
    const imports = `${lastImports}${localesImport}`
    return `${imports ? `${imports}\n` : ''}/**
 * Bond setup - no providers configured.
 */
export async function setupBonds(): Promise<void> {
${localesCall}  // No providers to wire. Add bonds via ${CLI_COMMAND} inject.${lastCalls}
}
`
  }

  const bondNames = bondSetups.map((b) => extractBondName(b.providerPackage))

  // Secrets provider must be bonded FIRST so resolveAll() can load .env values.
  // Monitoring bond must be set up next so other bonds can register health checks.
  // Service bonds must be set up BEFORE provider bonds, so that resources
  // like User can query device/plans/paymentRecords during initialization.
  // Use registry metadata to identify category-specific bonds (not hardcoded strings).
  const secretsProviderNames = new Set(
    bondSetups
      .filter((b) => {
        const reg = (registryPackages ?? []).find((p) => p.name === b.providerPackage)
        return reg?.molecule?.category === 'secrets'
      })
      .map((b) => extractBondName(b.providerPackage)),
  )
  const monitoringProviderNames = new Set(
    bondSetups
      .filter((b) => {
        const reg = (registryPackages ?? []).find((p) => p.name === b.providerPackage)
        return reg?.molecule?.category === 'monitoring'
      })
      .map((b) => extractBondName(b.providerPackage)),
  )
  const secretsBonds = bondNames.filter((n) => secretsProviderNames.has(n))
  const monitoringBonds = bondNames.filter(
    (n) => monitoringProviderNames.has(n) && !secretsProviderNames.has(n),
  )
  const otherBonds = bondNames.filter(
    (n) => !monitoringProviderNames.has(n) && !secretsProviderNames.has(n),
  )
  const allNames = [...secretsBonds, ...monitoringBonds, ...serviceBondNames, ...otherBonds]

  const imports = allNames
    .map((name) => {
      const pascal = bondNameToPascal(name)
      return `import { setup${pascal} } from './${name}.js'`
    })
    .join('\n')
  const secretsSetupCalls = secretsBonds
    .map((name) => {
      const pascal = bondNameToPascal(name)
      return `  await setup${pascal}()`
    })
    .join('\n')
  const otherSetupCalls = allNames
    .filter((n) => !secretsProviderNames.has(n))
    .map((name) => {
      const pascal = bondNameToPascal(name)
      return `  await setup${pascal}()`
    })
    .join('\n')

  const resolveOneLine =
    secretKeys.length > 0
      ? `  await resolveAll([${secretKeys.map((k) => `'${k}'`).join(', ')}])`
      : '  await resolveAll()'
  const resolveCall =
    resolveOneLine.length <= PRETTIER_PRINT_WIDTH
      ? resolveOneLine
      : ['  await resolveAll([', ...secretKeys.map((key) => `    '${key}',`), '  ])'].join('\n')

  const secretsPkg = requirePackageByRole('api', 'core', 'secrets')
  // Secrets are resolved at startup only in a project that depends on the secrets core. A
  // project Molecule did not create has none unless it added one (its own startup loads its
  // environment), and importing it there failed the build with TS2307 (harness eval `add`,
  // 2026-11-23: `mlcl add @molecule/api-uploads-filesystem --inject` into an Express app).
  const resolvesSecrets = allMolecules.includes(secretsPkg)

  // Auto-register health checks when monitoring is installed alongside database/cache.
  // Use registry metadata to detect monitoring core and database/cache providers.
  const monitoringPkg = (registryPackages ?? []).find(
    (p) => p.type === 'core' && p.molecule?.category === 'monitoring',
  )
  const hasMonitoring = monitoringPkg ? allMolecules.includes(monitoringPkg.name) : false
  const hasDatabase = (registryPackages ?? []).some(
    (p) =>
      p.molecule?.type === 'provider' &&
      p.molecule?.category === 'database' &&
      allMolecules.includes(p.name),
  )
  const hasCache = (registryPackages ?? []).some(
    (p) =>
      p.molecule?.type === 'provider' &&
      p.molecule?.category === 'cache' &&
      allMolecules.includes(p.name),
  )
  const needsAutoRegistration = hasMonitoring && (hasDatabase || hasCache)

  let monitoringImport = ''
  let monitoringRegistration = ''
  if (needsAutoRegistration) {
    const checkImports: string[] = ['getOptionalProvider as getMonitoring']
    if (hasDatabase) checkImports.push('createDatabaseCheck')
    if (hasCache) checkImports.push('createCacheCheck')
    monitoringImport = `${importStatement(checkImports, monitoringPkg!.name)}\n`

    const registrations: string[] = []
    registrations.push(`\n  // Auto-register health checks for bonded providers`)
    registrations.push(`  const monitor = getMonitoring()`)
    registrations.push(`  if (monitor) {`)
    if (hasDatabase) registrations.push(`    monitor.register(createDatabaseCheck())`)
    if (hasCache) registrations.push(`    monitor.register(createCacheCheck())`)
    registrations.push(`  }`)
    monitoringRegistration = registrations.join('\n')
  }

  // Auto-wire the entitlements bond when `@molecule/api-entitlements` is selected.
  // Templates that include subscription billing ship a `src/tiers.ts` exporting
  // a `setupEntitlements()` function that builds the per-app tier registry and
  // bonds it. We import + call it after secrets so the registry is available
  // before any other bond reads it.
  const hasEntitlements = allMolecules.includes('@molecule/api-entitlements')
  const entitlementsImport = hasEntitlements
    ? `import { setupEntitlements } from '../tiers.js'\n`
    : ''
  const entitlementsCall = hasEntitlements ? `\n  await setupEntitlements()` : ''

  const databaseBondNames = bondSetups
    .filter((b) => {
      const reg = (registryPackages ?? []).find((p) => p.name === b.providerPackage)
      return (
        reg?.molecule?.category === 'database' ||
        extractBondName(b.providerPackage).startsWith('database-')
      )
    })
    .map((b) => extractBondName(b.providerPackage))
  const setupDatabaseExport =
    databaseBondNames.length > 0
      ? `\n\n/**\n * Initialize database bonds only (used by standalone migration scripts).\n */\nexport function setupDatabase(): void {\n${databaseBondNames.map((n) => `  setup${bondNameToPascal(n)}()`).join('\n')}\n}`
      : ''

  const wiring = `${entitlementsCall}${otherSetupCalls ? `\n${otherSetupCalls}` : ''}${monitoringRegistration}${lastCalls}`

  return `/**
 * Use the installed packages' public interfaces and this provider wiring first.
 * Build the feature and verify the app's end-to-end behavior; do not audit
 * package internals or duplicate their implementation tests before using them.
 * Investigate a package when an observed failure contradicts its contract or
 * the feature needs a capability the public interface does not provide.
 * Configure or compose existing bonds; use a typed adapter/provider for custom
 * behavior, and retain a minimal reproducer when a shared package needs a fix.
 */
${resolvesSecrets ? `import { resolveAll } from '${secretsPkg}'\n` : ''}${monitoringImport}${lastImports}${entitlementsImport}${localesImport}${imports}${setupDatabaseExport}

/**
 * Initialize all providers and service bonds.${resolvesSecrets ? '\n * Resolves all registered secrets before wiring providers.' : ''}
 */
export async function setupBonds(): Promise<void> {
${localesCall}${secretsSetupCalls ? `  // Secrets provider must be bonded first so resolveAll can load .env values\n${secretsSetupCalls}\n\n` : ''}${resolvesSecrets ? `${resolveCall}${wiring}` : wiring.replace(/^\n/, '')}
}
`
}

/**
 * Resolve default providers from injection plans (for standalone inject).
 *
 * Look for defaults for packages being injected and their peers. Packages named by the caller
 * or declared in the project's manifest count as existing providers, even when they have no plan.
 *
 * @param plans - The plans of the packages being injected.
 * @param currentMolecules - The packages being injected.
 * @param projectPath - The project directory.
 * @param declared - The `@molecule/*` packages the project's package.json already declares.
 * @returns The default providers to add.
 */
export async function resolveDefaultProvidersFromPlans(
  plans: InjectionPlan[],
  currentMolecules: string[],
  projectPath: string,
  declared: readonly string[] = [],
): Promise<string[]> {
  const manifest = readRendererManifest(projectPath)
  const framework = rendererFramework(manifest)
  const entries = defaultProviderEntries(loadRegistry())
  const pending = getRawRegistry().pendingPackages ?? {}
  const candidates = new Set(currentMolecules)
  // Use the resolved plans' peers. The registry can describe a different release from the one
  // the project pins, so a registry peer alone must not start a new injection plan.
  for (const plan of plans) {
    for (const dep of plan.dependencies) {
      if (dep.name.startsWith('@molecule/') && dep.type === 'peerDependency') {
        candidates.add(dep.name)
      }
    }
  }
  const present = new Set([
    ...currentMolecules,
    ...Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }),
    ...declared,
  ])
  for (const name of present) {
    if (!entries.has(name) && Object.hasOwn(pending, name)) {
      entries.set(name, pending[name])
    }
  }
  const additions: string[] = []
  for (const name of candidates) {
    const provider = defaultProviderFor(name, entries, present, framework)
    if (!provider || !(await findMoleculePackage(name, projectPath))) continue
    present.add(provider)
    additions.push(provider)
  }
  return additions
}
