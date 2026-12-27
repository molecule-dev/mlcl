/** Keep the scaffold's route lint in step with the resource clients mlcl generates. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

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

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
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
  const root = join(projectRoot, workspace)
  let target = join(root, 'eslint.config.js')
  let config = await readIfPresent(target)
  if (config === null) {
    target = join(root, 'eslint.config.mjs')
    config = await readIfPresent(target)
  }
  if (config === null) return

  const isLegacyScaffold =
    !config.includes(START) && config.includes(CLIENT_IMPORT) && CONFIG_EXPORT.test(config)
  const block = BLOCK.exec(config)
  if (!block && !isLegacyScaffold) return
  const registrations = block ? (JSON.parse(block[1]) as Registration[]) : []
  const local = (path: string): string =>
    relative(root, join(projectRoot, path)).replaceAll('\\', '/')
  const clients = new Map(
    modules.map(({ path, view, routes }) => [
      local(path),
      { path: local(path), ...(view ? { view: local(view) } : {}), routes },
    ]),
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
    const rule = join(root, 'eslint-rules', RULE_FILE)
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
  if (updated !== config) await writeFile(target, updated, 'utf8')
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
    } else if (CLIENT_SOURCE_EXTS.has(extname(entry.name))) {
      out.push(join(dir, entry.name))
    }
  }
  return out
}

function stripJsExt(filePath: string): string {
  return filePath.replace(/\.(?:[cm]?[jt]sx?)$/i, '')
}

/**
 * Whether a generated resource client file appears untouched since `mlcl` generated it
 * for `packageName` (still carries the generation header for that package and has no
 * user-added relative imports outside shared `contracts`).
 */
function isUntouchedGeneratedResourceClient(content: string, packageName: string): boolean {
  if (!content.includes(`Generated by mlcl for ${packageName}`)) return false
  const stripped = stripCommentsForImportScan(content)
  const relImportRe =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"](\.[^'"\n]+)['"]/g
  let match: RegExpExecArray | null
  while ((match = relImportRe.exec(stripped)) !== null) {
    const spec = match[1]
    if (!/(?:\bcontracts|\/types\/api)(?:\.[cm]?[jt]s)?$/i.test(spec)) return false
  }
  return true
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
  const root = join(projectRoot, workspace)
  let target = join(root, 'eslint.config.js')
  if (!existsSync(target)) {
    target = join(root, 'eslint.config.mjs')
    if (!existsSync(target)) {
      return { configPath: null, nextConfigContent: null, filesToDelete: [] }
    }
  }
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

  const keptPaths = new Set(
    keptRegs.flatMap((reg) =>
      reg.clients.flatMap((client) => [
        resolve(root, client.path),
        ...(client.view ? [resolve(root, client.view)] : []),
      ]),
    ),
  )

  const candidates = new Map<string, string>()
  for (const reg of removedRegs) {
    const pkgName = reg.args[1]
    for (const client of reg.clients) {
      for (const relPath of [client.path, ...(client.view ? [client.view] : [])]) {
        const absPath = resolve(root, relPath)
        if (keptPaths.has(absPath) || !existsSync(absPath)) continue
        const content = readFileSync(absPath, 'utf8')
        if (isUntouchedGeneratedResourceClient(content, pkgName)) {
          candidates.set(absPath, pkgName)
        }
      }
    }
  }

  const filesToDelete: string[] = []
  if (candidates.size > 0) {
    const srcDir = join(root, 'src')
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
    await writeFile(plan.configPath, plan.nextConfigContent, 'utf8')
    modifiedFiles.push(plan.configPath)
  }

  for (const file of plan.filesToDelete) {
    if (existsSync(file)) {
      await rm(file, { force: true })
      deletedFiles.push(file)
    }
  }

  return { modifiedFiles, deletedFiles }
}
