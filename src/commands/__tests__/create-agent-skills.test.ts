/**
 * A project scaffolded on a developer's machine must carry the same agent
 * guidance a molecule-dev sandbox project carries: the canonical shared skills
 * and the framework-scoped `@molecule` package catalog.
 *
 * These drive the REAL oclif command against a temp directory — the flagship
 * `--template` fast path, a custom Vue full-stack build, and an api-only build —
 * so a loader that is never called, a catalog scoped to the wrong stack, or a
 * write that clobbers a user file fails here. The MCP `scaffold_project` tool is
 * a thin argument builder over this same command (`mlcl/mcp/src/server.ts`), so
 * it inherits the delivery; the last case pins that delegation shape.
 *
 * `--skip-install` keeps npm out of it; the scaffold itself writes files only.
 *
 * @module
 */

import { existsSync, lstatSync, readFileSync, readlinkSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CAPABILITY_MAP_PATH } from '../../lib/capability-map.js'
import Create from '../create.js'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const CANONICAL_SKILL = join(
  MLCL_ROOT,
  'templates',
  '.agents',
  'skills',
  'capability-first',
  'SKILL.md',
)
const MCP_SERVER = join(MLCL_ROOT, 'mcp', 'src', 'server.ts')

let dir: string
let prevCwd: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mlcl-create-agent-skills-'))
  prevCwd = process.cwd()
  process.chdir(dir)
})

afterEach(async () => {
  process.chdir(prevCwd)
  await rm(dir, { recursive: true, force: true })
})

/** Run the real command with its progress output captured instead of printed. */
async function runCreate(argv: string[]): Promise<string> {
  const config = await Config.load(MLCL_ROOT)
  const cmd = new Create(argv, config)
  let output = ''
  vi.spyOn(cmd, 'log').mockImplementation((input) => {
    output += `${String(input ?? '')}\n`
  })
  vi.spyOn(cmd, 'warn').mockImplementation((input) => input)
  await cmd.run()
  return output
}

function readSkill(projectRoot: string, relative: string): string {
  return readFileSync(join(projectRoot, '.agents', 'skills', relative), 'utf8')
}

describe('mlcl create delivers the shared skills and package catalog', () => {
  it('does it for a flagship --template scaffold', async () => {
    await runCreate(['proj', '--template', 'blog', '--skip-install'])
    const projectRoot = join(dir, 'proj')

    // The authored workflow, byte-for-byte — not a summary or a keyword list.
    expect(readSkill(projectRoot, 'capability-first/SKILL.md')).toBe(
      readFileSync(CANONICAL_SKILL, 'utf8'),
    )

    const catalog = readSkill(projectRoot, 'molecule-packages/SKILL.md')
    // `blog` is a React full-stack template, so its catalog is react-scoped and
    // carries both stacks.
    expect(catalog).toMatch(/^# @molecule\/\* packages — react\/full-stack$/m)
    expect(catalog).toContain('`@molecule/api-database`')
    expect(catalog).toContain('@molecule/app-')

    // The corpora are not skills and must not be indexed as such.
    expect(existsSync(join(projectRoot, '.agents', 'skills', 'examples'))).toBe(false)
    expect(existsSync(join(projectRoot, '.agents', 'skills', 'patterns'))).toBe(false)

    // Claude Code discovers project skills from `.claude/skills`.
    expect(lstatSync(join(projectRoot, '.claude')).isSymbolicLink()).toBe(true)
    expect(readlinkSync(join(projectRoot, '.claude'))).toBe('.agents')
    expect(
      readFileSync(join(projectRoot, '.claude', 'skills', 'capability-first', 'SKILL.md'), 'utf8'),
    ).toBe(readFileSync(CANONICAL_SKILL, 'utf8'))

    // Both harnesses see the compact skill directory convention and capability map link in AGENTS.md.
    const agents = readFileSync(join(projectRoot, 'AGENTS.md'), 'utf8')
    expect(agents).toContain('.agents/skills/<name>/SKILL.md')
    expect(agents).toContain('`capability-first`')
    expect(agents).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(Buffer.byteLength(agents, 'utf8')).toBeLessThanOrEqual(3_500)
    expect(agents).not.toContain('\u2014')
    const map = readFileSync(join(projectRoot, CAPABILITY_MAP_PATH), 'utf8')
    expect(Buffer.byteLength(map, 'utf8')).toBeLessThanOrEqual(8_000)
    expect(map).not.toContain('\u2014')
    expect(map).toContain('`@molecule/app-auth`')
    expect(map).toContain('`@molecule/app-http`')
    expect(map).toContain('Wired bond: `app/src/bonds/auth-default.ts`')
    expect(map).toContain("read_package_doc({ name: '@molecule/app-auth', symbols:")
    expect(map).toContain("read_package_doc({ name: '@molecule/app-http', symbols:")

    // A copied flagship bond gets the same compact header pointing at local config and contract.
    const authBond = readFileSync(join(projectRoot, 'app/src/bonds/auth-default.ts'), 'utf8')
    expect(authBond).toContain('Declared capability: @molecule/app-auth')
    expect(authBond).toContain('Local config: authConfig (../config.js).')
    expect(authBond).toContain("read_package_doc({ name: '@molecule/app-auth' })")
  })

  it('does it for a custom Vue full-stack scaffold', async () => {
    await runCreate([
      'proj',
      '--type',
      'full-stack',
      '--framework',
      'vue',
      '--packages',
      '@molecule/api-database-postgresql,@molecule/api-resource-user,@molecule/app-vue',
      '--skip-install',
      '--no-interactive',
    ])
    const projectRoot = join(dir, 'proj')

    expect(readSkill(projectRoot, 'capability-first/SKILL.md')).toBe(
      readFileSync(CANONICAL_SKILL, 'utf8'),
    )
    const catalog = readSkill(projectRoot, 'molecule-packages/SKILL.md')
    expect(catalog).toMatch(/^# @molecule\/\* packages — vue\/full-stack$/m)
    expect(catalog).toContain('`@molecule/app-vue`')
    expect(catalog).not.toContain('@molecule/app-oauth-logos-react')
    const agents = readFileSync(join(projectRoot, 'AGENTS.md'), 'utf8')
    expect(agents).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(Buffer.byteLength(agents, 'utf8')).toBeLessThanOrEqual(3_500)
    const map = readFileSync(join(projectRoot, CAPABILITY_MAP_PATH), 'utf8')
    expect(Buffer.byteLength(map, 'utf8')).toBeLessThanOrEqual(8_000)
    expect(map).not.toContain('\u2014')
    expect(map).toContain('`@molecule/app-auth`')
    expect(map).toContain('`@molecule/app-http`')
    expect(map).toContain('Wired bond: `app/src/bonds/auth-default.ts`')
    expect(map).toMatch(/(?:Binding:|bind:) `@molecule\/app-vue`/)
    expect(map).toContain('`useAuth`')
    expect(map).not.toContain('@molecule/app-react')
    for (const match of map.matchAll(/Wired bond: `([^`]+)`/g)) {
      expect(existsSync(join(projectRoot, match[1]!)), match[1]).toBe(true)
    }
  })

  it('names the actual app/ HTTP bond in a static scaffold', async () => {
    await runCreate([
      'proj',
      '--type',
      'static',
      '--framework',
      'react',
      '--packages',
      '@molecule/app-http',
      '--skip-install',
      '--no-interactive',
    ])
    const projectRoot = join(dir, 'proj')
    const bond = join(projectRoot, 'app/src/bonds/http-default.ts')
    expect(readFileSync(bond, 'utf8')).toContain('setClient')
    const map = readFileSync(join(projectRoot, CAPABILITY_MAP_PATH), 'utf8')
    expect(map).toContain('Wired bond: `app/src/bonds/http-default.ts`')
    expect(map).toContain('Configure in `app/src/config.ts`')
  })

  it('scopes an api-only scaffold to backend packages', async () => {
    const output = await runCreate([
      'proj',
      '--type',
      'api',
      '--packages',
      '@molecule/api-database-postgresql,@molecule/api-resource-user',
      '--skip-install',
      '--no-interactive',
      '--json',
    ])
    const projectRoot = join(dir, 'proj')

    expect(existsSync(join(projectRoot, '.agents', 'skills', 'capability-first', 'SKILL.md'))).toBe(
      true,
    )
    const catalog = readSkill(projectRoot, 'molecule-packages/SKILL.md')
    expect(catalog).toMatch(/^# @molecule\/\* packages — express\/api$/m)
    expect(catalog).toContain('`@molecule/api-database`')
    expect(catalog).not.toContain('`@molecule/app-')
    const agents = readFileSync(join(projectRoot, 'AGENTS.md'), 'utf8')
    expect(agents).toContain(`(${CAPABILITY_MAP_PATH})`)
    expect(Buffer.byteLength(agents, 'utf8')).toBeLessThanOrEqual(3_500)
    const map = readFileSync(join(projectRoot, CAPABILITY_MAP_PATH), 'utf8')
    expect(map).not.toContain('@molecule/app-auth')
    expect(map).not.toContain('@molecule/app-http')
    // The result's map lists the named packages that declare configuration, and no frontend ones.
    const result = JSON.parse(output) as {
      capabilityMap?: Array<{ name: string; configuration: string[] }>
    }
    const names = result.capabilityMap?.map((entry) => entry.name) ?? []
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter((name) => !name.startsWith('@molecule/api-'))).toEqual([])
    const user = result.capabilityMap?.find((entry) => entry.name === '@molecule/api-resource-user')
    expect(user?.configuration.join('\n')).toContain('getPublicProfiles')
    expect(agents).toMatch(/^## Declared capability map$/m)
    expect(map).toContain('getPublicProfiles')
  })

  // r18 eval (2026-11-24): the map was 30 KB of a 34 KB result for a three-package stack. The result now carries the entries of the packages the caller named.
  it("lists only the named packages in a custom stack's --json map; the reference has them all", async () => {
    const output = await runCreate([
      'proj',
      '--type',
      'full-stack',
      '--framework',
      'react',
      '--packages',
      '@molecule/api-resource-user,@molecule/api-database-sqlite,@molecule/app-auth',
      '--skip-install',
      '--no-interactive',
      '--json',
    ])
    const result = JSON.parse(output) as { capabilityMap?: Array<{ name: string }> }
    expect(result.capabilityMap?.map((entry) => entry.name)).toEqual([
      '@molecule/api-resource-user',
      '@molecule/app-auth',
    ])
    const map = readFileSync(join(dir, 'proj', CAPABILITY_MAP_PATH), 'utf8')
    expect(map).toContain('`@molecule/app-http`')
    expect(map).toContain('@molecule/app-state')
  })

  it('leaves a user-owned skill untouched when scaffolding over it', async () => {
    await runCreate(['proj', '--template', 'blog', '--skip-install'])
    const projectRoot = join(dir, 'proj')
    const skillPath = join(projectRoot, '.agents', 'skills', 'capability-first', 'SKILL.md')
    const edited = `${readFileSync(skillPath, 'utf8')}\n<!-- tuned for this project -->\n`
    const { writeFileSync } = await import('node:fs')
    writeFileSync(skillPath, edited)

    await runCreate(['proj', '--template', 'blog', '--skip-install', '--force'])

    expect(readFileSync(skillPath, 'utf8')).toBe(edited)
  })
})

describe('MCP scaffold_project inherits the delivery', () => {
  it('delivers through the exact argv the MCP tool builds', async () => {
    // `scaffold_project` spawns `mlcl create <name> --no-interactive --json`
    // and forwards the template/skip-install flags. Running that argv here
    // proves the inherited stdio-MCP path without a second implementation.
    const output = await runCreate([
      'proj',
      '--no-interactive',
      '--json',
      '--template',
      'blog',
      '--skip-install',
    ])
    const result = JSON.parse(output) as {
      capabilityMap?: Array<{ name: string; configuration: string[]; guidance: string[] }>
    }
    // Every declared package whose registry entry carries configuration guidance; api-slug is
    // declared as the scaffolded peer of the blog's api-resource-tag.
    expect(result.capabilityMap?.map((entry) => entry.name)).toEqual([
      '@molecule/api-resource-comment',
      '@molecule/api-resource-user',
      '@molecule/api-slug',
      '@molecule/app-auth',
      '@molecule/app-http',
      '@molecule/app-routing',
      '@molecule/app-routing-react-router',
      '@molecule/app-state',
      '@molecule/app-ui-react',
    ])
    const routing = result.capabilityMap?.find(
      (entry) => entry.name === '@molecule/app-routing-react-router',
    )
    expect(routing?.configuration.join('\n')).toContain('useListRoute')
    const app = readFileSync(join(dir, 'proj', 'app', 'src', 'App.tsx'), 'utf8')
    expect(app).toContain('.agents/skills/capability-first/references/declared-capabilities.md')
    expect(app).toContain('@molecule/app-routing-react-router')
    const capMap = readFileSync(
      join(
        dir,
        'proj',
        '.agents',
        'skills',
        'capability-first',
        'references',
        'declared-capabilities.md',
      ),
      'utf8',
    )
    expect(Buffer.byteLength(capMap, 'utf8')).toBeLessThanOrEqual(8_000)
    expect(capMap).not.toContain('\u2014')
    expect(capMap).toContain(
      "read_package_doc({ name: '@molecule/app-routing-react-router', symbols:",
    )
    expect(capMap).toContain("'useListRoute'")
    const state = result.capabilityMap?.find((entry) => entry.name === '@molecule/app-state')
    expect(state?.guidance.join('\n')).toContain('useOptimisticValue')
    const auth = result.capabilityMap?.find((entry) => entry.name === '@molecule/app-auth')
    expect(auth?.configuration.join('\n')).toContain('mapAuthResponse')
    expect(existsSync(join(dir, 'proj', '.agents', 'skills', 'capability-first', 'SKILL.md'))).toBe(
      true,
    )
    expect(
      existsSync(join(dir, 'proj', '.agents', 'skills', 'molecule-packages', 'SKILL.md')),
    ).toBe(true)
  })

  it('delegates to `mlcl create --no-interactive` instead of re-implementing it', () => {
    const source = readFileSync(MCP_SERVER, 'utf8')
    const at = source.indexOf("server.registerTool(\n  'scaffold_project',")
    expect(at, 'scaffold_project is expected in the MCP server').toBeGreaterThan(0)
    const handler = source.slice(at, source.indexOf('server.registerTool(', at + 10))
    expect(handler, 'the tool must spawn the CLI through the shared argv builder').toContain(
      'runCli(scaffoldProjectCliArgs(options), directory)',
    )
    // Any skill writing here would be a second delivery path that the local CLI
    // would then not share.
    expect(handler).not.toContain('.agents/skills')
  })
})
