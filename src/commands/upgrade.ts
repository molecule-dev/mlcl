import { dirname } from 'node:path'

import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import type { CheckStepKind } from '../lib/check.js'
import { runRecordedCheck } from '../lib/check-stop-hook.js'
import { npmFailureDetail, npmInstall } from '../lib/npm-install.js'
import { npmInstallRoot } from '../lib/npm-install-root.js'
import {
  type AppliedManifestUpgrade,
  applyProjectUpgrades,
  checkProjectUpgrades,
  isBumpIncluded,
  type ProjectPackageUpgrade,
  type UpgradeScope,
} from '../lib/project-upgrades.js'
import { ui } from '../lib/ui.js'

/** Check steps run automatically after `mlcl upgrade` installs updated pins. */
const UPGRADE_CHECK_STEPS: readonly CheckStepKind[] = ['typecheck', 'lint', 'build', 'unit']

interface UpgradeCheckRun {
  root: string
  ok: boolean
  report?: string
  results?: unknown[]
  error?: string
}

/**
 * Upgrade installed `@molecule/*` packages in a project to newer exact pins,
 * display one-line changelog entries for what changed, run `npm install`, and
 * verify the project with `mlcl check`.
 */
export default class Upgrade extends Command {
  /** Injectable hooks for deterministic command-level unit tests. */
  static checkUpgrades = checkProjectUpgrades
  static runNpmInstall = npmInstall
  static runProjectCheck = runRecordedCheck

  static override description = `Upgrade installed @molecule/* packages to newer exact pins with changelog summaries, then run npm install and ${CLI_COMMAND} check`

  static override examples = [
    '<%= config.bin %> upgrade',
    '<%= config.bin %> upgrade --dry-run',
    '<%= config.bin %> upgrade --patch',
    '<%= config.bin %> upgrade --all',
    '<%= config.bin %> upgrade --filter two-factor',
    '<%= config.bin %> upgrade --dry-run --json',
  ]

  static override flags = {
    'dry-run': Flags.boolean({
      description: 'Preview available upgrades and changelogs without modifying files',
      default: false,
    }),
    patch: Flags.boolean({
      description: 'Only apply patch upgrades (bug and security fixes)',
      default: false,
      exclusive: ['minor', 'all'],
    }),
    minor: Flags.boolean({
      description: 'Apply patch and minor upgrades (default when no scope flag is passed)',
      default: false,
      exclusive: ['patch', 'all'],
    }),
    all: Flags.boolean({
      description: 'Apply patch, minor, and major upgrades',
      default: false,
      exclusive: ['patch', 'minor'],
    }),
    filter: Flags.string({
      description: 'Only include @molecule/* packages whose name contains this substring',
    }),
    install: Flags.boolean({
      description: 'Run npm install after updating package.json pins (pass --no-install to skip)',
      default: true,
      allowNo: true,
    }),
    check: Flags.boolean({
      description: `Run ${CLI_COMMAND} check after installing upgraded packages (pass --no-check to skip)`,
      default: true,
      allowNo: true,
    }),
    offline: Flags.boolean({
      description: 'Skip live npm lookups and use cached/bundled release metadata only',
      default: false,
    }),
    json: Flags.boolean({
      description: 'Machine-readable JSON output',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(Upgrade)
    const root = process.cwd()
    const scope: UpgradeScope = flags.all ? 'all' : flags.patch ? 'patch' : 'minor'

    const report = await (this.constructor as typeof Upgrade).checkUpgrades(root, {
      refresh: !flags.offline,
      scope: 'all',
      filter: flags.filter,
      includeNpmLatest: !flags.offline,
    })

    const selected = report.upgrades.filter((u) => isBumpIncluded(u.bump, scope))
    const heldBack = report.upgrades.filter((u) => !isBumpIncluded(u.bump, scope))

    if (flags['dry-run'] || selected.length === 0) {
      if (flags.json) {
        this.log(
          JSON.stringify(
            {
              dryRun: flags['dry-run'],
              scope,
              scannedRoot: report.scannedRoot,
              installedCount: report.installedCount,
              source: report.source,
              upgrades: selected,
              heldBack,
              securityCount: selected.filter((u) => u.security).length,
              bugfixCount: selected.filter((u) => u.bugfix).length,
              applied: [],
              command: `${CLI_COMMAND} upgrade${scope === 'all' ? ' --all' : scope === 'patch' ? ' --patch' : ''}`,
            },
            null,
            2,
          ),
        )
        return
      }

      this.printPlan(
        report.scannedRoot,
        report.installedCount,
        selected,
        heldBack,
        scope,
        flags['dry-run'],
      )
      return
    }

    const applied = applyProjectUpgrades(selected)

    // Deduplicate npm install roots across all modified manifests.
    const installRoots = [
      ...new Set(applied.map((entry) => npmInstallRoot(dirname(entry.manifestPath)))),
    ].sort((a, b) => a.localeCompare(b))

    let installError: string | null = null
    if (flags.install && installRoots.length > 0) {
      for (const dir of installRoots) {
        try {
          if (!flags.json) {
            this.log(ui.dim(`Running npm install in ${dir}...`))
          }
          await (this.constructor as typeof Upgrade).runNpmInstall(dir)
        } catch (error) {
          installError = npmFailureDetail(error)
          break
        }
      }
    }

    const checkRuns: UpgradeCheckRun[] = []
    if (flags.check && !installError) {
      const checkRoots = installRoots.length > 0 ? installRoots : [root]
      for (const dir of checkRoots) {
        if (!flags.json) {
          this.log(
            ui.dim(`Running ${CLI_COMMAND} check (${UPGRADE_CHECK_STEPS.join(', ')}) in ${dir}...`),
          )
        }
        const res = await (this.constructor as typeof Upgrade).runProjectCheck(dir, {
          steps: [...UPGRADE_CHECK_STEPS],
        })
        checkRuns.push(
          'error' in res ? { root: dir, ok: false, error: res.error } : { root: dir, ...res },
        )
      }
    }

    const checkResult: {
      ok: boolean
      steps: CheckStepKind[]
      report?: string
      results?: unknown[]
      error?: string
      runs?: UpgradeCheckRun[]
    } | null =
      checkRuns.length === 0
        ? null
        : checkRuns.length === 1
          ? {
              ok: checkRuns[0].ok,
              steps: [...UPGRADE_CHECK_STEPS],
              ...(checkRuns[0].report !== undefined ? { report: checkRuns[0].report } : {}),
              ...(checkRuns[0].results !== undefined ? { results: checkRuns[0].results } : {}),
              ...(checkRuns[0].error !== undefined ? { error: checkRuns[0].error } : {}),
            }
          : {
              ok: checkRuns.every((run) => run.ok),
              steps: [...UPGRADE_CHECK_STEPS],
              results: checkRuns.flatMap((run) => run.results ?? []),
              runs: checkRuns,
            }

    if (flags.json) {
      this.log(
        JSON.stringify(
          {
            dryRun: false,
            scope,
            scannedRoot: report.scannedRoot,
            installedCount: report.installedCount,
            source: report.source,
            upgrades: selected,
            heldBack,
            applied,
            installedRoots: flags.install && !installError ? installRoots : [],
            ...(installError ? { installError } : {}),
            ...(checkResult ? { check: checkResult } : {}),
          },
          null,
          2,
        ),
      )
      if (installError || (checkResult && !checkResult.ok)) this.exit(1)
      return
    }

    this.printApplied(selected, heldBack, applied, scope)
    if (installError) {
      this.error(`npm install failed after updating pins:\n${installError}`)
    }
    if (checkRuns.length > 0) {
      for (const run of checkRuns) {
        if (run.error) {
          this.log(ui.warn(`Post-upgrade check skipped (${run.root}): ${run.error}`))
        } else {
          this.log(`\n${ui.heading('Check')} ${ui.dim(run.root)}`)
          if (run.report) this.log(run.report)
        }
      }
      if (checkResult && !checkResult.ok) this.exit(1)
    }
  }

  private printPlan(
    scannedRoot: string,
    installedCount: number,
    selected: readonly ProjectPackageUpgrade[],
    heldBack: readonly ProjectPackageUpgrade[],
    scope: UpgradeScope,
    dryRun: boolean,
  ): void {
    this.log(`\n${ui.heading('Upgrade')} ${ui.dim(scannedRoot)}`)
    if (installedCount === 0) {
      this.log(ui.dim('No @molecule/* packages found in this project.'))
      return
    }
    if (selected.length === 0) {
      this.log(
        ui.check(`All ${installedCount} @molecule/* packages are up to date for --${scope}.`),
      )
      this.printHeldBack(heldBack)
      return
    }

    const verb = dryRun ? 'Would upgrade' : 'Available upgrades'
    this.log(`${verb} (${selected.length} of ${installedCount} installed @molecule/* packages):`)
    this.printUpgradeList(selected)
    this.printHeldBack(heldBack)
    if (dryRun) {
      const scopeArg = scope === 'all' ? ' --all' : scope === 'patch' ? ' --patch' : ''
      this.log(
        ui.dim(`\nDry run — no files changed. Apply with: ${CLI_COMMAND} upgrade${scopeArg}`),
      )
    }
  }

  private printApplied(
    selected: readonly ProjectPackageUpgrade[],
    heldBack: readonly ProjectPackageUpgrade[],
    applied: readonly AppliedManifestUpgrade[],
    scope: UpgradeScope,
  ): void {
    const fileCount = applied.length
    this.log(
      `\n${ui.check(`Upgraded ${selected.length} @molecule/* package${selected.length === 1 ? '' : 's'} across ${fileCount} manifest${fileCount === 1 ? '' : 's'} (--${scope})`)}:`,
    )
    this.printUpgradeList(selected)
    this.printHeldBack(heldBack)
  }

  private printUpgradeList(items: readonly ProjectPackageUpgrade[]): void {
    const seenSummaries = new Map<string, string>()
    for (const item of items) {
      const badges: string[] = [item.bump]
      if (item.security) badges.push('security')
      else if (item.bugfix) badges.push('bugfix')
      const tag = item.security
        ? chalk.red(`[${badges.join(', ')}]`)
        : item.bugfix
          ? chalk.yellow(`[${badges.join(', ')}]`)
          : chalk.dim(`[${badges.join(', ')}]`)
      const files = [...new Set(item.locations.map((l) => l.relPath))].join(', ')
      this.log(
        `  ${chalk.cyan(item.name)} ${item.current} -> ${chalk.green(item.latest)} ${tag} ${chalk.dim(`(${files})`)}`,
      )
      for (const change of item.changes.slice(0, 3)) {
        const key = change.summary.trim()
        const firstPkg = key ? seenSummaries.get(key) : undefined
        if (firstPkg && firstPkg !== item.name) {
          this.log(`    ${chalk.dim(`${change.version}: (same release note as ${firstPkg})`)}`)
        } else {
          if (key) seenSummaries.set(key, item.name)
          this.log(`    ${chalk.dim(`${change.version}:`)} ${change.summary}`)
        }
      }
      if (item.changes.length > 3) {
        this.log(chalk.dim(`    (+${item.changes.length - 3} earlier release entries)`))
      }
    }
  }

  private printHeldBack(heldBack: readonly ProjectPackageUpgrade[]): void {
    if (heldBack.length === 0) return
    const majors = heldBack.filter((u) => u.bump === 'major').length
    const minors = heldBack.filter((u) => u.bump === 'minor').length
    const parts: string[] = []
    if (minors > 0) parts.push(`${minors} minor`)
    if (majors > 0) parts.push(`${majors} major`)
    const flag = majors > 0 ? '--all' : '--minor'
    this.log(
      ui.dim(
        `\nHeld back (${parts.join(', ')}): run ${CLI_COMMAND} upgrade ${flag} to include them.`,
      ),
    )
  }
}
