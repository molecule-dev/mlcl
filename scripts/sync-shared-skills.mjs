#!/usr/bin/env node
/**
 * Keep the HOST copies of a shared skill byte-identical to the ONE authored
 * source.
 *
 * The shared workflow guidance (`capability-first`) is authored once, in
 * `templates/.agents/skills/<name>/SKILL.md` — the file the molecule-dev
 * scaffold reads at scaffold time and writes into every sandbox
 * (`loadTemplateSkills` in `molecule-dev/api/src/ai/agents-dir-template.ts`).
 * `mlcl create` writes it into every scaffolded project too. Agents working in
 * this repo read a checked-in copy: `.agents/skills/<name>/SKILL.md` (`.claude` →
 * `.agents` is a symlink). The Claude Code plugin is installed machine-wide, like
 * `mlcl setup`, so it carries only the host-only skills below.
 *
 * The host-only skills (`build-with-molecule`, `extend-with-packages`) are
 * authored once in `templates/host-skills/<name>/SKILL.md`, which `mlcl setup`
 * reads, and copied into the plugin the same way.
 *
 * The explicit-invocation command skills (`molecule-upgrade`) are authored once
 * in `templates/command-skills/<name>/SKILL.md`, installed by `mlcl setup` and
 * `mlcl create`, bundled in the Claude Code plugin, and copied into
 * `mcp/assets/upgrade-prompt.md` so the MCP `upgrade` prompt serves the exact
 * same workflow.
 *
 * A copy that is edited on its own is exactly the drift this script exists to
 * end: the sandbox and the host would teach different orders. Run it after
 * editing the canonical file; `src/lib/__tests__/shared-skills.test.ts` fails
 * the suite until you do (and `--check` is the same comparison outside vitest).
 *
 * Usage:
 *   node scripts/sync-shared-skills.mjs           # write the copies
 *   node scripts/sync-shared-skills.mjs --check   # exit 1 on drift, write nothing
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MLCL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The shared skills, and the destinations to keep in lockstep with each one.
 * Add a skill here only when it genuinely belongs on every surface; a skill
 * that names VM operations, credentials or release steps stays host-only and
 * must NOT be added (the sandbox copies are read by an execution agent in a
 * user's project).
 */
export const SHARED_SKILLS = [
  {
    name: 'capability-first',
    source: 'templates/.agents/skills',
    copies: ['.agents/skills/capability-first/SKILL.md'],
  },
  // Host-only skills: `mlcl setup` installs them into a user's agents
  // (machine-wide or per project) and the Claude Code plugin bundles them. They
  // are NOT written into scaffolded projects: "start a new app" means nothing
  // inside an app that already exists.
  {
    name: 'build-with-molecule',
    source: 'templates/host-skills',
    copies: ['integrations/claude-code/plugins/molecule/skills/build-with-molecule/SKILL.md'],
  },
  {
    name: 'extend-with-packages',
    source: 'templates/host-skills',
    copies: ['integrations/claude-code/plugins/molecule/skills/extend-with-packages/SKILL.md'],
  },
  // Command skills: explicitly invoked slash commands (`disable-model-invocation: true`).
  // Installed by `mlcl setup` for every harness (even when conventions are installed),
  // scaffolded into new projects by `mlcl create`, bundled in the Claude Code plugin,
  // and mirrored to `mcp/assets/upgrade-prompt.md` for the MCP `upgrade` prompt.
  {
    name: 'molecule-upgrade',
    source: 'templates/command-skills',
    copies: [
      'integrations/claude-code/plugins/molecule/skills/molecule-upgrade/SKILL.md',
      'mcp/assets/upgrade-prompt.md',
    ],
  },
]

export const SHARED_ASSETS = [
  {
    source: 'templates/shared/agent-init-section.md.tpl',
    copies: ['mcp/assets/conventions.md'],
  },
]

const check = process.argv.includes('--check')
let drifted = 0

/**
 * Keep the shared starting-point bullet block in `build-with-molecule/SKILL.md`
 * in lockstep with `templates/shared/agent-init-section.md.tpl` (replacing
 * `{{CLI_COMMAND}}` with `npx mlcl`) so editing one updates every host surface.
 */
function syncStartingPointBlock() {
  const lead =
    '   Each template is a complete app with its own data model, API and screens, so choose the starting point deliberately:'
  const extractBlock = (text) => {
    const start = text.indexOf(lead)
    if (start < 0) return null
    const rest = text.slice(start)
    const endMatch = rest.match(/\n\n\d+\.\s+\*\*/)
    return endMatch
      ? { start, end: start + endMatch.index, block: rest.slice(0, endMatch.index) }
      : null
  }
  const sourcePath = join(MLCL_ROOT, 'templates/shared/agent-init-section.md.tpl')
  const targetPath = join(MLCL_ROOT, 'templates/host-skills/build-with-molecule/SKILL.md')
  if (!existsSync(sourcePath) || !existsSync(targetPath)) return
  const srcMatch = extractBlock(readFileSync(sourcePath, 'utf8'))
  const tgtText = readFileSync(targetPath, 'utf8')
  const tgtMatch = extractBlock(tgtText)
  if (!srcMatch || !tgtMatch) return
  const expected = srcMatch.block.replaceAll('{{CLI_COMMAND}}', 'npx mlcl')
  if (tgtMatch.block === expected) return
  drifted++
  if (check) {
    console.error(
      'drifted: templates/host-skills/build-with-molecule/SKILL.md starting-point block (regenerate with node scripts/sync-shared-skills.mjs)',
    )
    return
  }
  writeFileSync(
    targetPath,
    tgtText.slice(0, tgtMatch.start) + expected + tgtText.slice(tgtMatch.end),
  )
  console.log('synced starting-point block in templates/host-skills/build-with-molecule/SKILL.md')
}

function syncPair(source, copies) {
  if (!existsSync(source)) {
    console.error(`missing canonical source: ${source}`)
    process.exitCode = 1
    return
  }
  const canonical = readFileSync(source, 'utf8')
  for (const relative of copies) {
    const target = join(MLCL_ROOT, relative)
    if (existsSync(target) && readFileSync(target, 'utf8') === canonical) continue
    drifted++
    if (check) {
      console.error(`drifted: ${relative} (regenerate with node scripts/sync-shared-skills.mjs)`)
      continue
    }
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, canonical)
    console.log(`synced ${relative}`)
  }
}

syncStartingPointBlock()
for (const skill of SHARED_SKILLS) {
  syncPair(join(MLCL_ROOT, skill.source, skill.name, 'SKILL.md'), skill.copies)
}
for (const asset of SHARED_ASSETS) {
  syncPair(join(MLCL_ROOT, asset.source), asset.copies)
}

if (check && drifted > 0) process.exitCode = 1
else if (!check && drifted === 0) console.log('shared skills and assets already in sync')
