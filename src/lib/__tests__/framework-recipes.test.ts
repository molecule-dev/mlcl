import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { CAPABILITY_MAP_PATH } from '../capability-map.js'
import { writeFrameworkRecipes } from '../framework-recipes.js'
import { getRawRegistry } from '../registry.js'
import { ensureAgentsMd } from '../scaffold.js'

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
  return root
}

describe('framework compositions at the scaffold boundary', () => {
  it('does not deliver retired resource controls or advertise them to builders', async () => {
    const root = await project(deps)
    await ensureAgentsMd(root)
    await expect(readFile(join(root, 'src/recipes/ResourceControls.tsx'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, CAPABILITY_MAP_PATH), 'utf8')).not.toContain(
      'ResourceControls',
    )
  })
  it('delivers declared compositions and names their actual path in the capability map', async () => {
    const root = await project(deps)
    await writeFrameworkRecipes(root, await recipeTemplates(), registry, declared)
    await ensureAgentsMd(root)
    expect(await readFile(join(root, 'src/recipes/Example.tsx'), 'utf8')).toContain(
      'export const hooks',
    )
    expect(await readFile(join(root, CAPABILITY_MAP_PATH), 'utf8')).toContain(
      'src/recipes/Example.tsx',
    )
  })
  it('preserves a user-edited recipe on repeated scaffold preparation', async () => {
    const root = await project(deps)
    const templates = await recipeTemplates()
    await writeFrameworkRecipes(root, templates, registry, declared)
    await writeFile(join(root, 'src/recipes/Example.tsx'), 'export const Local = 1\n')
    await writeFrameworkRecipes(root, templates, registry, declared)
    expect(await readFile(join(root, 'src/recipes/Example.tsx'), 'utf8')).toBe(
      'export const Local = 1\n',
    )
  })
  it('refuses a recipe directory that points outside the project', async () => {
    const root = await project(deps)
    const outside = await project({})
    await mkdir(join(root, 'src'))
    await symlink(outside, join(root, 'src/recipes'))
    await expect(
      writeFrameworkRecipes(root, await recipeTemplates(), registry, declared),
    ).rejects.toThrow('outside the project')
    await expect(readFile(join(outside, 'Example.tsx'))).rejects.toThrow('ENOENT')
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

  it('delivers compilable, quality-clean React recipes only for installed packages and prunes unedited recipes on package removal', async () => {
    const { runStaticQualityChecks } = await import('../check-quality.js')
    const templatesDir = join(import.meta.dirname, '..', '..', '..', 'templates')
    const reactDeps = {
      react: '19.3.1',
      '@molecule/app-react': '5.0.5',
      '@molecule/app-routing-react-router': '1.11.0',
      '@molecule/app-ui': '1.26.0',
      '@molecule/app-ui-react': '4.20.0',
      '@molecule/app-ui-tailwind': '1.9.1',
    }
    const root = await project(reactDeps)
    const reactDeclared = Object.keys(reactDeps).map((name) => ({ name, workspace: '' }))

    const delivered = await writeFrameworkRecipes(root, templatesDir, registry, reactDeclared)
    expect(delivered.sort()).toEqual([
      'src/recipes/PaginatedList.tsx',
      'src/recipes/StylingTokens.ts',
      'src/recipes/ValidatedForm.tsx',
    ])

    const paginated = await readFile(join(root, 'src/recipes/PaginatedList.tsx'), 'utf8')
    const form = await readFile(join(root, 'src/recipes/ValidatedForm.tsx'), 'utf8')
    const styling = await readFile(join(root, 'src/recipes/StylingTokens.ts'), 'utf8')
    expect(paginated).toContain('useListRoute')
    expect(paginated).toContain('pageParam')
    expect(paginated).toContain('totalPages > 1 || list.page > 1')
    expect(form).toContain('noValidate')
    expect(form).toContain('onFormSubmit')
    expect(form).toContain('.trim()')
    expect(styling).toContain('src/theme.css')
    expect(styling).toContain('supplied-styles/entry.css')
    expect(styling).toContain('getClassMap()')
    for (const src of [paginated, form, styling]) {
      expect(src).not.toContain('\u2014')
    }

    // Strict TypeScript compiles all 3 delivered React recipes against mlcl's installed @molecule/* packages.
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
      [join(import.meta.dirname, '__recipe_PaginatedList__.tsx'), paginated],
      [join(import.meta.dirname, '__recipe_ValidatedForm__.tsx'), form],
      [join(import.meta.dirname, '__recipe_StylingTokens__.ts'), styling],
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

    // Static quality checks report 0 errors and 0 warnings on the delivered recipes.
    await mkdir(join(root, 'src/bonds'), { recursive: true })
    await writeFile(
      join(root, 'src/bonds/app-ui-tailwind.ts'),
      "import { setClassMap } from '@molecule/app-ui'\nimport { classMap } from '@molecule/app-ui-tailwind'\nsetClassMap(classMap)\n",
    )
    const quality = runStaticQualityChecks(root, root)
    expect(quality.errors).toEqual([])
    expect(quality.warnings).toEqual([])

    // Removing @molecule/app-routing-react-router prunes unedited PaginatedList.tsx while keeping the rest.
    const withoutRouter = {
      '@molecule/app-react': '5.0.5',
      '@molecule/app-ui': '1.26.0',
      '@molecule/app-ui-react': '4.20.0',
    }
    await writeFile(join(root, 'package.json'), JSON.stringify({ dependencies: withoutRouter }))
    await writeFile(join(root, 'src/recipes/ValidatedForm.tsx'), `${form}\n// user edit\n`)
    const afterRemove = await writeFrameworkRecipes(
      root,
      templatesDir,
      registry,
      Object.keys(withoutRouter).map((name) => ({ name, workspace: '' })),
    )
    expect(afterRemove.sort()).toEqual([
      'src/recipes/StylingTokens.ts',
      'src/recipes/ValidatedForm.tsx',
    ])
    await expect(readFile(join(root, 'src/recipes/PaginatedList.tsx'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, 'src/recipes/ValidatedForm.tsx'), 'utf8')).toContain(
      '// user edit',
    )

    // User-edited recipes are never pruned even when all packages are removed.
    await writeFile(join(root, 'package.json'), JSON.stringify({ dependencies: {} }))
    await writeFrameworkRecipes(root, templatesDir, registry, [])
    await expect(readFile(join(root, 'src/recipes/StylingTokens.ts'))).rejects.toThrow('ENOENT')
    expect(await readFile(join(root, 'src/recipes/ValidatedForm.tsx'), 'utf8')).toContain(
      '// user edit',
    )
  })
})
