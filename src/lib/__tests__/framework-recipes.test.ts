import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { CAPABILITY_MAP_PATH } from '../capability-map.js'
import {
  HISTORICAL_STOCK_RECIPE_DIGESTS,
  isStockRetiredFrameworkRecipe,
  RETIRED_DEFAULT_RECIPE_FILENAMES,
  writeFrameworkRecipes,
} from '../framework-recipes.js'
import { getRawRegistry } from '../registry.js'
import { ensureAgentsMd } from '../scaffold.js'
import { unreachedSources } from './helpers/source-reach.js'

const registry = getRawRegistry()
const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function project(dependencies: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'framework-recipes-'))
  roots.push(root)
  await writeFile(join(root, 'package.json'), JSON.stringify({ dependencies }))
  return root
}

const deps = { '@molecule/app-react': '4.1.0', '@molecule/app-query-react': '1.6.0' }
const declared = Object.keys(deps).map((name) => ({ name, workspace: '' }))

async function recipeTemplates(): Promise<string> {
  const root = await project({})
  await mkdir(join(root, 'recipes/react'), { recursive: true })
  await writeFile(
    join(root, 'recipes/react/Example.tsx.tpl'),
    `// @requires @molecule/app-query-react 1.6.0
import { useQuery } from '@molecule/app-query-react'
import { useOptimisticValue } from '@molecule/app-react'
export const hooks = { useQuery, useOptimisticValue }
`,
  )
  await writeFile(
    join(root, 'recipes/react/Tokens.ts.tpl'),
    `// @requires @molecule/app-ui 1.25.0
import { getClassMap } from '@molecule/app-ui'
export function surfaceCardClass(): string {
  const cm = getClassMap()
  return cm.cn(cm.surface, cm.borderAll, cm.cornerRadius('lg'), cm.sp('p', 4))
}
`,
  )
  return root
}

describe('framework compositions at the scaffold boundary', () => {
  it('does not deliver retired resource controls or advertise them to builders', async () => {
    const root = await project(deps)
    await ensureAgentsMd(root)
    await expect(readFile(join(root, 'recipes/ResourceControls.tsx'))).rejects.toThrow('ENOENT')
    await expect(readFile(join(root, 'src/recipes/ResourceControls.tsx'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, CAPABILITY_MAP_PATH), 'utf8')).not.toContain(
      'ResourceControls',
    )
  })

  it('delivers declared compositions outside src/ and names their actual path in the capability map', async () => {
    const root = await project(deps)
    await writeFrameworkRecipes(root, await recipeTemplates(), registry, declared)
    await ensureAgentsMd(root)
    expect(await readFile(join(root, 'recipes/Example.tsx'), 'utf8')).toContain(
      'export const hooks',
    )
    await expect(readFile(join(root, 'src/recipes/Example.tsx'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, CAPABILITY_MAP_PATH), 'utf8')).toContain('recipes/Example.tsx')
  })

  it('preserves a one-character edited file and custom files across repeated upgrades', async () => {
    const root = await project(deps)
    const templates = await recipeTemplates()
    await writeFrameworkRecipes(root, templates, registry, declared)
    const pristine = await readFile(join(root, 'recipes/Example.tsx'), 'utf8')
    const oneCharEdited = `${pristine} `
    await writeFile(join(root, 'recipes/Example.tsx'), oneCharEdited)
    await writeFile(join(root, 'recipes/CustomHelper.tsx'), 'export const Custom = 1\n')

    // Repeat run is idempotent and preserves both 1-char edit and custom file.
    await writeFrameworkRecipes(root, templates, registry, declared)
    expect(await readFile(join(root, 'recipes/Example.tsx'), 'utf8')).toBe(oneCharEdited)
    expect(await readFile(join(root, 'recipes/CustomHelper.tsx'), 'utf8')).toBe(
      'export const Custom = 1\n',
    )

    // Even when all required packages are removed, 1-char edited and custom files survive.
    await writeFile(join(root, 'package.json'), JSON.stringify({ dependencies: {} }))
    await writeFrameworkRecipes(root, templates, registry, [])
    expect(await readFile(join(root, 'recipes/Example.tsx'), 'utf8')).toBe(oneCharEdited)
    expect(await readFile(join(root, 'recipes/CustomHelper.tsx'), 'utf8')).toBe(
      'export const Custom = 1\n',
    )
  })

  it('refuses a recipe directory or legacy src/recipes directory that points outside the project', async () => {
    const root = await project(deps)
    const outside = await project({})
    await symlink(outside, join(root, 'recipes'))
    await expect(
      writeFrameworkRecipes(root, await recipeTemplates(), registry, declared),
    ).rejects.toThrow('outside the project')
    await expect(readFile(join(outside, 'Example.tsx'))).rejects.toThrow('ENOENT')

    const legacyRoot = await project(deps)
    await mkdir(join(legacyRoot, 'src'), { recursive: true })
    await symlink(outside, join(legacyRoot, 'src/recipes'))
    await expect(
      writeFrameworkRecipes(legacyRoot, await recipeTemplates(), registry, declared),
    ).rejects.toThrow('outside the project')
  })

  it.each([
    { '@molecule/app-react': '4.1.0' },
    { ...deps, '@molecule/app-query-react': '1.4.0' },
    { '@molecule/app-vue': '1.0.0', '@molecule/app-query-react': '1.6.0' },
  ])('does not add unsupported or undeclared imports: %j', async (dependencies) => {
    const root = await project(dependencies)
    const declarations = Object.keys(dependencies).map((name) => ({ name, workspace: '' }))
    expect(
      await writeFrameworkRecipes(root, await recipeTemplates(), registry, declarations),
    ).toEqual([])
  })

  it('prunes pristine legacy src/recipes copies, preserves edited legacy copies, stays idempotent, and passes TS/quality checks', async () => {
    const { runStaticQualityChecks } = await import('../check-quality.js')
    const templatesDir = await recipeTemplates()
    const reactDeps = {
      react: '19.3.1',
      '@molecule/app-react': '5.0.5',
      '@molecule/app-query-react': '1.10.3',
      '@molecule/app-ui': '1.26.3',
      '@molecule/app-ui-tailwind': '1.9.2',
    }
    const root = await project(reactDeps)
    const reactDeclared = Object.keys(reactDeps).map((name) => ({ name, workspace: '' }))

    const delivered = await writeFrameworkRecipes(root, templatesDir, registry, reactDeclared)
    expect(delivered.sort()).toEqual(['recipes/Example.tsx', 'recipes/Tokens.ts'])

    // Repeat run is idempotent.
    const repeated = await writeFrameworkRecipes(root, templatesDir, registry, reactDeclared)
    expect(repeated.sort()).toEqual(['recipes/Example.tsx', 'recipes/Tokens.ts'])

    const exampleSrc = await readFile(join(root, 'recipes/Example.tsx'), 'utf8')
    const tokensSrc = await readFile(join(root, 'recipes/Tokens.ts'), 'utf8')
    for (const src of [exampleSrc, tokensSrc]) {
      expect(src).not.toContain('\u2014')
    }

    // Outside src/, Vite's unreached-source audit emits zero warnings.
    await mkdir(join(root, 'src'), { recursive: true })
    await writeFile(
      join(root, 'index.html'),
      '<!doctype html><script type="module" src="/src/main.tsx"></script>\n',
    )
    await writeFile(join(root, 'src', 'main.tsx'), 'export const booted = true\n')
    expect(unreachedSources(root)).toEqual([])

    // Strict TypeScript compiles delivered recipes against installed @molecule/* packages.
    const compilerOpts: ts.CompilerOptions = {
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      noEmit: true,
      skipLibCheck: true,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      types: [],
    }
    const virtualFiles = new Map<string, string>([
      [join(import.meta.dirname, '__recipe_Example__.tsx'), exampleSrc],
      [join(import.meta.dirname, '__recipe_Tokens__.ts'), tokensSrc],
    ])
    const host = ts.createCompilerHost(compilerOpts)
    const origGet = host.getSourceFile.bind(host)
    host.getSourceFile = (fileName, lang, onError, shouldCreateNew) => {
      const content = virtualFiles.get(fileName)
      if (content !== undefined) {
        return ts.createSourceFile(
          fileName,
          content,
          lang,
          true,
          fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
        )
      }
      return origGet(fileName, lang, onError, shouldCreateNew)
    }
    const diags = ts
      .getPreEmitDiagnostics(ts.createProgram([...virtualFiles.keys()], compilerOpts, host))
      .filter((d) => d.file && virtualFiles.has(d.file.fileName))
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    expect(diags).toEqual([])

    // Static quality checks report 0 errors and 0 warnings on delivered sources.
    const qualityRoot = await project(reactDeps)
    await mkdir(join(qualityRoot, 'src/bonds'), { recursive: true })
    await mkdir(join(qualityRoot, 'src/components'), { recursive: true })
    await writeFile(
      join(qualityRoot, 'src/bonds/app-ui-tailwind.ts'),
      "import { setClassMap } from '@molecule/app-ui'\nimport { classMap } from '@molecule/app-ui-tailwind'\nsetClassMap(classMap)\n",
    )
    await writeFile(join(qualityRoot, 'src/components/Example.tsx'), exampleSrc)
    await writeFile(join(qualityRoot, 'src/components/Tokens.ts'), tokensSrc)
    const quality = runStaticQualityChecks(qualityRoot, qualityRoot)
    expect(quality.errors).toEqual([])
    expect(quality.warnings).toEqual([])

    // Legacy pristine src/recipes/* copies are pruned and empty src/recipes/ removed.
    await mkdir(join(root, 'src/recipes'), { recursive: true })
    await writeFile(join(root, 'src/recipes/Example.tsx'), exampleSrc)
    await writeFile(join(root, 'src/recipes/Tokens.ts'), tokensSrc)
    await writeFrameworkRecipes(root, templatesDir, registry, reactDeclared)
    await expect(stat(join(root, 'src/recipes'))).rejects.toThrow('ENOENT')

    // A 1-char edited legacy src/recipes file is preserved.
    await mkdir(join(root, 'src/recipes'), { recursive: true })
    await writeFile(join(root, 'src/recipes/Example.tsx'), `${exampleSrc}\n`)
    await writeFrameworkRecipes(root, templatesDir, registry, reactDeclared)
    expect(await readFile(join(root, 'src/recipes/Example.tsx'), 'utf8')).toBe(`${exampleSrc}\n`)

    // Removing a required dependency prunes the unedited recipe while keeping an edited sibling.
    const withoutQuery = {
      '@molecule/app-react': '5.0.5',
      '@molecule/app-ui': '1.26.3',
    }
    await writeFile(join(root, 'package.json'), JSON.stringify({ dependencies: withoutQuery }))
    await writeFile(join(root, 'recipes/Tokens.ts'), `${tokensSrc}// user edit\n`)
    const afterRemove = await writeFrameworkRecipes(
      root,
      templatesDir,
      registry,
      Object.keys(withoutQuery).map((name) => ({ name, workspace: '' })),
    )
    expect(afterRemove).toEqual(['recipes/Tokens.ts'])
    await expect(readFile(join(root, 'recipes/Example.tsx'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, 'recipes/Tokens.ts'), 'utf8')).toContain('// user edit')

    // An empty templates directory never manufactures default recipes and preserves user edits.
    const emptyTemplates = await project({})
    expect(await writeFrameworkRecipes(root, emptyTemplates, registry, reactDeclared)).toEqual([])
    expect(await readFile(join(root, 'recipes/Tokens.ts'), 'utf8')).toContain('// user edit')
  })

  it('upgrades retired stock React recipes via embedded digests without reading deleted template files while preserving 1-char edits, renames, custom files, and symlinks', async () => {
    // Verify embedded historical stock recipe digests cover all three retired default filenames.
    expect([...RETIRED_DEFAULT_RECIPE_FILENAMES].sort()).toEqual([
      'PaginatedList.tsx',
      'StylingTokens.ts',
      'ValidatedForm.tsx',
    ])
    for (const fileName of RETIRED_DEFAULT_RECIPE_FILENAMES) {
      expect(HISTORICAL_STOCK_RECIPE_DIGESTS[fileName]?.size ?? 0).toBeGreaterThan(0)
    }

    // Exact pre-retirement stock source of StylingTokens.ts (matches an embedded historical digest).
    const stockStylingTokens = `// @requires @molecule/app-ui 1.25.0
/**
 * Styling and override token ownership for this app:
 *
 * 1. \`src/index.css\` loads Tailwind, \`@layer molecule-reset\`, and
 *    \`@import './supplied-styles/entry.css'\`. Put supplied external CSS in
 *    \`src/supplied-styles/entry.css\` beside its relative assets.
 * 2. \`src/theme.css\` owns CSS custom property overrides ONLY (\`:root\` and
 *    \`[data-mol-mode='dark']\`: \`--color-background\`, \`--color-surface\`,
 *    \`--color-muted\`, \`--color-foreground\`, \`--color-primary\`, \`--color-border\`,
 *    \`--color-error\`) so Header and all domain pages share one theme.
 * 3. Components style via \`getClassMap()\` called inside the component body (or
 *    via helper functions like {@link surfaceCardClass}, never bare module-scope
 *    \`getClassMap()\`). Never write raw Tailwind utility class strings; declare
 *    custom tokens in \`src/app-colors.d.ts\`, \`src/app-fonts.d.ts\`, or
 *    \`src/app-styles.d.ts\`.
 */
import { getClassMap } from '@molecule/app-ui'

/** Reusable surface card class built from typed ClassMap tokens. */
export function surfaceCardClass(): string {
  const cm = getClassMap()
  return cm.cn(cm.surface, cm.borderAll, cm.cornerRadius('lg'), cm.sp('p', 4))
}
`
    expect(isStockRetiredFrameworkRecipe('StylingTokens.ts', stockStylingTokens)).toBe(true)
    // 1-char edit or renamed file must never match.
    expect(isStockRetiredFrameworkRecipe('StylingTokens.ts', `${stockStylingTokens} `)).toBe(false)
    expect(isStockRetiredFrameworkRecipe('RenamedStylingTokens.ts', stockStylingTokens)).toBe(false)

    const reactDeps = {
      '@molecule/app-react': '5.0.5',
      '@molecule/app-ui': '1.26.3',
    }
    const reactDeclared = Object.keys(reactDeps).map((name) => ({ name, workspace: '' }))
    const emptyTemplates = await project({})

    // 1. Pristine legacy copies in recipes/ and src/recipes/ are pruned and empty dirs removed.
    const pristineRoot = await project(reactDeps)
    await mkdir(join(pristineRoot, 'recipes'), { recursive: true })
    await mkdir(join(pristineRoot, 'src/recipes'), { recursive: true })
    await writeFile(join(pristineRoot, 'recipes/StylingTokens.ts'), stockStylingTokens)
    await writeFile(join(pristineRoot, 'src/recipes/StylingTokens.ts'), stockStylingTokens)
    expect(
      await writeFrameworkRecipes(pristineRoot, emptyTemplates, registry, reactDeclared),
    ).toEqual([])
    await expect(stat(join(pristineRoot, 'recipes'))).rejects.toThrow('ENOENT')
    await expect(stat(join(pristineRoot, 'src/recipes'))).rejects.toThrow('ENOENT')

    // Repeat upgrade is idempotent.
    expect(
      await writeFrameworkRecipes(pristineRoot, emptyTemplates, registry, reactDeclared),
    ).toEqual([])

    // 2. 1-char edited file, renamed copy, custom file, and in-project symlink are ALL preserved.
    const mixedRoot = await project(reactDeps)
    await mkdir(join(mixedRoot, 'recipes'), { recursive: true })
    await writeFile(join(mixedRoot, 'recipes/StylingTokens.ts'), `${stockStylingTokens} `)
    await writeFile(join(mixedRoot, 'recipes/RenamedTokens.ts'), stockStylingTokens)
    await writeFile(join(mixedRoot, 'recipes/CustomHelper.ts'), 'export const keep = true\n')
    await writeFile(join(mixedRoot, 'local-target.ts'), stockStylingTokens)
    await symlink(join(mixedRoot, 'local-target.ts'), join(mixedRoot, 'recipes/PaginatedList.tsx'))

    expect(await writeFrameworkRecipes(mixedRoot, emptyTemplates, registry, reactDeclared)).toEqual(
      [],
    )
    expect(await readFile(join(mixedRoot, 'recipes/StylingTokens.ts'), 'utf8')).toBe(
      `${stockStylingTokens} `,
    )
    expect(await readFile(join(mixedRoot, 'recipes/RenamedTokens.ts'), 'utf8')).toBe(
      stockStylingTokens,
    )
    expect(await readFile(join(mixedRoot, 'recipes/CustomHelper.ts'), 'utf8')).toBe(
      'export const keep = true\n',
    )
    expect(await readFile(join(mixedRoot, 'recipes/PaginatedList.tsx'), 'utf8')).toBe(
      stockStylingTokens,
    )
  })
})
