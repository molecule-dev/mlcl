import { existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { refreshAgentsCapabilityMap, stampCapabilitySourceHeaders } from '../lib/capability-map.js'
import { formatGeneratedFiles } from '../lib/format.js'
import { npmFailureDetail, npmInstall } from '../lib/npm-install.js'
import { npmInstallRoot } from '../lib/npm-install-root.js'
import { withProjectLocks } from '../lib/project-lock.js'
import { getPackageStack, getRawRegistry, loadRegistry } from '../lib/registry.js'
import {
  applyPackageRemoval,
  findUnusedMoleculePackages,
  type PackageRemovalPlan,
  planPackageRemoval,
} from '../lib/remove-package.js'
import { ui } from '../lib/ui.js'

/**
 * Remove one or more `@molecule/*` packages from a project cleanly:
 * updates `package.json`, removes orphaned companion locale packages and
 * unused third-party deps, deletes generated bond wiring files, prunes
 * `src/bonds/index.ts` and `src/bonds/locales.ts`, refreshes app translation
 * catalogs and `AGENTS.md`, and runs `npm install`.
 */
export default class Remove extends Command {
  /** Injectable seam for deterministic command tests. */
  static runNpmInstall = npmInstall

  static override description =
    'Remove one or more @molecule/* packages along with their generated bond wiring, companion locales, and lockfile entries'

  static override examples = [
    '<%= config.bin %> <%= command.id %> @molecule/app-virtual-scroll',
    '<%= config.bin %> <%= command.id %> --unused',
    '<%= config.bin %> <%= command.id %> @molecule/api-realtime @molecule/api-realtime-sse --dry-run',
    '<%= config.bin %> <%= command.id %> @molecule/app-file-upload @molecule/app-file-upload-filepond --no-install',
  ]

  // Allow multiple package names in one invocation, matching `mlcl add a b`.
  static override strict = false

  static override args = {
    molecule: Args.string({
      description: 'One or more @molecule/* package names to remove',
    }),
  }

  static override flags = {
    path: Flags.string({
      char: 'p',
      description: 'Project or workspace directory (default: current directory)',
      default: '.',
    }),
    unused: Flags.boolean({
      description:
        'Remove all installed @molecule/* packages that are never imported in the workspace',
      default: false,
    }),
    'dry-run': Flags.boolean({
      description: 'Preview what would be removed without modifying any files',
      default: false,
    }),
    force: Flags.boolean({
      char: 'f',
      description: 'Remove even if another package requires it or source files still import it',
      default: false,
    }),
    install: Flags.boolean({
      description: 'Run npm install after updating package.json (pass --no-install to skip)',
      default: true,
      allowNo: true,
    }),
    format: Flags.boolean({
      description: 'Format modified wiring files with Prettier (pass --no-format to skip)',
      default: true,
      allowNo: true,
    }),
    json: Flags.boolean({
      description: 'Machine-readable JSON output',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { argv, flags } = await this.parse(Remove)
    const names = [...new Set((argv as string[]).filter((arg) => arg.length > 0))]
    if (names.length === 0 && !flags.unused) {
      this.error(
        `Specify at least one package name (e.g. \`${CLI_COMMAND} remove @molecule/app-badge\`) or pass \`--unused\`.`,
      )
    }

    const targetRoot = resolve(flags.path === '.' ? process.cwd() : flags.path)
    const groups = this.groupByWorkspace(targetRoot, names)
    if (flags.unused) {
      const rawRegistry = getRawRegistry()
      const workspaceDirs = this.discoverWorkspaces(targetRoot)
      for (const wsDir of workspaceDirs) {
        const unused = findUnusedMoleculePackages(wsDir, rawRegistry)
        if (unused.length === 0) continue
        const existing = groups.get(wsDir) ?? []
        groups.set(wsDir, [...new Set([...existing, ...unused])])
      }
      if (groups.size === 0) {
        if (flags.json) {
          this.log(JSON.stringify({ ok: true, dryRun: flags['dry-run'], plans: [] }, null, 2))
        } else {
          this.log(`\n${ui.heading('Remove')} ${ui.dim(targetRoot)}`)
          this.log(ui.dim('No unused @molecule/* packages found.'))
        }
        return
      }
    }
    const installRoots = [...new Set([...groups.keys()].map((dir) => npmInstallRoot(dir)))].sort(
      (a, b) => a.localeCompare(b),
    )

    await withProjectLocks(installRoots, async () => {
      const registry = loadRegistry()
      const plans: PackageRemovalPlan[] = []
      for (const [workspaceDir, pkgs] of groups) {
        plans.push(planPackageRemoval(workspaceDir, pkgs, registry))
      }

      const blockers = plans.flatMap((plan) =>
        plan.blockers.map((blocker) => ({
          workspace: relative(targetRoot, plan.workspaceDir) || '.',
          ...blocker,
        })),
      )

      if (blockers.length > 0 && !flags.force) {
        if (flags.json) {
          this.log(
            JSON.stringify({ ok: false, dryRun: flags['dry-run'], blockers, plans }, null, 2),
          )
        } else {
          this.log(chalk.red('\nCannot remove: packages are still in use:'))
          for (const blocker of blockers) {
            const detail =
              blocker.kind === 'peer-required'
                ? `required as a peer by ${blocker.references.join(', ')}`
                : `still imported in ${blocker.references.join(', ')}`
            this.log(
              `  ${chalk.red('•')} ${chalk.cyan(blocker.packageName)} (${blocker.workspace}): ${detail}`,
            )
          }
          this.log(
            ui.dim('\nRemove those imports/dependents first, or pass --force to remove anyway.'),
          )
        }
        this.exit(1)
      }

      const totalToRemove = plans.reduce((sum, plan) => sum + plan.allRemoved.length, 0)
      if (flags['dry-run'] || totalToRemove === 0) {
        if (flags.json) {
          this.log(
            JSON.stringify(
              {
                ok: true,
                dryRun: flags['dry-run'],
                plans: plans.map((p) => this.serializePlan(targetRoot, p)),
              },
              null,
              2,
            ),
          )
          return
        }
        this.printPlans(targetRoot, plans, flags['dry-run'])
        return
      }

      const results = []
      for (const plan of plans) {
        const result = await applyPackageRemoval(plan)
        if (flags.format) {
          const codeFiles = result.modifiedFiles.filter(
            (file) =>
              /\.[cm]?[jt]sx?$/i.test(file) &&
              file !== plan.siblingAppLintPath &&
              !relative(plan.workspaceDir, file).startsWith('..'),
          )
          if (codeFiles.length > 0) {
            try {
              await formatGeneratedFiles(plan.workspaceDir, codeFiles)
            } catch (_error) {
              // Formatting is best-effort.
            }
          }
        }
        results.push(result)
      }

      // Refresh AGENTS.md capability maps and source capability headers across affected project roots.
      const capabilityRoots = new Set(installRoots)
      for (const capRoot of capabilityRoots) {
        try {
          await refreshAgentsCapabilityMap(capRoot)
        } catch (_error) {
          // Best-effort refresh.
        }
        try {
          await stampCapabilitySourceHeaders(capRoot)
        } catch (_error) {
          // Best-effort refresh.
        }
      }

      let installError: string | null = null
      if (flags.install && installRoots.length > 0) {
        for (const dir of installRoots) {
          try {
            if (!flags.json) this.log(ui.dim(`Running npm install in ${dir}...`))
            await (this.constructor as typeof Remove).runNpmInstall(dir)
          } catch (error) {
            installError = npmFailureDetail(error)
            break
          }
        }
      }

      if (flags.json) {
        this.log(
          JSON.stringify(
            {
              ok: !installError,
              dryRun: false,
              plans: plans.map((p) => this.serializePlan(targetRoot, p)),
              installedRoots: flags.install && !installError ? installRoots : [],
              ...(installError ? { installError } : {}),
            },
            null,
            2,
          ),
        )
        if (installError) this.exit(1)
        return
      }

      this.printPlans(targetRoot, plans, false)
      if (installError) {
        this.error(`npm install failed after removing packages:\n${installError}`)
      }
      this.log(ui.dim(`\nVerify with: ${CLI_COMMAND} check --steps typecheck,lint,build,unit`))
    })
  }

  /** Discover workspaces under `targetRoot` (`api/` + `app/` for full-stack roots, else `targetRoot`). */
  private discoverWorkspaces(targetRoot: string): string[] {
    const apiDir = join(targetRoot, 'api')
    const appDir = join(targetRoot, 'app')
    const hasApi = existsSync(join(apiDir, 'package.json'))
    const hasApp = existsSync(join(appDir, 'package.json'))
    if (hasApi || hasApp) {
      return [hasApi ? apiDir : null, hasApp ? appDir : null].filter((dir): dir is string =>
        Boolean(dir),
      )
    }
    if (!existsSync(join(targetRoot, 'package.json'))) {
      this.error(`No package.json found in ${targetRoot}.`)
    }
    return [targetRoot]
  }

  /** Route package names to `api/` or `app/` when invoked from a multi- or single-workspace root. */
  private groupByWorkspace(targetRoot: string, names: readonly string[]): Map<string, string[]> {
    const apiDir = existsSync(join(targetRoot, 'api', 'package.json'))
      ? join(targetRoot, 'api')
      : undefined
    const appDir = existsSync(join(targetRoot, 'app', 'package.json'))
      ? join(targetRoot, 'app')
      : undefined
    const hasChildWorkspace = Boolean(apiDir || appDir)

    const groups = new Map<string, string[]>()
    const addToGroup = (dir: string, pkg: string): void => {
      const list = groups.get(dir)
      if (list) list.push(pkg)
      else groups.set(dir, [pkg])
    }

    for (const name of names) {
      if (hasChildWorkspace) {
        const stack = getPackageStack(name)
        if (stack === 'api' && apiDir) {
          addToGroup(apiDir, name)
          continue
        }
        if (stack === 'app' && appDir) {
          addToGroup(appDir, name)
          continue
        }
        if (name.startsWith('@molecule/api-') && apiDir) {
          addToGroup(apiDir, name)
          continue
        }
        if (name.startsWith('@molecule/app-') && appDir) {
          addToGroup(appDir, name)
          continue
        }
        // Single-app static workspaces (`app/` with no `api/`) declare build-time
        // `@molecule/api-*` packages inside `app/package.json` `devDependencies`.
        if (!apiDir && appDir && (stack === 'api' || name.startsWith('@molecule/api-'))) {
          addToGroup(appDir, name)
          continue
        }
      }
      if (!existsSync(join(targetRoot, 'package.json'))) {
        this.error(`No package.json found in ${targetRoot}.`)
      }
      addToGroup(targetRoot, name)
    }
    return groups
  }

  private serializePlan(targetRoot: string, plan: PackageRemovalPlan): Record<string, unknown> {
    const rel = (p: string): string => relative(targetRoot, p) || '.'
    return {
      workspace: rel(plan.workspaceDir),
      requested: plan.requested,
      notInstalled: plan.notInstalled,
      companionLocales: plan.companionLocales,
      orphanThirdParty: plan.orphanThirdParty,
      deletedBondFiles: plan.bondFilesToDelete.map(rel),
      deletedResourceFiles: [
        ...plan.resourceFilesToDelete,
        ...plan.siblingAppResourceFilesToDelete,
      ].map(rel),
      updatedWiringFiles: [
        plan.bondsIndexPath,
        plan.apiLocalesPath,
        plan.apiRouterPath,
        plan.apiContractsPath,
        plan.siblingAppLintPath,
        ...plan.appLocaleFilesToRefresh,
      ]
        .filter((p): p is string => Boolean(p))
        .map(rel),
      blockers: plan.blockers,
    }
  }

  private printPlans(
    targetRoot: string,
    plans: readonly PackageRemovalPlan[],
    dryRun: boolean,
  ): void {
    const totalRemoved = plans.reduce((sum, p) => sum + p.allRemoved.length, 0)
    this.log(`\n${ui.heading('Remove')} ${ui.dim(targetRoot)}`)
    if (totalRemoved === 0) {
      const missing = plans.flatMap((p) => p.notInstalled)
      this.log(ui.dim(`Nothing to remove (${missing.join(', ')} not declared in package.json).`))
      return
    }
    const verb = dryRun ? 'Would remove' : 'Removed'
    for (const plan of plans) {
      const ws = relative(targetRoot, plan.workspaceDir) || '.'
      if (plan.notInstalled.length > 0) {
        this.log(ui.warn(`  [${ws}] Not installed (skipped): ${plan.notInstalled.join(', ')}`))
      }
      if (plan.allRemoved.length === 0) continue
      this.log(`\n  ${chalk.bold(`[${ws}]`)} ${verb} ${plan.allRemoved.length} package(s):`)
      for (const name of plan.requested) this.log(`    ${chalk.red('-')} ${name}`)
      for (const name of plan.companionLocales)
        this.log(`    ${chalk.red('-')} ${name} ${chalk.dim('(companion locale)')}`)
      for (const name of plan.orphanThirdParty)
        this.log(`    ${chalk.red('-')} ${name} ${chalk.dim('(unused dependency)')}`)
      for (const file of [
        ...plan.bondFilesToDelete,
        ...plan.resourceFilesToDelete,
        ...plan.siblingAppResourceFilesToDelete,
      ])
        this.log(`    ${chalk.red('x')} ${relative(targetRoot, file)}`)
      for (const file of [
        plan.bondsIndexPath,
        plan.apiLocalesPath,
        plan.apiRouterPath,
        plan.apiContractsPath,
        plan.siblingAppLintPath,
        ...plan.appLocaleFilesToRefresh,
      ].filter((f): f is string => Boolean(f))) {
        this.log(`    ${chalk.yellow('~')} ${relative(targetRoot, file)}`)
      }
    }
    if (dryRun) {
      this.log(ui.dim(`\nDry run: no files changed. Apply by re-running without --dry-run.`))
    }
  }
}
