/**
 * The project skills (how a Molecule project's own code is written) reach every scaffolded
 * project that they describe, and only those: `mlcl setup` never installs them into a harness,
 * where they would apply to codebases Molecule did not create. The Molecule harness's sandbox
 * delivers the same files (molecule-dev's agents-dir-template tests hold it to them).
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS,
  isStockRetiredProjectSkill,
  loadProjectSkills,
  loadSetupSkills,
  PROJECT_SKILL_SCOPE,
  PROJECT_SKILLS_DIR,
  pruneRetiredProjectSkills,
  renderSkillIndex,
  RETIRED_PROJECT_SKILL_NAMES,
} from '../agent-skills.js'
import { ensureAgentSkills } from '../scaffold.js'

const MLCL = join(import.meta.dirname, '..', '..', '..')
const TEMPLATES = join(MLCL, 'templates')
const names = (files: Record<string, string>): string[] =>
  Object.keys(files)
    .map((path) => path.replace('/SKILL.md', ''))
    .sort()

const temps: string[] = []
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true })
})
const temp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-project-skills-'))
  temps.push(dir)
  return dir
}

describe('loadProjectSkills', () => {
  it('gives a full-stack React project only the three active project skills', () => {
    expect(
      names(loadProjectSkills(TEMPLATES, { projectType: 'full-stack', framework: 'react' })),
    ).toEqual(['database', 'fix-build', 'security'])
  })

  it('points an API-only project at src/, leaving routes and package names alone', () => {
    const files = loadProjectSkills(TEMPLATES, { projectType: 'api' })
    expect(names(files)).toEqual(['database', 'fix-build', 'security'])
    expect(files['database/SKILL.md']).toContain('@molecule/api-database')
    expect(files['database/SKILL.md']).not.toMatch(/(^|[^/\w.-])api\/src\//)
  })

  it('gives an app-only project only fix-build and security', () => {
    const files = loadProjectSkills(TEMPLATES, { projectType: 'app', framework: 'vue' })
    expect(names(files)).toEqual(['fix-build', 'security'])
  })

  it('gives a static Node HTML site static-appropriate security guidance', () => {
    const files = loadProjectSkills(TEMPLATES, { projectType: 'static', framework: 'none' })
    expect(names(files)).toEqual(['fix-build', 'security'])
    expect(files['security/SKILL.md']).toContain('escapeHtml')
    expect(files['security/SKILL.md']).not.toContain('dangerouslySetInnerHTML')
  })

  it('gives a status page none: the skills describe the API and app layout it does not have', () => {
    expect(loadProjectSkills(TEMPLATES, { projectType: 'status-page-edge' })).toEqual({})
  })

  it('scopes every active authored skill, and authors every scoped one', () => {
    const authored = readdirSync(join(TEMPLATES, PROJECT_SKILLS_DIR))
      .filter((name) => !RETIRED_PROJECT_SKILL_NAMES.has(name))
      .sort()
    expect(Object.keys(PROJECT_SKILL_SCOPE).sort()).toEqual(['database', 'fix-build', 'security'])
    expect(Object.keys(PROJECT_SKILL_SCOPE).sort()).toEqual(authored)
  })

  it('refuses a skill directory with no scope entry', () => {
    const root = temp()
    mkdirSync(join(root, PROJECT_SKILLS_DIR, 'unscoped'), { recursive: true })
    writeFileSync(
      join(root, PROJECT_SKILLS_DIR, 'unscoped', 'SKILL.md'),
      '---\nname: unscoped\n---\n',
    )
    expect(() => loadProjectSkills(root, { projectType: 'full-stack' })).toThrow(
      'project skill "unscoped" has no PROJECT_SKILL_SCOPE entry',
    )
  })

  it('is never installed into a harness by mlcl setup', () => {
    const setup = names(loadSetupSkills(TEMPLATES))
    for (const name of Object.keys(PROJECT_SKILL_SCOPE)) expect(setup).not.toContain(name)
  })

  it('fix-build skill aligns with ClassMap styling rules, points to package contracts instead of retired skills, and has zero em-dashes', () => {
    const fixBuild = readFileSync(
      join(TEMPLATES, PROJECT_SKILLS_DIR, 'fix-build', 'SKILL.md'),
      'utf8',
    )
    expect(fixBuild).toContain('cm.cornerRadius(')
    expect(fixBuild).toContain('read_package_doc')
    expect(fixBuild).not.toContain("use the raw `'rounded-md'`")
    expect(fixBuild).not.toContain('bond-system skill')
    expect(fixBuild).not.toContain('styling skill')
    expect(fixBuild).not.toContain('\u2014')
  })

  it('prunes unmodified historical retired skills on upgrade while preserving 1-char edits, custom same-name skills, unknown versions, and symlinks', async () => {
    const { symlinkSync } = await import('node:fs')
    expect(Object.keys(HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS).sort()).toEqual([
      'api-patterns',
      'app-patterns',
      'auth',
      'bond-system',
      'i18n',
      'styling',
      'testing',
    ])
    for (const retiredName of RETIRED_PROJECT_SKILL_NAMES) {
      expect(HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS[retiredName]?.size ?? 0).toBeGreaterThan(0)
    }

    const root = temp()
    const outside = temp()
    const outsideFile = join(outside, 'external-skill.md')
    writeFileSync(outsideFile, '# External skill outside root\n')

    // Pristine stock retired skill (loaded via git show if deleted later, or current file if present).
    const stockPath = join(TEMPLATES, PROJECT_SKILLS_DIR, 'bond-system', 'SKILL.md')
    const stockBond = existsSync(stockPath) ? readFileSync(stockPath, 'utf8') : ''
    if (stockBond) {
      expect(isStockRetiredProjectSkill('bond-system', stockBond)).toBe(true)
      expect(isStockRetiredProjectSkill('bond-system', stockBond.replace(/\n/g, '\r\n'))).toBe(true)
      expect(isStockRetiredProjectSkill('bond-system', `${stockBond} `)).toBe(false)
      expect(isStockRetiredProjectSkill('styling', stockBond)).toBe(false)

      // 1. Pristine stock copy -> removed cleanly on upgrade
      mkdirSync(join(root, '.agents', 'skills', 'bond-system'), { recursive: true })
      writeFileSync(join(root, '.agents', 'skills', 'bond-system', 'SKILL.md'), stockBond)

      // 2. 1-character edited retired skill -> preserved
      const stockAuthPath = join(TEMPLATES, PROJECT_SKILLS_DIR, 'auth', 'SKILL.md')
      if (existsSync(stockAuthPath)) {
        const editedAuth = `${readFileSync(stockAuthPath, 'utf8')}!`
        mkdirSync(join(root, '.agents', 'skills', 'auth'), { recursive: true })
        writeFileSync(join(root, '.agents', 'skills', 'auth', 'SKILL.md'), editedAuth)
      }
    }

    // 3. Custom same-name skill -> preserved
    mkdirSync(join(root, '.agents', 'skills', 'styling'), { recursive: true })
    writeFileSync(
      join(root, '.agents', 'skills', 'styling', 'SKILL.md'),
      '---\nname: styling\ndescription: Custom company styling guide\n---\n',
    )

    // 4. Unknown historical version -> preserved
    mkdirSync(join(root, '.agents', 'skills', 'i18n'), { recursive: true })
    writeFileSync(
      join(root, '.agents', 'skills', 'i18n', 'SKILL.md'),
      '---\nname: i18n\ndescription: Unknown historical snapshot\n---\nCustom body\n',
    )

    // 5. Symlink pointing outside project root -> preserved and target untouched
    mkdirSync(join(root, '.agents', 'skills', 'api-patterns'), { recursive: true })
    symlinkSync(outsideFile, join(root, '.agents', 'skills', 'api-patterns', 'SKILL.md'))

    const first = await pruneRetiredProjectSkills(root)
    if (stockBond) {
      expect(first.removed).toContain('.agents/skills/bond-system/SKILL.md')
      expect(existsSync(join(root, '.agents', 'skills', 'bond-system'))).toBe(false)
      expect(existsSync(join(root, '.agents', 'skills', 'auth', 'SKILL.md'))).toBe(true)
    }
    expect(existsSync(join(root, '.agents', 'skills', 'styling', 'SKILL.md'))).toBe(true)
    expect(existsSync(join(root, '.agents', 'skills', 'i18n', 'SKILL.md'))).toBe(true)
    expect(existsSync(join(root, '.agents', 'skills', 'api-patterns', 'SKILL.md'))).toBe(true)
    expect(readFileSync(outsideFile, 'utf8')).toBe('# External skill outside root\n')

    // 6. Repeated upgrade is idempotent and delivers only the 3 active project skills
    await ensureAgentSkills(root, { projectType: 'full-stack', framework: 'react' })
    await ensureAgentSkills(root, { projectType: 'full-stack', framework: 'react' })
    expect(existsSync(join(root, '.agents', 'skills', 'database', 'SKILL.md'))).toBe(true)
    expect(existsSync(join(root, '.agents', 'skills', 'fix-build', 'SKILL.md'))).toBe(true)
    expect(existsSync(join(root, '.agents', 'skills', 'security', 'SKILL.md'))).toBe(true)
    expect(existsSync(join(root, '.agents', 'skills', 'bond-system', 'SKILL.md'))).toBe(false)
    expect(existsSync(join(root, '.agents', 'skills', 'app-patterns', 'SKILL.md'))).toBe(false)
  })
})

describe('the commands the project guidance names', () => {
  it('are real mlcl commands', () => {
    const texts = [
      readFileSync(join(TEMPLATES, 'shared', 'AGENTS.md.tpl'), 'utf8'),
      ...Object.keys(PROJECT_SKILL_SCOPE).map((name) =>
        readFileSync(join(TEMPLATES, PROJECT_SKILLS_DIR, name, 'SKILL.md'), 'utf8'),
      ),
    ]
    const commands = new Set(
      texts.flatMap((text) => [...text.matchAll(/npx mlcl ([a-z][\w-]*)/g)].map((m) => m[1])),
    )
    expect(commands.size).toBeGreaterThan(0)
    for (const command of commands) {
      const file = join(MLCL, 'src', 'commands', `${command}.ts`)
      const topicDir = join(MLCL, 'src', 'commands', command)
      const hasTopic =
        existsSync(topicDir) && readdirSync(topicDir).some((entry) => entry.endsWith('.ts'))
      expect(existsSync(file) || hasTopic, `npx mlcl ${command}`).toBe(true)
    }
  })
})

describe('renderSkillIndex', () => {
  it('lists the compact skill directory convention and skill names on disk, including user-added skills and no corpus', () => {
    const root = temp()
    const skill = (name: string, description: string): void => {
      mkdirSync(join(root, '.agents', 'skills', name), { recursive: true })
      writeFileSync(
        join(root, '.agents', 'skills', name, 'SKILL.md'),
        `---\nname: ${name}\ndescription: ${description}\n---\n\nBody\n`,
      )
    }
    skill('database', 'Queries | migrations')
    skill('custom-workflow', 'Team deployment guide')
    skill('examples', 'a corpus')
    const index = renderSkillIndex(root)
    expect(index).toMatch(/^## Skills\n/)
    expect(index).toContain('.agents/skills/<name>/SKILL.md')
    expect(index).toContain('`custom-workflow`')
    expect(index).toContain('`database`')
    expect(index).not.toContain('| Skill |')
    expect(index).not.toContain('examples')
    expect(Buffer.byteLength(index, 'utf8')).toBeLessThan(300)
  })

  it('is empty for a project with no skills', () => {
    expect(renderSkillIndex(temp())).toBe('')
  })
})
