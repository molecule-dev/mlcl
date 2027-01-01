/** Executable framework recipes delivered beside the app's src/, using its declared packages. */
import { createHash } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, realpath, rm, rmdir, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'

import { ts } from 'ts-morph'

import type { DeclaredPackage } from './capability-map.js'
import { formatGeneratedSource } from './format.js'
import type { Registry } from './schema.js'

interface RecipeManifest {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

/**
 * Default standalone React recipe filenames retired in favor of package documentation and
 * generated resource modules. Fresh scaffolds never generate these files; upgrades prune
 * unmodified stock copies recognized by {@link HISTORICAL_STOCK_RECIPE_DIGESTS}.
 */
export const RETIRED_DEFAULT_RECIPE_FILENAMES: ReadonlySet<string> = new Set([
  'PaginatedList.tsx',
  'StylingTokens.ts',
  'ValidatedForm.tsx',
])

/**
 * Exact historical SHA-256 digests (UTF-8, LF-normalized) of stock generated React recipes
 * across all shipped template revisions and supported Prettier formatting configurations.
 * Path-specific: a renamed file never matches even when its bytes are identical.
 */
export const HISTORICAL_STOCK_RECIPE_DIGESTS: Readonly<Record<string, ReadonlySet<string>>> = {
  'PaginatedList.tsx': new Set([
    '189c437a933caf28c8a13a40b03e268fc756fd6f045bb91a99afc7cd9669a8f7',
    '798091ae362cd5e4e7b3b2f51003cdf1f95d133598931fffa01722f1ad8d59a1',
    'c4f733455007f6f78b742eed4e981c5b399814027c874859cb93b918a7e39887',
    'c66b048f8871de26ed3236d8944a24fb120808c90b88d98c9a548bdb62459a75',
    'cd68e7031ea41ede8ae812ed7c4cc229ed5ae84be2d28a7df3eb249d661e5049',
    'd139188d927a46a55b47f4505f1746efe8d56a90bc9ae18d82c60ccd1e627fd9',
    'efbd30424276ef28170fe7ccdf689302ca9fe637afa9f59b0d4658ce4b727257',
    'fdf39d044a7a9940711609a91165be2fc5d06a78fd64b5b4c4f505ef498ea8fc',
  ]),
  'StylingTokens.ts': new Set([
    '08248d392c5f4e5eef410fef34c266e87b366766fd1e139800e9176aa58193dd',
    '134cec0df8e119f2d2bfc46db85dd16f83764fafda37675842653f8f673d54a2',
    '13c2965a85b0c0d884c7a9eed6683ae123516182ef37c79387a94244af0d212a',
    '3451af23395d37b13c05dc5ad55b382e7365850e32db127a6327648d71f819d1',
    '4ee0bbcb7da32d7fb2867907cf51ec8e1a28f748b27b74e13e80f1bceb19fee1',
    '5b72662b04163ed174d5c4ee0daef200431bd0571f7c807ecf1cdd6f2cf7843f',
    '6a039380352bb58f7658a11884d338b504f9011c5b33436cbe058486cdd58345',
    '759b72187a251b8d967fef747474cccb621037b2fd0f30db18a9e9db6121a3c6',
    '905cee009a4fc6285330554a83edf6b4646f45f87a91a55db59152cc4e614a1a',
    'a03adc7e6ae9bea8f27dd6c88cb035e5e55a607b814ba79c8a4c4ff865d9dcab',
    'ce7d5793783939bc0bb2897bc164c420cc58d9f1053800ee0e65b4a7da48ad4a',
    'da70beda0ecd2eee0cad80059c5a7a178bf341e68a0a6161a2213ea0e6c4bb8b',
  ]),
  'ValidatedForm.tsx': new Set([
    '2dc07d32c2d7389c98aa4fa84a7925d1177c6c631f808e1c695a7863bc99ce08',
    '50446bde1d89dcfc53b4cd2c8eb97a47b6678da6790ad789b733cf5de6aec3f9',
    '808421a98080c9bfc2db40dec171f4715b3237528585a7526d934306f9f9cdd2',
    '937d44d342f6df8a4615ddc565b0d7a47378eecf048772cbccc216211bc1df51',
    'a5ae6f2fb54b92b84457602e3e394bd689d2559f3ccd1b33bdd44ef18375147c',
    'ae49fe7c2d8c4bf8b1a43ff330809dd4503615fc87114377afebd1c679ff0bda',
    'b0ffc62bdd1f5d785856a484c11ae2fbf91e0a8850a0db06a650acafc66b43dc',
    'b2397dd733b7ed0288c8b5c067bfcb55df5fd1db7887205d4a25b5f60d8e78f8',
  ]),
}

function sha256Lf(content: string): string {
  return createHash('sha256').update(content.replace(/\r\n/g, '\n'), 'utf8').digest('hex')
}

/**
 * True when `fileName` is a retired default framework recipe filename AND `content` matches
 * an exact historical stock digest (LF-normalized). Edited, renamed, or unknown-version files
 * always return `false`.
 *
 * @param fileName - Basename of the file (e.g. `PaginatedList.tsx`).
 * @param content - UTF-8 file text.
 * @returns Whether the file is an unmodified historical stock recipe.
 */
export function isStockRetiredFrameworkRecipe(fileName: string, content: string): boolean {
  const digests = HISTORICAL_STOCK_RECIPE_DIGESTS[fileName]
  if (!digests) return false
  return digests.has(sha256Lf(content))
}

function meetsVersionRequirement(manifest: RecipeManifest, pkg: string, minimum: string): boolean {
  const value = manifest.dependencies?.[pkg] ?? manifest.devDependencies?.[pkg] ?? ''
  if (/^(?:workspace:|file:|link:)/.test(value)) return true
  if (!/^\d+\.\d+\.\d+$/.test(value)) return false
  const have = value.split('.').map(Number)
  const need = minimum.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (have[i] !== need[i]) return have[i] > need[i]
  return true
}

function recipeEligible(
  name: string,
  source: string,
  manifest: RecipeManifest,
  declaredNames: ReadonlySet<string>,
): boolean {
  const requirements = [...source.matchAll(/@requires\s+(@molecule\/[\w-]+)\s+(\d+\.\d+\.\d+)/g)]
  if (!requirements.every(([, pkg, minimum]) => meetsVersionRequirement(manifest, pkg, minimum))) {
    return false
  }
  const ast = ts.createSourceFile(name.replace(/\.tpl$/, ''), source, ts.ScriptTarget.Latest, true)
  const imports = ast.statements
    .filter(ts.isImportDeclaration)
    .map((node) => (node.moduleSpecifier as ts.StringLiteral).text)
    .filter((spec) => spec.startsWith('@molecule/'))
  return imports.every((spec) => declaredNames.has(spec))
}

/**
 * Maintain framework recipes for a project: fresh scaffolds generate zero retired default React
 * recipes, while upgrades safely prune unmodified historical stock copies in both `recipes/`
 * and `src/recipes/` (using embedded SHA-256 digests so deletion does not depend on template
 * files staying on disk). User-edited, renamed, unknown-version, and symlinked files are
 * always preserved, and any recipe directory pointing outside the project is refused.
 *
 * @param root - The project root.
 * @param templates - mlcl's templates directory.
 * @param registry - Registry that identifies the project's frameworks.
 * @param declared - The project's package declarations.
 * @returns Project-relative recipe paths available to the builder.
 */
export async function writeFrameworkRecipes(
  root: string,
  templates: string,
  registry: Registry,
  declared: readonly DeclaredPackage[],
): Promise<string[]> {
  const paths = new Set<string>()
  const boundary = await realpath(root)
  const inside = async (path: string): Promise<void> => {
    const resolved = relative(boundary, await realpath(path))
    if (resolved === '..' || resolved.startsWith(`..${sep}`) || isAbsolute(resolved))
      throw new Error(`Refusing a framework recipe outside the project: ${path}`)
  }

  const templateCache = new Map<string, Map<string, string>>()
  const loadRecipeTemplates = async (framework: string): Promise<Map<string, string>> => {
    const cached = templateCache.get(framework)
    if (cached) return cached
    const entries = new Map<string, string>()
    const directory = join(templates, 'recipes', framework)
    let files: string[]
    try {
      files = await readdir(directory)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        templateCache.set(framework, entries)
        return entries
      }
      throw error
    }
    for (const file of files.filter((item) => /\.tsx?\.tpl$/.test(item)).sort()) {
      const outName = file.replace(/\.tpl$/, '')
      if (RETIRED_DEFAULT_RECIPE_FILENAMES.has(outName)) continue
      entries.set(file, await readFile(join(directory, file), 'utf8'))
    }
    templateCache.set(framework, entries)
    return entries
  }

  const knownFrameworks = new Set<string>()
  try {
    for (const entry of await readdir(join(templates, 'recipes'), { withFileTypes: true })) {
      if (entry.isDirectory()) knownFrameworks.add(entry.name)
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }

  const workspaces = new Set<string>([...declared.map((item) => item.workspace), '', 'app', 'api'])
  for (const workspace of workspaces) {
    let manifest: RecipeManifest
    try {
      manifest = JSON.parse(
        await readFile(join(root, workspace, 'package.json'), 'utf8'),
      ) as RecipeManifest
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw error
    }
    const names = new Set(
      declared.filter((item) => item.workspace === workspace).map((item) => item.name),
    )
    const frameworks = new Set(
      [...names]
        .map((name) => registry.packages[name]?.framework)
        .filter((value): value is NonNullable<typeof value> => Boolean(value)),
    )
    const eligibleFiles = new Set<string>()

    for (const framework of frameworks) {
      const files = await loadRecipeTemplates(framework)
      for (const [name, source] of files) {
        if (!recipeEligible(name, source, manifest, names)) continue
        const outName = name.replace(/\.tpl$/, '')
        eligibleFiles.add(outName)
        const path = join(workspace, 'recipes', outName)
        const target = join(root, path)
        let parent = join(root, workspace)
        await inside(parent)
        parent = join(parent, 'recipes')
        await mkdir(parent, { recursive: true })
        await inside(parent)
        try {
          await writeFile(target, await formatGeneratedSource(source, target), { flag: 'wx' })
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        }
        paths.add(path)
      }
    }

    const pruneUneditedRecipes = async (
      dir: string,
      keepEligible: boolean,
      removeEmptyDir: boolean,
    ): Promise<void> => {
      let existingRecipes: string[]
      try {
        await inside(dir)
        const dirStat = await lstat(dir)
        if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) return
        existingRecipes = await readdir(dir)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
        throw error
      }
      let removedAny = false
      for (const existing of existingRecipes) {
        if (keepEligible && eligibleFiles.has(existing)) continue
        const target = join(dir, existing)
        let targetStat
        try {
          targetStat = await lstat(target)
        } catch (_error) {
          continue
        }
        // Always preserve symlinks and non-regular entries.
        if (targetStat.isSymbolicLink() || !targetStat.isFile()) continue
        let currentContent: string
        try {
          await inside(target)
          currentContent = await readFile(target, 'utf8')
        } catch (_error) {
          continue
        }
        if (isStockRetiredFrameworkRecipe(existing, currentContent)) {
          await rm(target, { force: true })
          removedAny = true
          continue
        }
        for (const framework of knownFrameworks) {
          const files = await loadRecipeTemplates(framework)
          const tplSource = files.get(`${existing}.tpl`)
          if (!tplSource) continue
          const formatted = await formatGeneratedSource(tplSource, target)
          if (currentContent === formatted) {
            await rm(target, { force: true })
            removedAny = true
            break
          }
        }
      }
      if (removeEmptyDir || removedAny) {
        await rmdir(dir).catch(() => undefined)
      }
    }

    // Prune unedited retired stock recipes (and any unedited generated recipes whose packages were
    // removed) from both recipes/ and legacy src/recipes/, removing empty directories cleanly.
    await pruneUneditedRecipes(join(root, workspace, 'recipes'), true, false)
    await pruneUneditedRecipes(join(root, workspace, 'src', 'recipes'), false, true)
  }
  return [...paths]
}
