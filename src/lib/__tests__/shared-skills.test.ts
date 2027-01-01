/**
 * The shared skill workflow is authored ONCE and delivered through two loading
 * paths, so these tests guard the source and the copies — not the prose.
 *
 *   - canonical: `templates/.agents/skills/<name>/SKILL.md` — read at scaffold
 *     time by molecule-dev and written into every sandbox
 *     (`loadTemplateSkills`); the sandbox is where a weak executor decides
 *     whether to hand-roll a capability or reuse a package.
 *   - copies: this repo's own `.agents/skills`, for agents working on mlcl. The
 *     Claude Code plugin is installed machine-wide, like `mlcl setup`, so it ships
 *     the host-only skills alone (`loadSetupSkills`).
 *
 * A copy edited on its own is the drift this file fails on.
 *
 * @module
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const SKILLS_ROOT = join(MLCL_ROOT, 'templates', '.agents', 'skills')

/** Directories beside the shared skills that are corpora, not skills. */
const RESERVED = new Set(['patterns', 'examples'])

/** The host copies every shared skill must have (see scripts/sync-shared-skills.mjs). */
const HOST_COPY_TEMPLATES = [
  (name: string): string => join(MLCL_ROOT, '.agents', 'skills', name, 'SKILL.md'),
]

/** The Claude Code plugin's skills directory. */
const PLUGIN_SKILLS = join(
  MLCL_ROOT,
  'integrations',
  'claude-code',
  'plugins',
  'molecule',
  'skills',
)

/** Skill directories authored in the canonical tree. */
function sharedSkillNames(): string[] {
  return readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !RESERVED.has(entry.name))
    .filter((entry) => existsSync(join(SKILLS_ROOT, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
}

function frontmatter(markdown: string): string {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return match?.[1] ?? ''
}

describe('shared skills — one authored source, host copies in lockstep', () => {
  const names = sharedSkillNames()

  it('authors at least the capability-first workflow', () => {
    expect(names).toContain('capability-first')
  })

  it('stays out of the machine-wide plugin', () => {
    // A project skill installed for every project points at files only a Molecule project has, and it
    // matched every request beside extend-with-packages.
    for (const name of names) expect(existsSync(join(PLUGIN_SKILLS, name))).toBe(false)
  })

  for (const name of names) {
    const canonical = readFileSync(join(SKILLS_ROOT, name, 'SKILL.md'), 'utf8')

    describe(name, () => {
      it('has frontmatter a harness can index without loading the body', () => {
        const fm = frontmatter(canonical)
        // Discovery matches the directory name, so a mismatched `name:` means
        // the skill is listed under one name and described under another.
        expect(fm).toMatch(new RegExp(`^name: ${name}$`, 'm'))
        const description = fm.match(/^description: (.+)$/m)?.[1]?.trim() ?? ''
        expect(description.length, 'a description is what makes it discoverable').toBeGreaterThan(
          40,
        )
        // Harness frontmatter is loaded for every session; an essay there costs
        // context in every project. Claude Code's skill description cap is 1024.
        expect(description.length).toBeLessThan(1024)
        expect(description, 'one line only').not.toContain('\n')
      })

      it('keeps the sandbox-safe boundary — no VM, credential or release steps', () => {
        // This file ships into a user's project sandbox and is read by an
        // executing agent. A coarse net over the internal-only words, not a
        // proof: anything shaped like our own operations belongs in a host-only
        // doc, never here.
        for (const leak of [
          'flyctl',
          '/home/l/',
          'molecule-dev/api',
          'NPM_TOKEN',
          '.env.flagship',
          'production API',
        ]) {
          expect(canonical, `"${leak}" must not reach an end-user sandbox`).not.toContain(leak)
        }
      })

      it('state the reuse order, not just "prefer packages"', () => {
        // The order IS the guidance: a rule that only says "prefer a package"
        // leaves the model free to copy one, fork one, or invent a package for
        // a one-off helper.
        const headings = ['Inspect', 'Reuse', 'Adapt', 'Create']
        const positions = headings.map((h) => canonical.search(new RegExp(`## \\d\\. ${h}`)))
        for (const [i, pos] of positions.entries()) {
          expect(pos, `the order names step ${headings[i]}`).toBeGreaterThan(-1)
        }
        expect(positions).toEqual([...positions].sort((a, b) => a - b))
        expect(canonical).toMatch(/Counterexamples/)
        expect(canonical).toMatch(/composition root/i)
      })

      for (const pathFor of HOST_COPY_TEMPLATES) {
        const copy = pathFor(name)
        const relative = copy.slice(MLCL_ROOT.length + 1)
        it(`host copy is byte-identical: ${relative}`, () => {
          expect(
            existsSync(copy),
            `${relative} is missing — run node scripts/sync-shared-skills.mjs`,
          ).toBe(true)
          expect(
            readFileSync(copy, 'utf8'),
            `${relative} drifted from the canonical skill — run node scripts/sync-shared-skills.mjs`,
          ).toBe(canonical)
        })
      }
    })
  }
})

describe('host-only skills — authored in templates/host-skills, copied into the plugin', () => {
  const HOST_ROOT = join(MLCL_ROOT, 'templates', 'host-skills')
  const names = readdirSync(HOST_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(HOST_ROOT, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)

  it('authors the start-an-app and extend-a-project skills `mlcl setup` installs', () => {
    expect(names.sort()).toEqual(['build-with-molecule', 'extend-with-packages'])
  })

  it('never shadows a scaffold-delivered skill name', () => {
    // A name in both trees would be installed twice under one name with two bodies.
    for (const name of names) expect(sharedSkillNames()).not.toContain(name)
  })

  for (const name of names) {
    const canonical = readFileSync(join(HOST_ROOT, name, 'SKILL.md'), 'utf8')
    it(`${name}: frontmatter names the directory and carries a one-line description`, () => {
      const fm = frontmatter(canonical)
      expect(fm).toMatch(new RegExp(`^name: ${name}$`, 'm'))
      const description = fm.match(/^description: (.+)$/m)?.[1]?.trim() ?? ''
      expect(description.length).toBeGreaterThan(40)
      expect(description.length).toBeLessThan(1024)
    })
    it(`${name}: the plugin copy is byte-identical`, () => {
      const copy = join(PLUGIN_SKILLS, name, 'SKILL.md')
      expect(existsSync(copy), 'run node scripts/sync-shared-skills.mjs').toBe(true)
      expect(readFileSync(copy, 'utf8'), 'run node scripts/sync-shared-skills.mjs').toBe(canonical)
    })
  }
})

describe('command skills — authored in templates/command-skills, copied into the plugin and MCP assets', () => {
  const COMMAND_ROOT = join(MLCL_ROOT, 'templates', 'command-skills')
  const HOST_ROOT = join(MLCL_ROOT, 'templates', 'host-skills')
  const hostNames = readdirSync(HOST_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(HOST_ROOT, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
  const names = readdirSync(COMMAND_ROOT, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(COMMAND_ROOT, entry.name, 'SKILL.md')),
    )
    .map((entry) => entry.name)

  it('authors the explicit-invocation molecule-upgrade command skill', () => {
    expect(names.sort()).toEqual(['molecule-upgrade'])
  })

  it('never shadows a shared or host skill name', () => {
    for (const name of names) {
      expect(sharedSkillNames()).not.toContain(name)
      expect(hostNames).not.toContain(name)
    }
  })

  for (const name of names) {
    const canonical = readFileSync(join(COMMAND_ROOT, name, 'SKILL.md'), 'utf8')
    it(`${name}: frontmatter disables automatic model invocation and describes the command`, () => {
      const fm = frontmatter(canonical)
      expect(fm).toMatch(new RegExp(`^name: ${name}$`, 'm'))
      expect(fm).toMatch(/^disable-model-invocation:\s*true$/m)
      const description = fm.match(/^description: (.+)$/m)?.[1]?.trim() ?? ''
      expect(description.length).toBeGreaterThan(40)
      expect(description.length).toBeLessThan(1024)
    })
    it(`${name}: stays sandbox-safe and names real mlcl commands`, () => {
      for (const leak of [
        'flyctl',
        '/home/l/',
        'molecule-dev/api',
        'NPM_TOKEN',
        '.env.flagship',
        'production API',
      ]) {
        expect(canonical).not.toContain(leak)
      }
      const commands = new Set([...canonical.matchAll(/npx mlcl ([a-z][\w-]*)/g)].map((m) => m[1]!))
      expect(commands.size).toBeGreaterThan(0)
      for (const command of commands) {
        const file = join(MLCL_ROOT, 'src', 'commands', `${command}.ts`)
        const topicDir = join(MLCL_ROOT, 'src', 'commands', command)
        const hasTopic =
          existsSync(topicDir) && readdirSync(topicDir).some((entry) => entry.endsWith('.ts'))
        expect(existsSync(file) || hasTopic, `npx mlcl ${command}`).toBe(true)
      }
    })
    it(`${name}: plugin copy and MCP prompt asset are byte-identical`, () => {
      const pluginCopy = join(PLUGIN_SKILLS, name, 'SKILL.md')
      expect(existsSync(pluginCopy), 'run node scripts/sync-shared-skills.mjs').toBe(true)
      expect(readFileSync(pluginCopy, 'utf8'), 'run node scripts/sync-shared-skills.mjs').toBe(
        canonical,
      )
      if (name === 'molecule-upgrade') {
        const mcpCopy = join(MLCL_ROOT, 'mcp', 'assets', 'upgrade-prompt.md')
        expect(existsSync(mcpCopy), 'run node scripts/sync-shared-skills.mjs').toBe(true)
        expect(readFileSync(mcpCopy, 'utf8'), 'run node scripts/sync-shared-skills.mjs').toBe(
          canonical,
        )
      }
    })
  }
})

describe('shared agent conventions asset — one authored source, MCP asset in lockstep', () => {
  it('mcp/assets/conventions.md is byte-identical to templates/shared/agent-init-section.md.tpl', () => {
    const source = join(MLCL_ROOT, 'templates', 'shared', 'agent-init-section.md.tpl')
    const copy = join(MLCL_ROOT, 'mcp', 'assets', 'conventions.md')
    expect(existsSync(source)).toBe(true)
    expect(existsSync(copy), 'run node scripts/sync-shared-skills.mjs').toBe(true)
    expect(readFileSync(copy, 'utf8'), 'run node scripts/sync-shared-skills.mjs').toBe(
      readFileSync(source, 'utf8'),
    )
  })
})
