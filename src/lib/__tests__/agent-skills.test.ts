/**
 * The agent guidance a scaffolded project receives has ONE owner: the shared
 * skills authored in `templates/.agents/skills/` and the framework-scoped
 * `molecule-packages` catalog rendered from `registry.json`.
 *
 * These cases cover the owner itself — what it lists, what it excludes, how it
 * scopes the catalog, and the non-destructive write — plus the counterexamples
 * that must stay harmless: a missing templates tree, an existing user-owned
 * skill, and a `.claude` the user already has. The scaffold paths that consume
 * it are exercised end to end in `commands/__tests__/create-agent-skills.test.ts`.
 *
 * @module
 */

import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from 'node:fs'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  AGENT_SKILLS_DIR,
  buildLocalAgentSkillFiles,
  catalogStackForProjectType,
  ensureClaudeSkillsLink,
  loadCommandSkills,
  loadSharedSkills,
  PACKAGE_CATALOG_SKILL_FILE,
  renderLocalPackageCatalog,
  writeAgentSkillFiles,
} from '../agent-skills.js'
import { getRawRegistry } from '../registry.js'
import { ensureAgentSkills, ensureAgentsMd } from '../scaffold.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const TEMPLATES_DIR = join(MLCL_ROOT, 'templates')
const CANONICAL_SKILL = join(TEMPLATES_DIR, '.agents', 'skills', 'capability-first', 'SKILL.md')

const roots: string[] = []

function tempProject(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-agent-skills-'))
  roots.push(dir)
  return dir
}

afterEach(async () => {
  for (const dir of roots.splice(0)) await rm(dir, { recursive: true, force: true })
})

describe('loadSharedSkills — the canonical skill tree, path-neutral', () => {
  it('keys the canonical workflow by its relative sandbox path', () => {
    const skills = loadSharedSkills(TEMPLATES_DIR)
    const body = skills['capability-first/SKILL.md']
    expect(body, 'the canonical capability-first skill must be listed').toBeTruthy()
    // Byte-for-byte with the authored file: a keyword-only or truncated
    // delivery would pass a bare truthiness check.
    expect(body).toBe(readFileSync(CANONICAL_SKILL, 'utf8'))
    for (const step of ['## 1. Inspect', '## 2. Reuse', '## 3. Adapt', '## 4. Create']) {
      expect(body, `the order names ${step}`).toContain(step)
    }
  })

  it('makes the declared-package decision and doc-read rejection reason explicit', () => {
    const body = loadSharedSkills(TEMPLATES_DIR)['capability-first/SKILL.md']
    expect(body).toContain('## Declared capability map')
    expect(body).toContain('Map every feature in the plan')
    expect(body).toContain('read_package_doc')
    expect(body).toContain('Not using @molecule/<name> because')
    expect(body).toContain('before deciding not to use it')
    expect(body).toContain('configuration to look up')
  })

  it('never lists the reserved corpora as skills', () => {
    const skills = loadSharedSkills(TEMPLATES_DIR)
    const keys = Object.keys(skills)
    expect(keys.length).toBeGreaterThan(0)
    for (const key of keys) {
      expect(key, `${key} is a corpus, not a skill`).not.toMatch(/^(patterns|examples)\//)
      expect(key.endsWith('/SKILL.md'), `${key} must be a skill file`).toBe(true)
    }
  })

  it('returns an empty map when the templates tree is absent (standalone checkout)', () => {
    expect(loadSharedSkills('/nonexistent-templates-for-agent-skills')).toEqual({})
  })
})

describe('catalogStackForProjectType', () => {
  it('maps every create --type to the packages that project can use', () => {
    // status-page-edge scaffolds no app workspace; status-page does.
    expect(catalogStackForProjectType('api')).toBe('api')
    expect(catalogStackForProjectType('status-page-edge')).toBe('api')
    expect(catalogStackForProjectType('app')).toBe('app')
    expect(catalogStackForProjectType('static')).toBe('app')
    expect(catalogStackForProjectType('full-stack')).toBe('full-stack')
    expect(catalogStackForProjectType('status-page')).toBe('full-stack')
  })

  it('gives an unknown shape the superset rather than a silently narrowed list', () => {
    expect(catalogStackForProjectType('something-new')).toBe('full-stack')
  })
})

describe('renderLocalPackageCatalog — framework-scoped, locally actionable', () => {
  const registry = getRawRegistry()

  it('scopes a Vue full-stack project to Vue packages and both stacks', () => {
    const catalog = renderLocalPackageCatalog({
      registry,
      projectType: 'full-stack',
      framework: 'vue',
    })
    expect(catalog).toMatch(/^# @molecule\/\* packages — vue\/full-stack$/m)
    // Backend packages are part of a full-stack project…
    expect(catalog).toContain('`@molecule/api-database`')
    // …its own framework is listed…
    expect(catalog).toContain('`@molecule/app-vue`')
    // …and another framework's binding is not.
    expect(catalog).not.toContain('@molecule/app-oauth-logos-react')
  })

  it('scopes a React project to React, the counterpart of the Vue case', () => {
    const catalog = renderLocalPackageCatalog({
      registry,
      projectType: 'full-stack',
      framework: 'react',
    })
    expect(catalog).toContain('`@molecule/app-oauth-logos-react`')
    expect(catalog).not.toContain('`@molecule/app-vue`')
  })

  it('lists no frontend packages for an api-only project', () => {
    const catalog = renderLocalPackageCatalog({ registry, projectType: 'api' })
    expect(catalog).toContain('`@molecule/api-database`')
    expect(catalog).not.toContain('`@molecule/app-')
  })

  it('teaches the LOCAL add and docs commands, never the sandbox ones', () => {
    const catalog = renderLocalPackageCatalog({ registry, projectType: 'app', framework: 'react' })
    expect(catalog).toContain('npx mlcl add @molecule/<name> --inject')
    expect(catalog).toContain('npx mlcl docs @molecule/<name>')
    // The sandbox's pre-installed-superset wording/paths do not apply here: a
    // scaffolded checkout has neither `/workspace` nor a fleet pre-installed.
    expect(catalog).not.toContain('/workspace')
    expect(catalog).not.toMatch(/already installed at the workspace root/)
  })

  it('carries frontmatter a harness can index', () => {
    const catalog = renderLocalPackageCatalog({
      registry,
      projectType: 'full-stack',
      framework: 'vue',
    })
    expect(catalog).toMatch(/^---\nname: molecule-packages\n/m)
    const description = catalog.match(/^description: (.+)$/m)?.[1]?.trim() ?? ''
    expect(description.length).toBeGreaterThan(40)
    expect(description.length).toBeLessThan(1024)
  })
})

describe('buildLocalAgentSkillFiles', () => {
  it('delivers the skills, command skills, and the catalog together, keyed relative to .agents/skills', () => {
    const files = buildLocalAgentSkillFiles({
      templatesDir: TEMPLATES_DIR,
      registry: getRawRegistry(),
      projectType: 'full-stack',
      framework: 'vue',
    })
    expect(Object.keys(files)).toContain('capability-first/SKILL.md')
    expect(Object.keys(files)).toContain('molecule-upgrade/SKILL.md')
    expect(Object.keys(files)).toContain(PACKAGE_CATALOG_SKILL_FILE)
    expect(loadCommandSkills(TEMPLATES_DIR)['molecule-upgrade/SKILL.md']).toBe(
      files['molecule-upgrade/SKILL.md'],
    )
    for (const key of Object.keys(files)) {
      expect(key.startsWith('/'), `${key} must stay relative for path adaptation`).toBe(false)
    }
  })

  it('still delivers the catalog when the templates tree is missing (counterexample)', () => {
    const files = buildLocalAgentSkillFiles({
      templatesDir: '/nonexistent-templates-for-agent-skills',
      registry: getRawRegistry(),
      projectType: 'api',
    })
    expect(files['capability-first/SKILL.md']).toBeUndefined()
    expect(files[PACKAGE_CATALOG_SKILL_FILE]).toContain('name: molecule-packages')
  })

  it('delivers static HTML security guidance for static/none projects instead of React/Express rules', () => {
    const files = buildLocalAgentSkillFiles({
      templatesDir: TEMPLATES_DIR,
      registry: getRawRegistry(),
      projectType: 'static',
      framework: 'none',
    })
    const security = files['security/SKILL.md']
    expect(security).toMatch(/^---\nname: security\ndescription: .+\n---/)
    expect(security).toContain('escapeHtml')
    expect(security).toContain('javascript:')
    expect(security).toContain('verifyStagedOutput')
    expect(security).not.toContain('dangerouslySetInnerHTML')
    expect(security).not.toContain('SafeHtml')
    expect(security).not.toContain('DOMPurify')
    expect(security).not.toContain('@molecule/api-utilities-validation')
    expect(security).not.toContain('—')
    expect(files['capability-first/SKILL.md']).not.toContain('—')

    // Counterexample: a React static site still keeps the React SafeHtml guidance.
    const reactStatic = buildLocalAgentSkillFiles({
      templatesDir: TEMPLATES_DIR,
      registry: getRawRegistry(),
      projectType: 'static',
      framework: 'react',
    })
    expect(reactStatic['security/SKILL.md']).toContain('SafeHtml')
    expect(reactStatic['security/SKILL.md']).not.toContain('—')
  })
})

describe('the gap this owner closes — AGENTS.md alone is prose, not skills', () => {
  it('the pre-fix agent step delivered no skill tree; the owner adds it', async () => {
    const projectRoot = tempProject()
    // Faithful control: exactly what a local scaffold did before this owner
    // existed — write AGENTS.md and nothing under `.agents/`. Every assertion
    // in this file fails against that state, which is what makes them a
    // regression guard rather than a description of the new code.
    await ensureAgentsMd(projectRoot)
    expect(existsSync(join(projectRoot, 'AGENTS.md'))).toBe(true)
    expect(existsSync(join(projectRoot, '.agents'))).toBe(false)

    await ensureAgentSkills(projectRoot, { projectType: 'full-stack', framework: 'vue' })

    expect(
      readFileSync(join(projectRoot, AGENT_SKILLS_DIR, 'capability-first', 'SKILL.md'), 'utf8'),
    ).toBe(readFileSync(CANONICAL_SKILL, 'utf8'))
    expect(
      readFileSync(join(projectRoot, AGENT_SKILLS_DIR, 'molecule-packages', 'SKILL.md'), 'utf8'),
    ).toContain('vue/full-stack')
  })
})

describe('writeAgentSkillFiles — non-destructive by construction', () => {
  it('writes under .agents/skills and never overwrites a user-owned file', async () => {
    const projectRoot = tempProject()
    const userPath = join(projectRoot, AGENT_SKILLS_DIR, 'capability-first', 'SKILL.md')
    await mkdir(join(projectRoot, AGENT_SKILLS_DIR, 'capability-first'), { recursive: true })
    writeFileSync(userPath, 'my own edited skill\n')

    const result = await writeAgentSkillFiles(projectRoot, {
      'capability-first/SKILL.md': 'generated body\n',
      'molecule-packages/SKILL.md': 'generated catalog\n',
    })

    expect(readFileSync(userPath, 'utf8')).toBe('my own edited skill\n')
    expect(result.skipped).toEqual([join(AGENT_SKILLS_DIR, 'capability-first/SKILL.md')])
    expect(result.written).toEqual([join(AGENT_SKILLS_DIR, 'molecule-packages/SKILL.md')])
    expect(
      readFileSync(join(projectRoot, AGENT_SKILLS_DIR, 'molecule-packages', 'SKILL.md'), 'utf8'),
    ).toBe('generated catalog\n')
  })

  it('is idempotent: a second write creates nothing', async () => {
    const projectRoot = tempProject()
    const files = { 'capability-first/SKILL.md': 'body\n' }
    await writeAgentSkillFiles(projectRoot, files)
    const again = await writeAgentSkillFiles(projectRoot, files)
    expect(again.written).toEqual([])
    expect(again.skipped).toEqual([join(AGENT_SKILLS_DIR, 'capability-first/SKILL.md')])
  })

  it('skips instead of failing when `.agents` is a regular file', async () => {
    // Guidance never blocks a build: a broken `.agents` (a file, not a
    // directory) would make the write throw ENOTDIR and fail the scaffold.
    const projectRoot = tempProject()
    writeFileSync(join(projectRoot, '.agents'), 'not a directory\n')

    const result = await writeAgentSkillFiles(projectRoot, {
      'capability-first/SKILL.md': 'body\n',
    })

    expect(result.written).toEqual([])
    expect(result.skipped).toEqual([join(AGENT_SKILLS_DIR, 'capability-first/SKILL.md')])
    expect(readFileSync(join(projectRoot, '.agents'), 'utf8')).toBe('not a directory\n')
    // …and nothing links `.claude` at a regular file.
    expect(await ensureClaudeSkillsLink(projectRoot)).toBe('unavailable')
  })
})

describe('ensureClaudeSkillsLink', () => {
  it('links .claude at .agents so harness skills discovery sees the delivered files', async () => {
    const projectRoot = tempProject()
    // The real order: write the tree, then link it.
    await writeAgentSkillFiles(projectRoot, { 'capability-first/SKILL.md': 'through the link\n' })
    expect(await ensureClaudeSkillsLink(projectRoot)).toBe('linked')
    expect(lstatSync(join(projectRoot, '.claude')).isSymbolicLink()).toBe(true)
    expect(readlinkSync(join(projectRoot, '.claude'))).toBe('.agents')

    expect(
      await readFile(
        join(projectRoot, '.claude', 'skills', 'capability-first', 'SKILL.md'),
        'utf8',
      ),
    ).toBe('through the link\n')
  })

  it('never touches a .claude the user already has', async () => {
    const projectRoot = tempProject()
    await mkdir(join(projectRoot, '.claude', 'skills'), { recursive: true })
    expect(await ensureClaudeSkillsLink(projectRoot)).toBe('present')
    expect(lstatSync(join(projectRoot, '.claude')).isSymbolicLink()).toBe(false)
    expect(existsSync(join(projectRoot, '.claude', 'skills'))).toBe(true)
  })
})

describe('renderSkillIndex compact discovery', () => {
  it('lists delivered and user-added skill names compactly without a Markdown table', async () => {
    const { renderSkillIndex } = await import('../agent-skills.js')
    const projectRoot = tempProject()
    await ensureAgentSkills(projectRoot, { projectType: 'static', framework: 'none' })
    await mkdir(join(projectRoot, AGENT_SKILLS_DIR, 'release-notes'), { recursive: true })
    writeFileSync(
      join(projectRoot, AGENT_SKILLS_DIR, 'release-notes', 'SKILL.md'),
      '---\nname: release-notes\ndescription: Project release guide\n---\n',
    )
    const section = renderSkillIndex(projectRoot)
    expect(section).toContain('.agents/skills/<name>/SKILL.md')
    expect(section).toContain('`capability-first`')
    expect(section).toContain('`release-notes`')
    expect(section).not.toContain('| Skill |')
    expect(section).not.toContain('\u2014')
    expect(Buffer.byteLength(section, 'utf8')).toBeLessThan(350)
  })
})

describe('Stage 2 zero-examples precedence & historical recipe digests', () => {
  it('capability-first/SKILL.md prioritizes generated resource clients, installed bonds, and package contracts with zero em-dashes and zero retired example pointers', () => {
    const capabilitySkill = readFileSync(CANONICAL_SKILL, 'utf8')

    expect(capabilitySkill).toContain('src/resources/*.ts')
    expect(capabilitySkill).toContain('src/bonds/')
    expect(capabilitySkill).toContain('view: "contract"')
    expect(capabilitySkill).toContain('view: "types"')
    expect(capabilitySkill).toContain('read_package_doc')
    expect(capabilitySkill).toContain('read_molecule_doc')
    expect(capabilitySkill).not.toContain('find_example')
    expect(capabilitySkill).not.toContain('.agents/skills/examples/INDEX.md')
    expect(capabilitySkill).not.toContain('Reuse supplied examples directly')
    expect(capabilitySkill).not.toContain('\u2014')
  })

  it('stops generating retired default React recipes while safely pruning unmodified historical stock recipes by SHA-256 digest', async () => {
    const { symlinkSync } = await import('node:fs')
    const {
      HISTORICAL_STOCK_RECIPE_DIGESTS,
      isStockRetiredFrameworkRecipe,
      writeFrameworkRecipes,
    } = await import('../framework-recipes.js')
    const { readProjectCapabilityMap } = await import('../capability-map.js')
    const { formatGeneratedSource } = await import('../format.js')

    expect(Object.keys(HISTORICAL_STOCK_RECIPE_DIGESTS).sort()).toEqual([
      'PaginatedList.tsx',
      'StylingTokens.ts',
      'ValidatedForm.tsx',
    ])

    const reactDeps = {
      react: '19.3.1',
      '@molecule/app-react': '5.0.5',
      '@molecule/app-routing-react-router': '1.11.0',
      '@molecule/app-ui': '1.26.0',
      '@molecule/app-ui-react': '4.20.0',
      '@molecule/app-ui-tailwind': '1.9.1',
    }
    const declared = Object.keys(reactDeps).map((name) => ({ name, workspace: '' }))
    const registry = getRawRegistry()

    // 1. Fresh scaffold generates ZERO default standalone React recipes.
    const freshRoot = tempProject()
    writeFileSync(join(freshRoot, 'package.json'), JSON.stringify({ dependencies: reactDeps }))
    const delivered = await writeFrameworkRecipes(freshRoot, TEMPLATES_DIR, registry, declared)
    expect(delivered).toEqual([])
    expect(existsSync(join(freshRoot, 'recipes', 'PaginatedList.tsx'))).toBe(false)
    expect(existsSync(join(freshRoot, 'recipes', 'StylingTokens.ts'))).toBe(false)
    expect(existsSync(join(freshRoot, 'recipes', 'ValidatedForm.tsx'))).toBe(false)

    // 2. Historical stock copies are pruned even when templates dir is empty (post-deletion),
    //    while 1-char edits, renamed files, unknown versions, and symlinks are always preserved!
    const upgradeRoot = tempProject()
    const emptyTemplates = tempProject()
    const outsideDir = tempProject()
    writeFileSync(join(upgradeRoot, 'package.json'), JSON.stringify({ dependencies: reactDeps }))
    const outsideTarget = join(outsideDir, 'external-recipe.tsx')
    writeFileSync(outsideTarget, 'export const external = true\n')

    await mkdir(join(upgradeRoot, 'recipes'), { recursive: true })
    await mkdir(join(upgradeRoot, 'src', 'recipes'), { recursive: true })

    const paginatedTpl = join(TEMPLATES_DIR, 'recipes', 'react', 'PaginatedList.tsx.tpl')
    const stylingTpl = join(TEMPLATES_DIR, 'recipes', 'react', 'StylingTokens.ts.tpl')
    const validatedTpl = join(TEMPLATES_DIR, 'recipes', 'react', 'ValidatedForm.tsx.tpl')

    if (existsSync(paginatedTpl) && existsSync(stylingTpl) && existsSync(validatedTpl)) {
      const stockPaginated = await formatGeneratedSource(
        readFileSync(paginatedTpl, 'utf8'),
        join(upgradeRoot, 'recipes', 'PaginatedList.tsx'),
      )
      const stockStyling = await formatGeneratedSource(
        readFileSync(stylingTpl, 'utf8'),
        join(upgradeRoot, 'src', 'recipes', 'StylingTokens.ts'),
      )
      const editedValidated = `${await formatGeneratedSource(
        readFileSync(validatedTpl, 'utf8'),
        join(upgradeRoot, 'recipes', 'ValidatedForm.tsx'),
      )}// user edit\n`

      expect(isStockRetiredFrameworkRecipe('PaginatedList.tsx', stockPaginated)).toBe(true)
      expect(
        isStockRetiredFrameworkRecipe('PaginatedList.tsx', stockPaginated.replace(/\n/g, '\r\n')),
      ).toBe(true)
      expect(isStockRetiredFrameworkRecipe('MyPaginatedList.tsx', stockPaginated)).toBe(false)
      expect(isStockRetiredFrameworkRecipe('ValidatedForm.tsx', editedValidated)).toBe(false)

      // Pristine stock in recipes/ and src/recipes/
      writeFileSync(join(upgradeRoot, 'recipes', 'PaginatedList.tsx'), stockPaginated)
      writeFileSync(join(upgradeRoot, 'src', 'recipes', 'StylingTokens.ts'), stockStyling)
      // 1-char / small user edit
      writeFileSync(join(upgradeRoot, 'recipes', 'ValidatedForm.tsx'), editedValidated)
      // Renamed stock file (exact stock bytes, different filename -> MUST survive)
      writeFileSync(join(upgradeRoot, 'recipes', 'CustomPaginated.tsx'), stockPaginated)
      // Symlinked file inside recipes/ -> MUST survive and external target untouched
      symlinkSync(outsideTarget, join(upgradeRoot, 'recipes', 'LinkedRecipe.tsx'))

      await writeFrameworkRecipes(upgradeRoot, emptyTemplates, registry, declared)
      // Repeated upgrade is idempotent
      await writeFrameworkRecipes(upgradeRoot, emptyTemplates, registry, declared)

      expect(existsSync(join(upgradeRoot, 'recipes', 'PaginatedList.tsx'))).toBe(false)
      expect(existsSync(join(upgradeRoot, 'src', 'recipes'))).toBe(false)
      expect(existsSync(join(upgradeRoot, 'recipes', 'ValidatedForm.tsx'))).toBe(true)
      expect(existsSync(join(upgradeRoot, 'recipes', 'CustomPaginated.tsx'))).toBe(true)
      expect(existsSync(join(upgradeRoot, 'recipes', 'LinkedRecipe.tsx'))).toBe(true)
      expect(readFileSync(outsideTarget, 'utf8')).toBe('export const external = true\n')

      // capability-map lists ONLY existing real files on disk (never pruned stock recipes or symlinks)
      const capEntries = await readProjectCapabilityMap(upgradeRoot, registry, declared)
      const allListedRecipes = capEntries.flatMap((e) => e.recipeModules ?? [])
      expect(allListedRecipes).not.toContain('recipes/PaginatedList.tsx')
      expect(allListedRecipes).not.toContain('src/recipes/StylingTokens.ts')
      expect(allListedRecipes).not.toContain('recipes/LinkedRecipe.tsx')
      expect(allListedRecipes).toContain('recipes/ValidatedForm.tsx')
      expect(allListedRecipes).toContain('recipes/CustomPaginated.tsx')
    }
  })

  it('Wave 37 Phase 5: includes testing in retired project skill migration while preserving sibling files, edited skills, and symlinks', async () => {
    const { execFileSync } = await import('node:child_process')
    const { symlinkSync } = await import('node:fs')
    const {
      HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS,
      isStockRetiredProjectSkill,
      pruneRetiredProjectSkills,
      RETIRED_PROJECT_SKILL_NAMES,
    } = await import('../agent-skills.js')

    expect(RETIRED_PROJECT_SKILL_NAMES.has('testing')).toBe(true)
    expect(HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS.testing.size).toBeGreaterThan(0)

    // Load a real historical stock testing/SKILL.md from mlcl git history when full history is present.
    let stockTesting = ''
    try {
      stockTesting = execFileSync('git', ['show', 'e3ae61e0:.agents/skills/testing/SKILL.md'], {
        cwd: MLCL_ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
    } catch (_error) {
      // Shallow clones may lack historical commits; skip only the git-loaded digest assertions.
    }
    if (!stockTesting) return
    expect(isStockRetiredProjectSkill('testing', stockTesting)).toBe(true)
    expect(isStockRetiredProjectSkill('testing', stockTesting.replace(/\n/g, '\r\n'))).toBe(true)
    expect(isStockRetiredProjectSkill('testing', `${stockTesting}\n# user custom note\n`)).toBe(
      false,
    )

    // 1. Stock testing/SKILL.md alongside a user sibling file: deletes ONLY SKILL.md, keeps sibling file!
    const withSibling = tempProject()
    const siblingDir = join(withSibling, AGENT_SKILLS_DIR, 'testing')
    await mkdir(siblingDir, { recursive: true })
    writeFileSync(join(siblingDir, 'SKILL.md'), stockTesting)
    writeFileSync(join(siblingDir, 'helper.mjs'), 'export const keepMe = true\n')

    const siblingRes = await pruneRetiredProjectSkills(withSibling)
    expect(siblingRes.removed).toContain(join(AGENT_SKILLS_DIR, 'testing', 'SKILL.md'))
    expect(existsSync(join(siblingDir, 'SKILL.md'))).toBe(false)
    expect(existsSync(join(siblingDir, 'helper.mjs'))).toBe(true)

    // 2. Stock testing/SKILL.md alone: removes SKILL.md and empty directory cleanly.
    const stockOnly = tempProject()
    const stockOnlyDir = join(stockOnly, AGENT_SKILLS_DIR, 'testing')
    await mkdir(stockOnlyDir, { recursive: true })
    writeFileSync(join(stockOnlyDir, 'SKILL.md'), stockTesting)
    const stockOnlyRes = await pruneRetiredProjectSkills(stockOnly)
    expect(stockOnlyRes.removed).toContain(join(AGENT_SKILLS_DIR, 'testing', 'SKILL.md'))
    expect(existsSync(stockOnlyDir)).toBe(false)

    // 3. User-edited testing/SKILL.md is strictly preserved.
    const editedProject = tempProject()
    const editedDir = join(editedProject, AGENT_SKILLS_DIR, 'testing')
    await mkdir(editedDir, { recursive: true })
    const customBody = `${stockTesting}\nCustom team rule.\n`
    writeFileSync(join(editedDir, 'SKILL.md'), customBody)
    const editedRes = await pruneRetiredProjectSkills(editedProject)
    expect(editedRes.removed).toEqual([])
    expect(editedRes.preserved).toContain(join(AGENT_SKILLS_DIR, 'testing', 'SKILL.md'))
    expect(readFileSync(join(editedDir, 'SKILL.md'), 'utf8')).toBe(customBody)

    // 4. Symlinked testing/SKILL.md is strictly preserved.
    const symlinkProject = tempProject()
    const outsideDir = tempProject()
    const outsideFile = join(outsideDir, 'SKILL.md')
    writeFileSync(outsideFile, stockTesting)
    const linkDir = join(symlinkProject, AGENT_SKILLS_DIR, 'testing')
    await mkdir(linkDir, { recursive: true })
    symlinkSync(outsideFile, join(linkDir, 'SKILL.md'))
    const linkRes = await pruneRetiredProjectSkills(symlinkProject)
    expect(linkRes.removed).toEqual([])
    expect(linkRes.preserved).toContain(join(AGENT_SKILLS_DIR, 'testing', 'SKILL.md'))
    expect(existsSync(outsideFile)).toBe(true)
  })
})
