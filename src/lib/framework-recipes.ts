/** Executable framework recipes delivered beside the app's src/, using its declared packages. */
import { mkdir, readdir, readFile, realpath, rm, rmdir, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'

import { ts } from 'ts-morph'

import type { DeclaredPackage } from './capability-map.js'
import { formatGeneratedSource } from './format.js'
import type { Registry } from './schema.js'

interface RecipeManifest {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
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
 * Write framework compositions only when every imported package is declared in that workspace,
 * and prune unedited generated recipes whose required packages were removed.
 * Existing app code and user-edited recipes stay app-owned.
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
        existingRecipes = await readdir(dir)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
        throw error
      }
      for (const existing of existingRecipes) {
        if (keepEligible && eligibleFiles.has(existing)) continue
        const target = join(dir, existing)
        let currentContent: string
        try {
          currentContent = await readFile(target, 'utf8')
        } catch (_error) {
          continue
        }
        for (const framework of knownFrameworks) {
          const files = await loadRecipeTemplates(framework)
          const tplSource = files.get(`${existing}.tpl`)
          if (!tplSource) continue
          const formatted = await formatGeneratedSource(tplSource, target)
          if (currentContent === formatted) {
            await rm(target, { force: true })
            break
          }
        }
      }
      if (removeEmptyDir) {
        await rmdir(dir).catch(() => undefined)
      }
    }

    // Prune unedited generated recipes whose packages were removed from this workspace,
    // and clean up any unedited legacy copies left under src/recipes/.
    await pruneUneditedRecipes(join(root, workspace, 'recipes'), true, false)
    await pruneUneditedRecipes(join(root, workspace, 'src', 'recipes'), false, true)
  }
  return [...paths]
}
