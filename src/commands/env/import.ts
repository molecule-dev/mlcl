import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { detectLocalEnvVars, localEnvState } from '../../lib/env-detect.js'
import {
  type ImportPlan,
  loadEnvSource,
  parseCustomMaps,
  planEnvImport,
  redactImportPlan,
} from '../../lib/env-import.js'
import { defaultEnvPath, loadEnvFile, saveEnvFile, setEnvValue } from '../../lib/env-store.js'
import { isValidEnvironmentName, type PlatformEnvScope, putProjectEnv } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'

export default class EnvImport extends Command {
  static override description =
    'Import environment variables from an existing .env file, JSON export, stdin, or Heroku app — auto-mapping common vendor key renames against what this Molecule project needs (values are never printed)'

  static override examples = [
    '<%= config.bin %> env import --from ../legacy/.env --dry-run',
    '<%= config.bin %> env import --from heroku:my-old-app --dry-run',
    '<%= config.bin %> env import --from heroku-config.json --push --project <id> --scope prod',
    '<%= config.bin %> env import --from heroku:my-old-app --out ./prod.env',
    '<%= config.bin %> env import --from old.json --map OLD_KEY=NEW_KEY',
  ]

  static override flags = {
    from: Flags.string({
      description: 'Source: path to .env or .json file, `heroku:<app>`, or `-` for stdin',
      required: true,
    }),
    'dry-run': Flags.boolean({
      description: 'Show the redacted mapping plan and remaining missing keys without writing',
      default: false,
    }),
    overwrite: Flags.boolean({
      description: 'Replace keys that already have a non-empty value in local .env files',
      default: false,
    }),
    all: Flags.boolean({
      description: 'Also import source keys not referenced by this project',
      default: false,
    }),
    'include-platform': Flags.boolean({
      description: 'Also import local runtime / provisioned keys (DATABASE_URL, PORT, NODE_ENV)',
      default: false,
    }),
    keys: Flags.string({
      description: 'Comma-separated allowlist of target keys to import',
    }),
    map: Flags.string({
      description: 'Explicit key rename (OLD_KEY=NEW_KEY); may be repeated',
      multiple: true,
    }),
    out: Flags.string({
      description: 'Write mapped keys to a standalone 0600 .env file instead of workspace .env',
    }),
    push: Flags.boolean({
      description:
        'Push mapped keys directly to molecule.dev without writing secrets to local .env',
      default: false,
    }),
    project: Flags.string({
      char: 'p',
      description: 'molecule.dev project id (required with --push)',
    }),
    scope: Flags.string({
      description:
        'Platform environment scope when using --push (all, dev, staging, prod, or custom lowercase name)',
      default: 'all',
    }),
    json: Flags.boolean({
      description: 'Machine-readable redacted report (never includes secret values)',
      default: false,
    }),
  }

  public async run(): Promise<unknown> {
    const { flags } = await this.parse(EnvImport)

    if (flags.push && flags.out) {
      this.error('Choose either --push or --out, not both')
    }
    if (flags.push && !flags.project) {
      this.error('--push requires --project <id>')
    }
    const rawScope = flags.scope.trim().toLowerCase()
    if (!isValidEnvironmentName(rawScope)) {
      this.error(
        `Invalid environment scope "${flags.scope}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }

    const customMaps = parseCustomMaps(flags.map ?? [])
    const allowKeys = flags.keys
      ? new Set(
          flags.keys
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
        )
      : null

    const { entries: sourceEntries, label: sourceLabel } = loadEnvSource(flags.from)
    const root = process.cwd()
    const report = detectLocalEnvVars(root)
    const existingLocalKeys = new Set(localEnvState(root).keys.keys())

    const targetMode = flags.push ? 'platform' : flags.out ? 'file' : 'local'
    const plan = planEnvImport({
      sourceEntries,
      report,
      existingLocalKeys,
      targetMode,
      overwrite: flags.overwrite,
      includeAll: flags.all,
      includePlatform: flags['include-platform'],
      allowKeys,
      customMaps,
    })

    const redacted = redactImportPlan(plan)
    const scope = rawScope as PlatformEnvScope

    if (!flags['dry-run'] && plan.apply.length > 0) {
      if (flags.push && flags.project) {
        await requireAuth()
        const payload = Object.fromEntries(plan.apply.map((e) => [e.key, e.value]))
        await putProjectEnv(flags.project, payload, undefined, { environment: scope })
      } else if (flags.out) {
        mkdirSync(dirname(flags.out), { recursive: true })
        const file = loadEnvFile(flags.out)
        for (const entry of plan.apply) setEnvValue(file, entry.key, entry.value)
        saveEnvFile(file)
      } else {
        this.writeToWorkspace(root, plan)
      }
    }

    const summary = {
      source: sourceLabel,
      target: flags.push
        ? `molecule.dev:${flags.project} (${scope})`
        : flags.out
          ? flags.out
          : root,
      dryRun: flags['dry-run'],
      appliedCount: plan.apply.length,
      skippedCount: plan.skipped.length,
      stillMissingCount: plan.stillMissing.length,
      ...redacted,
    }

    if (flags.json) {
      this.log(JSON.stringify(summary, null, 2))
      return summary
    }

    this.printHumanReport(summary, flags.push ? scope : undefined, flags.out)
    return summary
  }

  private writeToWorkspace(root: string, plan: ImportPlan): void {
    const hasAppStack = existsSync(join(root, 'app', 'package.json'))
    const byFile = new Map<string, typeof plan.apply>()
    for (const entry of plan.apply) {
      const targetFile =
        entry.stack === 'app' && hasAppStack ? join(root, 'app', '.env') : defaultEnvPath(root)
      const list = byFile.get(targetFile) ?? []
      list.push(entry)
      byFile.set(targetFile, list)
    }
    for (const [filePath, items] of byFile) {
      const file = loadEnvFile(filePath)
      for (const entry of items) setEnvValue(file, entry.key, entry.value)
      saveEnvFile(file)
    }
  }

  private printHumanReport(
    summary: {
      source: string
      target: string
      dryRun: boolean
      apply: Array<{ key: string; fromKey: string; kind: string; stack: string; note?: string }>
      skipped: Array<{ key: string; fromKey?: string; reason: string; detail: string }>
      stillMissing: Array<{ key: string; label?: string; setupUrl?: string; fix?: string }>
    },
    pushScope?: PlatformEnvScope,
    outFile?: string,
  ): void {
    const verb = summary.dryRun ? 'Would import' : pushScope ? 'Pushed' : 'Imported'
    this.log(
      `\n${ui.heading(`${verb} ${summary.apply.length} variable(s)`)} ${ui.dim(`from ${summary.source} → ${summary.target}`)}`,
    )
    for (const item of summary.apply) {
      const rename = item.fromKey !== item.key ? ` ← ${item.fromKey} (${item.kind})` : ''
      const note = item.note ? ` [${item.note}]` : ''
      const dest = !pushScope && !outFile && item.stack === 'app' ? ' (app/.env)' : ''
      this.log(`  ${ui.check(item.key)}${ui.dim(`${rename}${note}${dest}`)}`)
    }

    const visibleSkipped = summary.skipped.filter((s) => s.reason !== 'not-in-allowlist')
    if (visibleSkipped.length > 0) {
      this.log(`\n${ui.heading(`Skipped (${visibleSkipped.length})`)}`)
      for (const s of visibleSkipped) {
        const from = s.fromKey && s.fromKey !== s.key ? ` (from ${s.fromKey})` : ''
        this.log(`  ${ui.dim(`${s.key}${from}`)} ${ui.dim(`— ${s.detail}`)}`)
      }
    }

    if (summary.stillMissing.length > 0) {
      this.log(`\n${ui.heading(`Still needs attention (${summary.stillMissing.length})`)}`)
      for (const m of summary.stillMissing) {
        this.log(`  ${ui.warn(m.key)}${m.label ? ui.dim(` — ${m.label}`) : ''}`)
        if (m.setupUrl) this.log(`      ${ui.dim('get one:')} ${m.setupUrl}`)
        if (m.fix === 'generate') {
          this.log(`      ${ui.dim('fix:')} ${CLI_COMMAND} env check --fix`)
        }
      }
    } else {
      this.log(`\n${ui.check('All required project env vars are covered.')}`)
    }
    this.log('')
  }
}
