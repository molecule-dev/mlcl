/** Keep the scaffold's route lint in step with the resource clients mlcl generates. */
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import { planAppResourceModules, type SharedContractSource } from './app-resource-modules.js'
import type { DeclaredPackage } from './capability-map.js'
import { getRawRegistry } from './registry.js'

/** One generated export and the route it actually implements. */
export interface ResourceClientRoute {
  path: string
  methods: string
  exportName: string
}

/** Files and callable routes written by a resource generator. */
interface ResourceClient {
  path: string
  view?: string
  sha256?: string
  viewSha256?: string
  routes: ResourceClientRoute[]
}

type GeneratorArgs = ['--contract' | '--package', string]

interface Registration {
  args: GeneratorArgs
  clients: ResourceClient[]
  uncovered: string[]
}

const START = '// BEGIN GENERATED RESOURCE CLIENTS'
const END = '// END GENERATED RESOURCE CLIENTS'
const DECLARATION = 'const generatedResourceClients = '
const BLOCK = new RegExp(
  `^${START}\\r?\\n// prettier-ignore\\r?\\n${DECLARATION}([\\s\\S]*?)\\r?\\n${END}$`,
  'm',
)
const RULE_FILE = 'prefer-generated-resource-clients.mjs'
const ROUTE_IMPORT =
  "import { generatedResourceClientConfig } from './eslint-rules/" + RULE_FILE + "'"
const CLIENT_IMPORT =
  "import preferDeclaredClients, { scaffoldRules } from './eslint-rules/prefer-declared-clients.mjs'"
const CONFIG_EXPORT = /^export default tseslint\.config\(\r?$/m

function sha256Hex(content: string): string {
  return createHash('sha256').update(content.replace(/\r\n/g, '\n'), 'utf8').digest('hex')
}

function isContainedPath(parent: string, candidate: string): boolean {
  const rel = relative(parent, candidate)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function isStrictlyInside(parent: string, candidate: string): boolean {
  const rel = relative(parent, candidate)
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

function safeLstatSync(path: string): ReturnType<typeof lstatSync> | null {
  try {
    return lstatSync(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

function resolveSafeWorkspaceRootSync(projectRoot: string, workspace: string): string | null {
  if (!existsSync(projectRoot)) return null
  const canonicalProject = realpathSync(projectRoot)
  const root = resolve(projectRoot, workspace)
  if (!existsSync(root)) return null
  const canonicalRoot = realpathSync(root)
  if (!isContainedPath(canonicalProject, canonicalRoot)) return null
  return canonicalRoot
}

/**
 * Resolve `<workspace>/eslint.config.{js,mjs}` only when it is a regular file (never a symlink)
 * whose canonical path remains inside `canonicalRoot`.
 */
function resolveSafeConfigPathSync(
  projectRoot: string,
  workspace: string,
): { canonicalRoot: string; configPath: string } | null {
  const canonicalRoot = resolveSafeWorkspaceRootSync(projectRoot, workspace)
  if (!canonicalRoot) return null
  for (const fileName of ['eslint.config.js', 'eslint.config.mjs']) {
    const candidate = join(canonicalRoot, fileName)
    const stat = safeLstatSync(candidate)
    if (!stat) continue
    if (stat.isSymbolicLink() || !stat.isFile()) return null
    const canonicalConfig = realpathSync(candidate)
    if (!isStrictlyInside(canonicalRoot, canonicalConfig)) return null
    return { canonicalRoot, configPath: canonicalConfig }
  }
  return null
}

/**
 * Validate and resolve a workspace-relative resource client path strictly inside `<root>/src`,
 * rejecting absolute paths, drive-letter paths, `..` traversal, symlinked directories, and
 * symlinked target files.
 */
function resolveSafeClientPathSync(canonicalRoot: string, relPath: string): string | null {
  if (
    !relPath ||
    relPath.includes('\0') ||
    isAbsolute(relPath) ||
    /^[A-Za-z]:[\\/]/.test(relPath)
  ) {
    return null
  }
  const normalized = relPath.replaceAll('\\', '/')
  const rawSegments = normalized.split('/')
  if (rawSegments.some((segment) => segment === '..' || segment === '')) return null

  const srcDir = join(canonicalRoot, 'src')
  const srcStat = safeLstatSync(srcDir)
  if (!srcStat || srcStat.isSymbolicLink() || !srcStat.isDirectory()) return null
  const canonicalSrcDir = realpathSync(srcDir)
  if (!isStrictlyInside(canonicalRoot, canonicalSrcDir)) return null

  const absPath = resolve(canonicalRoot, normalized)
  if (!isStrictlyInside(canonicalSrcDir, absPath)) return null

  const relFromSrc = relative(canonicalSrcDir, absPath)
  const parts = relFromSrc.split(sep).filter(Boolean)
  if (parts.length === 0) return null

  let current = canonicalSrcDir
  for (let i = 0; i < parts.length; i++) {
    current = join(current, parts[i]!)
    const stat = safeLstatSync(current)
    if (!stat || stat.isSymbolicLink()) return null
    const isLast = i === parts.length - 1
    if (isLast ? !stat.isFile() : !stat.isDirectory()) return null
  }

  const canonicalParent = realpathSync(dirname(absPath))
  const canonicalFile = realpathSync(absPath)
  if (
    !isContainedPath(canonicalSrcDir, canonicalParent) ||
    !isStrictlyInside(canonicalSrcDir, canonicalFile)
  ) {
    return null
  }
  return canonicalFile
}

function generationMarkerFor(args: GeneratorArgs): string {
  return args[0] === '--package' ? `Generated by mlcl for ${args[1]}` : 'Generated by mlcl'
}

/**
 * Record the generated clients in this workspace's ESLint config. Package registrations
 * accumulate. The active contract replaces the prior contract's registration, just like
 * its file manifest. Keep the original entries for modules the generator leaves edited.
 *
 * @param projectRoot - Absolute project root.
 * @param workspace - The app workspace, relative to the project root.
 * @param args - How this generator was selected by `mlcl resources`.
 * @param modules - Project-relative module outputs and their covered routes.
 * @param kept - Project-relative files kept because the generator did not own their contents.
 * @param paths - Declared paths. An uncovered static path can take precedence over a parameter.
 */
export async function writeResourceClientLint(
  projectRoot: string,
  workspace: string,
  args: GeneratorArgs,
  modules: ResourceClient[],
  kept: string[],
  paths: string[],
): Promise<void> {
  const safeConfig = resolveSafeConfigPathSync(projectRoot, workspace)
  if (!safeConfig) return
  const { canonicalRoot, configPath: target } = safeConfig
  const config = await readFile(target, 'utf8')

  const isLegacyScaffold =
    !config.includes(START) && config.includes(CLIENT_IMPORT) && CONFIG_EXPORT.test(config)
  const block = BLOCK.exec(config)
  if (!block && !isLegacyScaffold) return
  const registrations = block ? (JSON.parse(block[1]) as Registration[]) : []
  const root = join(projectRoot, workspace)
  const local = (path: string): string =>
    relative(root, join(projectRoot, path)).replaceAll('\\', '/')
  const marker = generationMarkerFor(args)
  const hashGeneratedClient = (relPath: string): string | undefined => {
    const safePath = resolveSafeClientPathSync(canonicalRoot, relPath)
    if (!safePath) return undefined
    const content = readFileSync(safePath, 'utf8')
    return content.includes(marker) ? sha256Hex(content) : undefined
  }
  const clients = new Map<string, ResourceClient>(
    modules.map(({ path, view, routes }) => {
      const localPath = local(path)
      const localView = view ? local(view) : undefined
      const sha256 = hashGeneratedClient(localPath)
      const viewSha256 = localView ? hashGeneratedClient(localView) : undefined
      return [
        localPath,
        {
          path: localPath,
          ...(localView ? { view: localView } : {}),
          ...(sha256 ? { sha256 } : {}),
          ...(viewSha256 ? { viewSha256 } : {}),
          routes,
        },
      ]
    }),
  )
  const keptPaths = new Set(kept.map(local))
  const next: Registration[] = []
  for (const registration of registrations) {
    const sameGenerator =
      registration.args[0] === args[0] &&
      (args[0] === '--contract' || registration.args[1] === args[1])
    if (sameGenerator) {
      for (const client of registration.clients) {
        if (keptPaths.has(client.path) && !clients.has(client.path))
          clients.set(client.path, client)
      }
    } else {
      const others = registration.clients.filter(({ path }) => !clients.has(path))
      if (others.length) next.push({ ...registration, clients: others })
    }
  }
  if (clients.size) {
    const covered = new Set(
      [...clients.values()].flatMap(({ routes }) => routes.map(({ path }) => path)),
    )
    next.push({
      args,
      clients: [...clients.values()],
      uncovered: paths.filter((path) => !covered.has(path)),
    })
  }
  if (!block && next.length === 0) return
  next.sort((left, right) => left.args.join(' ').localeCompare(right.args.join(' ')))
  const data = JSON.stringify(next, null, 2)
  const generated = `${START}\n// prettier-ignore\n${DECLARATION}${data}\n${END}`
  const updated = block
    ? config.replace(BLOCK, () => generated)
    : config
        .replace(CLIENT_IMPORT, () => `${CLIENT_IMPORT}\n${ROUTE_IMPORT}\n\n${generated}`)
        .replace(
          CONFIG_EXPORT,
          (opening) =>
            opening +
            '\n  ...generatedResourceClientConfig(\n' +
            '    generatedResourceClients,\n' +
            '    import.meta.url,\n' +
            '    process.env.VITE_API_URL,\n' +
            '  ),',
        )
        .replace(
          "'molecule-local/fetch-hooks-use-the-query-cache': 'warn'",
          "'molecule-local/fetch-hooks-use-the-query-cache': 'error'",
        )
  // A config that runs @molecule/eslint-config gets the rule from that package. A config written
  // before the package imports the rule from its own eslint-rules/, so the file is supplied here.
  if (next.length && updated.includes(ROUTE_IMPORT)) {
    const rule = join(canonicalRoot, 'eslint-rules', RULE_FILE)
    await mkdir(dirname(rule), { recursive: true })
    try {
      const source = await readFile(
        new URL(`../../templates/shared/${RULE_FILE}`, import.meta.url),
        'utf8',
      )
      // The vendored rule is also used by other packages. Normalize the command when
      // writing it into a scaffold, leaving the vendored source in sync.
      await writeFile(rule, source.replace(/(?<=Run )mlcl(?= resources )/, CLI_COMMAND), {
        flag: 'wx',
      })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  if (updated !== config) {
    const rechecked = resolveSafeConfigPathSync(projectRoot, workspace)
    if (!rechecked || rechecked.configPath !== target) return
    await writeFile(target, updated, 'utf8')
  }
}

const CLIENT_SOURCE_EXTS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.vue',
  '.svelte',
])
const CLIENT_SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.vite'])

function stripCommentsForImportScan(source: string): string {
  return source.replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g,
    (match) => (match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match),
  )
}

function collectClientSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!CLIENT_SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        out.push(...collectClientSourceFiles(join(dir, entry.name)))
      }
    } else if (entry.isFile() && CLIENT_SOURCE_EXTS.has(extname(entry.name))) {
      out.push(join(dir, entry.name))
    }
  }
  return out
}

function stripJsExt(filePath: string): string {
  return filePath.replace(/\.(?:[cm]?[jt]sx?)$/i, '')
}

function canonicalTokenSignature(source: string): string | null {
  try {
    const sf = ts.createSourceFile('client.ts', source, ts.ScriptTarget.Latest, false)
    const printed = ts.createPrinter({ removeComments: true }).printFile(sf)
    const scanner = ts.createScanner(
      ts.ScriptTarget.Latest,
      true,
      ts.LanguageVariant.Standard,
      printed,
    )
    const tokens: Array<{ kind: ts.SyntaxKind; value: string }> = []
    for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
      const value =
        kind === ts.SyntaxKind.StringLiteral || kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral
          ? scanner.getTokenValue()
          : scanner.getTokenText()
      tokens.push({ kind, value })
    }
    const normalized: string[] = []
    for (let i = 0; i < tokens.length; i++) {
      const cur = tokens[i]!
      const next = tokens[i + 1]
      if (
        cur.kind === ts.SyntaxKind.CommaToken &&
        next &&
        (next.kind === ts.SyntaxKind.CloseParenToken ||
          next.kind === ts.SyntaxKind.CloseBracketToken ||
          next.kind === ts.SyntaxKind.CloseBraceToken)
      ) {
        continue
      }
      normalized.push(`${cur.kind}:${cur.value}`)
    }
    return normalized.join('\0')
  } catch (_error) {
    return null
  }
}

function readDeclaredSync(
  projectRoot: string,
  workspace: string,
  ensuredPackage: string,
): DeclaredPackage[] {
  const workspaces = [...new Set([workspace, 'api', ''])]
  const declared: DeclaredPackage[] = []
  for (const ws of workspaces) {
    const manifestPath = join(projectRoot, ws, 'package.json')
    if (!existsSync(manifestPath)) continue
    try {
      const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
      }
      for (const name of [
        ...Object.keys(parsed.dependencies ?? {}),
        ...Object.keys(parsed.devDependencies ?? {}),
      ]) {
        declared.push({ name, workspace: ws })
      }
    } catch (_error) {
      // Unreadable manifest contributes no declared packages.
    }
  }
  if (!declared.some((item) => item.name === ensuredPackage)) {
    const apiWorkspace = existsSync(join(projectRoot, 'api', 'package.json')) ? 'api' : ''
    declared.push({ name: ensuredPackage, workspace: apiWorkspace })
  }
  return declared
}

function collectExportedTypeNamesSync(source: string): Set<string> {
  const names = new Set<string>()
  for (const match of source.matchAll(/export\s+(?:interface|type)\s+([A-Za-z_$][\w$]*)\b/g)) {
    names.add(match[1]!)
  }
  for (const match of source.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}/g)) {
    for (const part of match[1]!.split(',')) {
      const cleaned = part.replace(/^\s*type\s+/, '').trim()
      if (!cleaned) continue
      const alias = /\bas\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
      const name = alias?.[1] ?? cleaned.split(/\s+/)[0]
      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name)
    }
  }
  return names
}

function detectSharedContractsSync(
  projectRoot: string,
  workspace: string,
  moduleRelPath: string,
): SharedContractSource | undefined {
  const apiTypesPath = join(projectRoot, workspace, 'src', 'types', 'api.d.ts')
  if (!existsSync(apiTypesPath)) return undefined
  let apiTypesSource: string
  try {
    apiTypesSource = readFileSync(apiTypesPath, 'utf8')
  } catch (_error) {
    return undefined
  }
  const exportedTypes = collectExportedTypeNamesSync(apiTypesSource)
  for (const match of apiTypesSource.matchAll(/export\s+type\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    const spec = match[1]!
    const targetPath = resolve(dirname(apiTypesPath), spec.replace(/\.js$/, '.ts'))
    if (!existsSync(targetPath)) continue
    try {
      for (const name of collectExportedTypeNamesSync(readFileSync(targetPath, 'utf8'))) {
        exportedTypes.add(name)
      }
    } catch (_error) {
      // Skip unreadable re-export targets.
    }
  }
  if (exportedTypes.size === 0) return undefined
  const rel = relative(
    dirname(join(projectRoot, workspace, moduleRelPath)),
    join(projectRoot, workspace, 'src', 'types', 'api.js'),
  )
    .split(sep)
    .join('/')
  return { importPath: rel.startsWith('.') ? rel : `./${rel}`, exportedTypes }
}

function matchesPlannedAppResourceModule(
  projectRoot: string,
  workspace: string,
  relPath: string,
  packageName: string,
  diskContent: string,
): boolean {
  const diskSig = canonicalTokenSignature(diskContent)
  if (!diskSig) return false
  const registry = getRawRegistry()
  if (!registry.packages[packageName]) return false
  const declared = readDeclaredSync(projectRoot, workspace, packageName)
  const shared = detectSharedContractsSync(projectRoot, workspace, relPath)
  const plans = [
    ...planAppResourceModules(registry, declared),
    ...(shared ? planAppResourceModules(registry, declared, shared) : []),
  ]
  const normalizedRel = relPath.replaceAll('\\', '/')
  for (const plan of plans) {
    if (plan.resource !== packageName) continue
    const planLocal = relative(
      join(projectRoot, workspace),
      join(projectRoot, plan.path),
    ).replaceAll('\\', '/')
    if (planLocal !== normalizedRel) continue
    if (canonicalTokenSignature(plan.source) === diskSig) return true
  }
  return false
}

/**
 * Verify strictly that a generated resource client file is untouched since `mlcl` wrote it
 * for `packageName`:
 *   1. Always requires the `Generated by mlcl for <packageName>` header.
 *   2. When `expectedSha256` was recorded by `writeResourceClientLint`, requires an exact
 *      SHA-256 digest match (any edit to body, URL, helpers, exports, or comments preserves it).
 *   3. When `expectedSha256` is absent (legacy `eslint.config.js`), requires an exact AST
 *      match against `planAppResourceModules` regeneration for `packageName`.
 */
function isUntouchedGeneratedResourceClient(
  projectRoot: string,
  workspace: string,
  relPath: string,
  content: string,
  packageName: string,
  expectedSha256: string | undefined,
): boolean {
  if (!content.includes(`Generated by mlcl for ${packageName}`)) return false
  if (expectedSha256 !== undefined) {
    return sha256Hex(content) === expectedSha256
  }
  return matchesPlannedAppResourceModule(projectRoot, workspace, relPath, packageName, content)
}

function extractResolvedTargets(file: string, srcDir: string, source: string): Set<string> {
  const targets = new Set<string>()
  const stripped = stripCommentsForImportScan(source)
  const dir = dirname(file)
  const specRe = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"]([^'"\n]+)['"]/g
  let match: RegExpExecArray | null
  while ((match = specRe.exec(stripped)) !== null) {
    const spec = match[1]
    if (spec.startsWith('.')) {
      const target = stripJsExt(resolve(dir, spec))
      targets.add(target)
      targets.add(join(target, 'index'))
    } else if (spec.startsWith('@/') || spec.startsWith('~/')) {
      const target = stripJsExt(resolve(srcDir, spec.slice(2)))
      targets.add(target)
      targets.add(join(target, 'index'))
    }
  }
  return targets
}

/** Planned ESLint config update and generated client file deletions for removed API resources. */
export interface ResourceClientLintRemovalPlan {
  /** Absolute path to the workspace ESLint config to update, or null if unchanged. */
  configPath: string | null
  /** Next ESLint config file content, or null if unchanged. */
  nextConfigContent: string | null
  /** Untouched generated app resource client files safe to delete (absolute paths). */
  filesToDelete: string[]
}

/**
 * Compute (without mutating disk) the `generatedResourceClients` registrations to prune
 * from `<workspace>/eslint.config.{js,mjs}` and any untouched, unimported generated
 * client files under `<workspace>/src/` for `removedPackages`.
 */
export function planResourceClientLintRemovalSync(
  projectRoot: string,
  workspace: string,
  removedPackages: readonly string[],
): ResourceClientLintRemovalPlan {
  if (removedPackages.length === 0) {
    return { configPath: null, nextConfigContent: null, filesToDelete: [] }
  }
  const safeConfig = resolveSafeConfigPathSync(projectRoot, workspace)
  if (!safeConfig) {
    return { configPath: null, nextConfigContent: null, filesToDelete: [] }
  }
  const { canonicalRoot, configPath: target } = safeConfig
  const config = readFileSync(target, 'utf8')
  const block = BLOCK.exec(config)
  if (!block) return { configPath: null, nextConfigContent: null, filesToDelete: [] }

  let registrations: Registration[]
  try {
    registrations = JSON.parse(block[1]) as Registration[]
  } catch (_error) {
    return { configPath: null, nextConfigContent: null, filesToDelete: [] }
  }

  const removedSet = new Set(removedPackages)
  const removedRegs: Registration[] = []
  const keptRegs: Registration[] = []
  for (const reg of registrations) {
    if (reg.args[0] === '--package' && removedSet.has(reg.args[1])) {
      removedRegs.push(reg)
    } else {
      keptRegs.push(reg)
    }
  }
  if (removedRegs.length === 0) {
    return { configPath: null, nextConfigContent: null, filesToDelete: [] }
  }

  const data = JSON.stringify(keptRegs, null, 2)
  const generated = `${START}\n// prettier-ignore\n${DECLARATION}${data}\n${END}`
  const updated = config.replace(BLOCK, () => generated)

  const keptPaths = new Set<string>()
  for (const reg of keptRegs) {
    for (const client of reg.clients) {
      for (const relPath of [client.path, ...(client.view ? [client.view] : [])]) {
        const safe = resolveSafeClientPathSync(canonicalRoot, relPath)
        if (safe) keptPaths.add(safe)
      }
    }
  }

  const candidates = new Map<string, string>()
  for (const reg of removedRegs) {
    const pkgName = reg.args[1]
    for (const client of reg.clients) {
      const entries: Array<{ relPath: string; expectedSha?: string }> = [
        { relPath: client.path, expectedSha: client.sha256 },
        ...(client.view ? [{ relPath: client.view, expectedSha: client.viewSha256 }] : []),
      ]
      for (const { relPath, expectedSha } of entries) {
        const safePath = resolveSafeClientPathSync(canonicalRoot, relPath)
        if (!safePath || keptPaths.has(safePath)) continue
        const content = readFileSync(safePath, 'utf8')
        if (
          isUntouchedGeneratedResourceClient(
            projectRoot,
            workspace,
            relPath,
            content,
            pkgName,
            expectedSha,
          )
        ) {
          candidates.set(safePath, pkgName)
        }
      }
    }
  }

  const filesToDelete: string[] = []
  if (candidates.size > 0) {
    const srcDir = join(canonicalRoot, 'src')
    const allAppFiles = collectClientSourceFiles(srcDir).map((f) => resolve(f))
    const importsByFile = new Map<string, Set<string>>()
    for (const file of allAppFiles) {
      importsByFile.set(file, extractResolvedTargets(file, srcDir, readFileSync(file, 'utf8')))
    }
    // Iteratively drop any candidate that is imported by a kept file in `app/src/`.
    const deletable = new Set(candidates.keys())
    let changed = true
    while (changed) {
      changed = false
      for (const candidate of [...deletable]) {
        const candidateKey = stripJsExt(candidate)
        const referencedByKept = allAppFiles.some(
          (file) => !deletable.has(file) && importsByFile.get(file)?.has(candidateKey),
        )
        if (referencedByKept) {
          deletable.delete(candidate)
          changed = true
        }
      }
    }
    filesToDelete.push(...[...deletable].sort())
  }

  return {
    configPath: updated !== config ? target : null,
    nextConfigContent: updated !== config ? updated : null,
    filesToDelete,
  }
}

/**
 * Prune `generatedResourceClients` registrations in `<workspace>/eslint.config.{js,mjs}`
 * whose `args` match `['--package', pkg]` for any package in `removedPackages`, and delete
 * untouched generated client files listed by those registrations when no other file in
 * `<workspace>/src/` imports them.
 *
 * @param projectRoot - Absolute project root.
 * @param workspace - Sibling app workspace relative to `projectRoot` (typically `'app'`).
 * @param removedPackages - Removed `@molecule/api-resource-*` package names.
 * @returns Lists of modified and deleted absolute file paths.
 */
export async function removeResourceClientLint(
  projectRoot: string,
  workspace: string,
  removedPackages: readonly string[],
): Promise<{ modifiedFiles: string[]; deletedFiles: string[] }> {
  const plan = planResourceClientLintRemovalSync(projectRoot, workspace, removedPackages)
  const modifiedFiles: string[] = []
  const deletedFiles: string[] = []

  // Update eslint.config.{js,mjs} BEFORE deleting client files so lint never observes
  // a registration pointing at a deleted file.
  if (plan.configPath && plan.nextConfigContent !== null) {
    const rechecked = resolveSafeConfigPathSync(projectRoot, workspace)
    if (!rechecked || rechecked.configPath !== plan.configPath) {
      return { modifiedFiles, deletedFiles }
    }
    await writeFile(plan.configPath, plan.nextConfigContent, 'utf8')
    modifiedFiles.push(plan.configPath)
  }

  const canonicalRoot = resolveSafeWorkspaceRootSync(projectRoot, workspace)
  if (canonicalRoot) {
    for (const file of plan.filesToDelete) {
      const rel = relative(canonicalRoot, file)
      const verified = resolveSafeClientPathSync(canonicalRoot, rel)
      if (verified === file) {
        await rm(file, { force: true })
        deletedFiles.push(file)
      }
    }
  }

  return { modifiedFiles, deletedFiles }
}
