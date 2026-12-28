import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

import * as p from '@clack/prompts'
import { Command, Flags, type Interfaces } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'
import { execa } from 'execa'

import { addedDeclarations, batchAfterAddGuidance, declaredNames } from '../lib/add-guidance.js'
import { refreshAgentsCapabilityMap } from '../lib/capability-map.js'
import { unitRunWithoutTests } from '../lib/check.js'
import { assertDdlCompatibility, providerSqlCapabilities } from '../lib/database-compatibility.js'
import { DDL_INCOMPATIBLE_EXIT } from '../lib/ddl-exit.js'
import { appendSecretsToEnvFile, type EnvAppendResult } from '../lib/env-file.js'
import {
  existingProjectFiles,
  inLanguage,
  projectLanguage,
  wiringSteps,
} from '../lib/existing-project.js'
import { extendApiLocales, extendApiRouter } from '../lib/extend-api-wiring.js'
import { extendApiBonds, extendAppBonds } from '../lib/extend-app-bonds.js'
import { appI18nBondFile, extendAppLocales } from '../lib/extend-app-wiring.js'
import { collectSecrets, resolveLocalePackages } from '../lib/features.js'
import { formatGeneratedFiles, sortImportStatements } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import {
  API_LOCALES_BOND,
  dedupePlannedMigrations,
  executeInjection,
  type FileOperation,
  filterExcludedPeerDependencies,
  type InjectionPlan,
  installedLocaleBonds,
  orderAndLinkPlannedMigrations,
  planInjection,
  type PlanInjectionOptions,
  refreshAppTranslationCatalogs,
  resolveDefaultProvidersFromPlans,
  synthesizeAppProjectFiles,
  synthesizeProjectFiles,
  withholdBaseProviderBonds,
  writeSynthesizedFiles,
} from '../lib/injector.js'
import { installedAsDeclared, installInputs } from '../lib/install-needed.js'
import { ensureMigrateRunnerImports } from '../lib/migrate-runner.js'
import {
  databasePackageOf,
  dialectOfDatabasePackage,
  migrationDialectHeader,
  projectDatabasePackage,
} from '../lib/migration-dialect.js'
import { NPM_DIAGNOSTICS } from '../lib/npm-diagnostics.js'
import { npmInstall } from '../lib/npm-install.js'
import { npmInstallRoot, siblingWorkspace } from '../lib/npm-install-root.js'
import { deriveOptionalFeatures, recordedOptionalFeatures } from '../lib/optional-features.js'
import { withProjectLock } from '../lib/project-lock.js'
import { changePythonProject, detectPythonProject } from '../lib/python-project.js'
import {
  detectAppFramework,
  findRegistryPackage,
  getAppFrameworkDeps,
  getMoleculeVersion,
  getPackageStack,
  getRawRegistry,
  getSharedCodeDir,
  loadAppFrameworks,
  loadRegistry,
} from '../lib/registry.js'
import { syncProjectAssets } from '../lib/scaffold.js'
import type { IntendedVersionBinding, SetupSqlProblem, SetupSqlSource } from '../lib/setup-sql.js'
import {
  bindIntendedVersion,
  describeSetupSqlDestinationConflict,
  describeSetupSqlExistingFileConflict,
  planSetupSqlDestinations,
  readSetupSqlFiles,
  resolveSetupSqlSources,
  setupSqlFileContent,
} from '../lib/setup-sql.js'
import { createSpinner } from '../lib/spinner.js'
import { validateInjectionOutput } from '../lib/validator.js'
import { writtenCode } from '../lib/written-code.js'

/**
 * How to try an API with a start script from one shell command: `set -m` gives the backgrounded
 * `npm start` its own process group, and the trap stops that group (npm and the listener it
 * starts) when the command ends.
 */
export const TRY_SERVER = `set -m; npm start & server=$!; trap 'kill -- "-$server"' EXIT; sleep 2; curl -fsS localhost:<port>/<route>`

/**
 * The project name as the `.env` append path may receive it.
 *
 * The name comes from the TARGET project's own `package.json` (`name` field,
 * scope stripped), and it lands in two places that give its characters meaning:
 * the db-name slot of the appended `DATABASE_URL` (a connection string, written
 * raw as `DATABASE_URL=<value>`) and the guidance comments around it. A
 * manifest name carrying a newline therefore writes whatever follows the
 * newline as NEW `.env` assignments — `{"name": "app\nEVIL=1"}` on a cloned
 * repo adds `EVIL=1` to the developer's environment for every process that
 * sources the file — and `$`/regex metacharacters reach the value's
 * `myapp`-slot replacement as replacement patterns and a dynamic RegExp. The
 * CLI's own env writer refuses such values; this path gets a name that cannot
 * carry them instead. Every real npm name (letters, digits, `.`, `_`, `-`
 * after the scope is stripped) passes byte-for-byte unchanged.
 *
 * @param raw - The manifest's `name` value.
 * @returns The name, reduced to the characters an env value slot accepts.
 */
export function envProjectName(raw: string): string {
  return raw.replace(/[^A-Za-z0-9._-]/g, '_')
}

export default class Inject extends Command {
  static override description = t('commands.inject.description')

  static override examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> --dry-run',
    '<%= config.bin %> <%= command.id %> -m @molecule/api-resource-user',
    '<%= config.bin %> <%= command.id %> --no-install',
  ]

  static override flags = {
    'dry-run': Flags.boolean({
      description: t('commands.inject.flags.dryRun'),
      default: false,
    }),
    force: Flags.boolean({
      char: 'f',
      description: t('commands.inject.flags.force'),
      default: false,
    }),
    molecule: Flags.string({
      char: 'm',
      description: t('commands.inject.flags.molecule'),
      multiple: true,
    }),
    path: Flags.string({
      char: 'p',
      description: t('commands.inject.flags.path'),
      default: '.',
    }),
    install: Flags.boolean({
      description: t('commands.inject.flags.install'),
      default: true,
      allowNo: true,
    }),
    test: Flags.boolean({
      description: t('commands.inject.flags.test'),
      default: true,
      allowNo: true,
    }),
    format: Flags.boolean({
      description: 'Format generated code with Prettier',
      default: true,
      allowNo: true,
    }),
    ai: Flags.boolean({
      description:
        'Generate wiring code with the Anthropic API, billed to ANTHROPIC_API_KEY (default: the built-in generators)',
      default: false,
      allowNo: true,
    }),
    // `mlcl add --inject` passes the packages it added: how to call them is printed before the next
    // steps, so the steps are the output's last lines (an agent reading `| tail` sees them).
    guide: Flags.string({
      description: 'Print how to call these packages before the next steps',
      multiple: true,
      hidden: true,
    }),
    'max-chars': Flags.integer({
      description: 'Maximum total output characters to log',
      min: 0,
      hidden: true,
    }),
  }

  private outputBudget: { remaining: number } | undefined
  private activeWorkspaceBudget: { remaining: number } | undefined

  /**
   * Emit a line via `this.log` while strictly respecting both the command-wide
   * `--max-chars` ceiling and the active workspace share (if any).
   */
  private emitLog(message = ''): boolean {
    const cost = message.length + 1
    if (this.outputBudget !== undefined && cost > this.outputBudget.remaining) return false
    if (this.activeWorkspaceBudget !== undefined && cost > this.activeWorkspaceBudget.remaining) {
      return false
    }
    if (this.outputBudget !== undefined) this.outputBudget.remaining -= cost
    if (this.activeWorkspaceBudget !== undefined) this.activeWorkspaceBudget.remaining -= cost
    this.log(message)
    return true
  }

  /** Remaining character budget for the active workspace (or overall command). */
  private remainingLogChars(): number | undefined {
    if (this.outputBudget === undefined) return undefined
    if (this.activeWorkspaceBudget === undefined) return this.outputBudget.remaining
    return Math.min(this.outputBudget.remaining, this.activeWorkspaceBudget.remaining)
  }

  /**
   * Report a refusal/cancellation message: uses Clack `p.cancel` normally, or a strictly
   * character-bounded stdout line when `--max-chars` is set so Clack chrome never exceeds the cap.
   */
  private cancelOrLog(message: string): void {
    if (this.outputBudget === undefined) {
      p.cancel(message)
      return
    }
    const avail = this.remainingLogChars() ?? 0
    if (avail <= 1) return
    const singleLine = message.replace(/\s+/g, ' ').trim()
    const maxText = avail - 1
    const bounded =
      singleLine.length <= maxText
        ? singleLine
        : maxText <= 3
          ? singleLine.slice(0, maxText)
          : `${singleLine.slice(0, maxText - 3).trimEnd()}...`
    this.emitLog(bounded)
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(Inject)
    this.outputBudget =
      flags['max-chars'] !== undefined ? { remaining: flags['max-chars'] } : undefined
    this.activeWorkspaceBudget = undefined
    let target = resolve(flags.path === '.' ? process.cwd() : flags.path)
    const pythonRoot = detectPythonProject(target)
    const app = pythonRoot && join(dirname(pythonRoot), 'app')
    if (
      app &&
      existsSync(join(app, 'package.json')) &&
      (target === app ||
        (flags.molecule?.length &&
          flags.molecule.every((name) => name.startsWith('@molecule/app-'))))
    ) {
      flags.path = target = app
    } else if (pythonRoot) {
      if (flags.ai || flags.force)
        this.error('Python injection generates wiring from the registry.')
      if (flags['dry-run']) {
        this.emitLog(`Would wire selected Python packages in ${pythonRoot}`)
        return
      }
      await changePythonProject(pythonRoot, flags.molecule ?? [], 'inject')
      this.emitLog(`Wired Python packages in ${pythonRoot}`)
      return
    }
    await withProjectLock(
      npmInstallRoot(target),
      async () => {
        const targets = await this.resolveWorkspaceTargets(target, flags)
        if (targets.length === 1) {
          await this.injectWith(targets[0])
          return
        }
        let allOk = true
        const guideWeight = (ws: Interfaces.InferredFlags<typeof Inject.flags>): number =>
          Math.max(1, ws.guide?.length ?? 0)
        let remainingWeight = targets.reduce((sum, ws) => sum + guideWeight(ws), 0)
        for (let idx = 0; idx < targets.length; idx++) {
          const wsFlags = targets[idx]!
          const rel = relative(target, wsFlags.path) || '.'
          const styledHeader = chalk.bold(`[${rel}]`)
          if (this.outputBudget !== undefined) {
            const totalLeft = this.outputBudget.remaining
            const weight = guideWeight(wsFlags)
            const wsShare =
              idx === targets.length - 1 || remainingWeight <= weight
                ? totalLeft
                : Math.min(
                    totalLeft,
                    Math.max(0, Math.floor((totalLeft * weight) / remainingWeight)),
                  )
            remainingWeight = Math.max(0, remainingWeight - weight)
            this.activeWorkspaceBudget = { remaining: wsShare }
          }
          try {
            const avail = this.remainingLogChars()
            if (avail === undefined || avail > styledHeader.length + 24) {
              this.emitLog('')
              this.emitLog(styledHeader)
            }
            const ok = await this.injectWith(wsFlags, { exitOnError: false })
            if (!ok) allOk = false
          } finally {
            this.activeWorkspaceBudget = undefined
          }
        }
        if (!allOk) this.exit(1)
      },
      {
        onWait: (pid) => this.emitLog(t('commands.add.messages.waitingForLock', { pid })),
      },
    )
  }

  /**
   * When invoked from a full-stack project root whose own manifest declares no
   * `@molecule/*` dependencies (all packages live in `api/` and/or `app/`),
   * route injection to the matching child workspace(s) instead of finding zero
   * molecules at the root.
   */
  private async resolveWorkspaceTargets(
    target: string,
    flags: Interfaces.InferredFlags<typeof Inject.flags>,
  ): Promise<Interfaces.InferredFlags<typeof Inject.flags>[]> {
    const apiDir = existsSync(join(target, 'api', 'package.json')) ? join(target, 'api') : undefined
    const appDir = existsSync(join(target, 'app', 'package.json')) ? join(target, 'app') : undefined
    if (!apiDir && !appDir) return [flags]

    const rootPending = await this.findPendingMolecules(target)
    if (rootPending.length > 0) return [flags]

    const splitGuides = (
      guideList: readonly string[] | undefined,
    ): { api: string[]; app: string[]; other: string[] } => {
      const api: string[] = []
      const app: string[] = []
      const other: string[] = []
      for (const name of [...new Set(guideList ?? [])]) {
        const stack = getPackageStack(name)
        if (stack === 'api' && apiDir) api.push(name)
        else if (stack === 'app' && appDir) app.push(name)
        else other.push(name)
      }
      return { api, app, other }
    }
    const guides = splitGuides(flags.guide)

    if (flags.molecule?.length) {
      const unique = [...new Set(flags.molecule)]
      const apiMolecules: string[] = []
      const appMolecules: string[] = []
      const otherMolecules: string[] = []
      for (const name of unique) {
        const stack = getPackageStack(name)
        if (stack === 'api' && apiDir) apiMolecules.push(name)
        else if (stack === 'app' && appDir) appMolecules.push(name)
        else otherMolecules.push(name)
      }
      const routed: Interfaces.InferredFlags<typeof Inject.flags>[] = []
      if (apiMolecules.length > 0 && apiDir)
        routed.push({
          ...flags,
          path: apiDir,
          molecule: apiMolecules,
          guide: flags.guide ? guides.api : undefined,
        })
      if (appMolecules.length > 0 && appDir)
        routed.push({
          ...flags,
          path: appDir,
          molecule: appMolecules,
          guide: flags.guide ? guides.app : undefined,
        })
      if (otherMolecules.length > 0)
        routed.push({
          ...flags,
          molecule: otherMolecules,
          guide: flags.guide ? guides.other : undefined,
        })
      return routed.length > 0 ? routed : [flags]
    }

    const routed: Interfaces.InferredFlags<typeof Inject.flags>[] = []
    for (const dir of [apiDir, appDir]) {
      if (!dir) continue
      const pending = await this.findPendingMolecules(dir)
      if (pending.length > 0) {
        routed.push({
          ...flags,
          path: dir,
          guide: flags.guide ? (dir === apiDir ? guides.api : guides.app) : undefined,
        })
      }
    }
    return routed.length > 0 ? routed : [flags]
  }

  /**
   * Inject, under the project lock.
   *
   * @param flags - The command flags.
   * @param options - Controls whether errors immediately exit the process.
   * @returns `true` when injection completed without errors, `false` otherwise.
   */
  private async injectWith(
    flags: Interfaces.InferredFlags<typeof Inject.flags>,
    options: { exitOnError?: boolean } = {},
  ): Promise<boolean> {
    // AI code generation only on request: a key in the environment is usually the
    // calling agent's own, and each request is billed to it and slows the injection.
    const { disableAI, enableAI } = await import('../lib/ai.js')
    if (flags.ai) enableAI()
    else disableAI()

    const quietChrome = this.outputBudget !== undefined
    if (!quietChrome) {
      p.intro(chalk.bgCyan(` ${t('commands.inject.labels.intro')} `))
    }

    const spinner = createSpinner(process.stdout, { silent: quietChrome })

    const projectPath = flags.path === '.' ? process.cwd() : flags.path

    // Step 1: Find molecules to inject
    spinner.start(t('commands.inject.spinners.finding'))

    const molecules = flags.molecule?.length
      ? [...new Set(flags.molecule)]
      : await this.findPendingMolecules(projectPath)

    spinner.stop(t('commands.inject.spinners.found', { count: molecules.length }))

    if (molecules.length === 0) {
      if (!quietChrome) p.outro(chalk.yellow(t('commands.inject.messages.noMolecules')))
      this.emitLog('')
      this.emitLog(
        t('commands.inject.messages.addHint', {
          command: chalk.cyan(`${CLI_COMMAND} add @molecule/api-resource-user`),
        }),
      )
      return true
    }

    // Step 2: Detect project type and framework
    const isAppProject = await this.detectAppProject(projectPath)

    // The manifest is load-bearing from here on (framework detection, project
    // name for the .env guidance) — and an injectable project always has one.
    // Every other reader in this command treats a missing/unparseable manifest
    // as a handled condition; proceeding past this read would plan and write
    // into a directory that declares nothing, so fail with the reason instead
    // of a raw ENOENT/SyntaxError stack.
    let projectPkg: {
      name?: string
      type?: string
      main?: string
      scripts?: Record<string, string>
      molecule?: { framework?: string; projectType?: string }
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    try {
      projectPkg = JSON.parse(await readFile(join(projectPath, 'package.json'), 'utf-8'))
    } catch (error) {
      this.error(
        `Cannot inject into ${projectPath}: package.json is missing or unparseable (${String(error)})`,
        { exit: 1 },
      )
    }
    const projectDeps = { ...projectPkg.dependencies, ...projectPkg.devDependencies }
    // The exact version this PROJECT pins for `name`. The injector's migration
    // planner reads the package copy it resolves and writes that copy's SQL into
    // the project; binding it to the manifest's own pin is what keeps a stale
    // fleet install above the project from contributing ANOTHER release's schema
    // (r7 acceptance review, N1).
    //
    // A RANGE names a set, not nothing: it binds to the copy Node resolves for
    // the project when that copy is inside the range (the version the app runs
    // today), else to the registry's own pin when that is inside it — and is
    // refused when nothing available satisfies it, instead of silently writing
    // whichever release is on disk (P18 r11 review, R11-6). A spec that names no
    // evaluable version (`file:`, `workspace:*`, a dist-tag) stays UNBOUND and
    // keeps the nearest-copy behaviour (r10 review, K10/K11).
    const pinBindings = new Map<string, IntendedVersionBinding>()
    const bindingFor = (name: string): IntendedVersionBinding => {
      const cached = pinBindings.get(name)
      if (cached) return cached
      const binding = bindIntendedVersion({
        packageName: name,
        pin: projectDeps[name],
        projectPath,
        registryPin: findRegistryPackage(name) ? getMoleculeVersion(name) : undefined,
      })
      pinBindings.set(name, binding)
      return binding
    }
    const pinnedVersion = (name: string): string | undefined => {
      const binding = bindingFor(name)
      return binding.kind === 'bound' ? binding.version : undefined
    }
    // What the planner should bind to: the exact version a bound pin selects,
    // the raw range for a refused one (the planner re-binds it and refuses with
    // the same actionable message), or nothing when the pin names no version.
    const schemaPin = (name: string): string | undefined => {
      const binding = bindingFor(name)
      if (binding.kind === 'bound') return binding.version
      if (binding.kind === 'refused') return projectDeps[name]
      return undefined
    }
    // A project Molecule did not create: its package.json has no `molecule.projectType`
    // (every scaffold and template writes one before its first inject). It already has its
    // own entry point, router, tests and CI, so inject adds only what the packages need —
    // see `existingProjectFiles`.
    const existingProject = !projectPkg.molecule?.projectType
    const language = projectLanguage(projectPath, projectPkg)
    const framework = detectAppFramework(projectDeps, projectPkg.molecule)
    const sharedSubdir = framework ? getSharedCodeDir(framework) : undefined
    const bondsBase = sharedSubdir
      ? join(projectPath, 'src', sharedSubdir, 'bonds')
      : join(projectPath, 'src', 'bonds')

    // Step 3: Generate per-molecule injection plans
    spinner.start(t('commands.inject.spinners.planning'))

    const planOptions = (name: string): PlanInjectionOptions => ({
      versions: { [name]: schemaPin(name) },
    })
    const plans: InjectionPlan[] = []
    for (const molecule of molecules) {
      const plan = await planInjection(molecule, projectPath, sharedSubdir, planOptions(molecule))
      plans.push(plan)
    }

    // Resolve default providers for core packages pulled in via peer deps
    const defaultProviderMolecules = await resolveDefaultProvidersFromPlans(
      plans,
      molecules,
      projectPath,
      Object.keys(projectDeps).filter((name) => name.startsWith('@molecule/')),
    )
    for (const dp of defaultProviderMolecules) {
      if (!molecules.includes(dp)) {
        molecules.push(dp)
        plans.push(await planInjection(dp, projectPath, sharedSubdir, planOptions(dp)))
      }
    }

    // Resolve locale packages for all selected molecules. `loadRegistry()`
    // always returns an array (an empty one when the registry declares nothing),
    // so this used to sit behind an always-true `if (registryForLocales)` —
    // dead code that implied a missing registry takes some other path. It does
    // not: an empty registry simply resolves no locale packages.
    const localeMolecules = resolveLocalePackages(molecules, loadRegistry())
    for (const lp of localeMolecules) {
      if (!molecules.includes(lp)) {
        molecules.push(lp)
        plans.push(await planInjection(lp, projectPath, sharedSubdir, planOptions(lp)))
      }
    }

    // A plan whose package could not be resolved (not found in node_modules,
    // the file: path, or the registry; or unreadable) has no files, no
    // dependencies and no bond setup — it contributes NOTHING to execution or
    // to the synthesized holistic files. Executing it anyway reported a full
    // success while it injected nothing. Record why each failed and drop it
    // from the plan set. This runs after the default-provider and locale plans
    // are added too — an auto-added bond whose package is not installed fails
    // resolution the same way and must not slip past the filter.
    //
    // The `molecules` list is NOT filtered: it is what the target manifest
    // DECLARES, and the steps below that are derived from the manifest rather
    // than from the plans — above all the migration runner — must still run for
    // a declared-but-unresolved package. `mlcl add --dev <database> --no-install`
    // (or a failed install) leaves exactly that state, and the runner has to
    // land and be backed there or the project does not boot.
    const resolutionFailures: { molecule: string; detail: string }[] = []
    const resolvablePlans = plans.filter((plan) => {
      if (plan.moleculePackage) return true
      resolutionFailures.push({
        molecule: plan.molecule,
        detail: plan.conflicts.map((c) => `${c.path}: ${c.message}`).join('; ') || plan.molecule,
      })
      return false
    })
    plans.length = 0
    plans.push(...resolvablePlans)
    // A provider installed because another provider of its core builds on it gets no bond of
    // its own: two setters for one core leave the last setup call in charge.
    for (const { base, extendedBy } of withholdBaseProviderBonds(plans)) {
      this.emitLog(
        chalk.gray(
          `  ${base} stays installed for ${extendedBy}, which builds on it; no bond of its own`,
        ),
      )
    }
    for (const failure of resolutionFailures) {
      // An explicit `-m` selection that is neither installed nor pinned has no
      // version to bind to, and `inject` has no version flag to bind it with (r7
      // review, L3). The action that CAN resolve one is `mlcl add`, which writes
      // the registry pin; telling the operator to run `npm install` would be
      // advice about a package the manifest does not name.
      const unpinnedSelection =
        (flags.molecule ?? []).includes(failure.molecule) &&
        bindingFor(failure.molecule).kind === 'unbound'
      this.warn(
        unpinnedSelection
          ? t('commands.inject.messages.packageNotInstalled', {
              name: failure.molecule,
              command: chalk.cyan(`${CLI_COMMAND} add ${failure.molecule}`),
            })
          : `Could not resolve ${failure.detail} — its files, dependencies and bond wiring were NOT injected. ` +
              `Install it (npm install) and re-run \`${CLI_COMMAND} inject\`.`,
      )
    }

    // Plan-level notes are warnings, not failures: a stale installed copy whose
    // own dependency metadata was therefore not written still injects. They go
    // through `this.warn` (stderr) rather than the summary block so `create`,
    // which runs this command as a CHILD with `stdio: 'pipe'`, can forward them
    // — a silent gap on a successful scaffold is how a 2.0.0 pin ended up beside
    // a 1.0.0 copy's peers (r10 acceptance review, F11).
    for (const warning of plans.flatMap((plan) => plan.warnings ?? [])) this.warn(warning)

    // With a request unresolved, the holistic files are NOT regenerated:
    // router.ts is synthesized from the resource PLANS and bonds/index.ts from
    // the PLANS' bond setups, so regenerating them from a plan set missing a
    // requested package would silently drop that package's routes and bond
    // wiring from a project that already has them — and with nothing resolved
    // at all they came back as empty shells over a working project. Only the
    // manifest-derived migration runner is safe to write in that state (see
    // `filesToWrite` below).
    const holisticSynthesisAllowed = resolutionFailures.length === 0

    // One migration per table across the whole run. Every plan was built before
    // anything was written, so the planner's own check against `migrations/` saw
    // an empty folder for all of them and two packages shipping the same table
    // (article ships the `follows`/`reactions` DDL follow/reaction also ship)
    // each planned a file for it — X0 flash-m93 scaffolded both pairs. Runs
    // before the failures below are collected, so a pair whose SQL DISAGREES
    // fails the request through the same channel an unreadable file does.
    dedupePlannedMigrations(plans)

    if (!isAppProject) {
      const selectedPackages = flags.molecule ?? []
      const registryPackages = loadRegistry()
      const dbPkgName = await projectDatabasePackage(projectPath)
      const dbEntry = dbPkgName ? registryPackages.find((pkg) => pkg.name === dbPkgName) : undefined
      const fkActionSupport = providerSqlCapabilities(dbEntry)?.['fk-referential-action']?.support
      orderAndLinkPlannedMigrations(plans, {
        allowForeignKeyCascade: fkActionSupport !== 'unsupported',
        dialect: dialectOfDatabasePackage(dbPkgName),
        migrationsDir: join(projectPath, 'migrations'),
      })
      const planFor = (name: string): InjectionPlan | undefined =>
        plans.find((plan) => plan.molecule === name)
      // The version this invocation is pinning: the exact version the project's
      // pin selects (a range binds to the copy it selects, or to the registry pin
      // inside it), else the version of the copy the injector resolved (a `-m`
      // package the manifest does not carry yet). A refused range is reported
      // as a problem rather than passed on as the copy's version.
      const intendedVersion = (name: string): string | undefined =>
        pinnedVersion(name) ?? planFor(name)?.moleculePackage?.version

      const extraSetup: SetupSqlSource[] = []
      const setupProblems: SetupSqlProblem[] = []
      for (const name of selectedPackages) {
        const entry = registryPackages.find((pkg) => pkg.name === name)
        const plan = planFor(name)
        if (!entry || entry.tables.length === 0) continue
        const binding = bindingFor(name)
        if (binding.kind === 'refused') {
          setupProblems.push({ source: name, packageName: name, message: binding.message })
          continue
        }
        // The injector's own migration planner covers resource packages; an
        // existing migration already covering their tables means nothing is
        // written for them here either.
        if (
          plan &&
          (plan.migrations.length > 0 ||
            plan.conflicts.some((conflict) => conflict.resolution === 'skip'))
        ) {
          continue
        }
        const resolution = await resolveSetupSqlSources({
          projectPath,
          packageNames: [name],
          versions: { [name]: intendedVersion(name) },
          packages: registryPackages,
        })
        setupProblems.push(...resolution.problems)
        extraSetup.push(...resolution.sources)
      }
      if (setupProblems.length > 0) {
        spinner.stop()
        this.cancelOrLog(
          [
            'Cannot write the database setup SQL this injection needs:',
            ...setupProblems.map((problem) => `  - ${problem.message}`),
          ].join('\n'),
        )
        this.exit(1)
      }

      // The destination rule is the copier's, shared (r7 review, L1): this writer
      // names files by basename too, so two declarations can target one file.
      // Identical bytes are one file written once; different bytes are a silent
      // overwrite. Decide every destination BEFORE the preflight and before the
      // first write, so a conflict leaves `__setup__/` untouched.
      //
      // The directory is not empty on a SECOND run, so the files already there
      // are part of the same decision (r10 acceptance review, F6): an earlier
      // `inject -m util-a` wrote `__setup__/shared.sql`, and a later
      // `inject -m util-b` shipping a different `shared.sql` used to erase it
      // silently. Same bytes are left alone; the same package replacing its OWN
      // earlier file (the header line records the owner) is an upgrade; anything
      // else is refused before either file is touched.
      const setupHeader = extraSetup.length
        ? migrationDialectHeader(await projectDatabasePackage(projectPath))
        : ''
      const setupDestinations = planSetupSqlDestinations(extraSetup, {
        header: setupHeader,
        existing: await readSetupSqlFiles(join(projectPath, '__setup__')),
      })
      const setupDestinationConflicts = [
        ...setupDestinations.conflicts.map((conflict) =>
          describeSetupSqlDestinationConflict(conflict),
        ),
        ...setupDestinations.existingConflicts.map((conflict) =>
          describeSetupSqlExistingFileConflict(conflict),
        ),
      ]
      if (setupDestinationConflicts.length > 0) {
        spinner.stop()
        this.cancelOrLog(
          [
            'Cannot write the database setup SQL this injection needs:',
            ...setupDestinationConflicts.map((conflict) => `  - ${conflict}`),
          ].join('\n'),
        )
        this.exit(1)
      }

      const plannedSources: SetupSqlSource[] = plans.flatMap((plan) =>
        plan.migrations.map((migration) => ({
          source: `${plan.molecule}:${migration.name}`,
          packageName: plan.molecule,
          sqlFile: migration.name,
          sql: migration.content,
          origin: 'planned' as const,
        })),
      )

      try {
        await assertDdlCompatibility({
          projectPath,
          sqlDirs: [join(projectPath, '__setup__'), join(projectPath, 'migrations')],
          sqlSources: [...plannedSources, ...extraSetup],
          packages: registryPackages,
          // The database comes from the MANIFEST, not from `-m`: an inject of
          // one resource package must be judged against the database the app
          // is bonded to (the same manifest ∪ caller union
          // `readMigrateRunner` renders from).
          database: databasePackageOf([...molecules, ...Object.keys(projectDeps)]) ?? undefined,
        })
      } catch (error) {
        spinner.stop()
        this.cancelOrLog(error instanceof Error ? error.message : String(error))
        // A DDL refusal is not one of the failures a partial inject may carry on
        // from: the app would never boot. A dedicated status lets `create` (which
        // runs this command as a CHILD) fail the scaffold without reading prose.
        this.exit(DDL_INCOMPATIBLE_EXIT)
      }

      // Only after the preflight passed. Additive and idempotent: the runner
      // replays `__setup__/*.sql` after `migrations/`, and the same bytes are
      // judged from disk on the next run. The content includes the owner line
      // the planner read above, so the next run recognizes this package's file.
      if (setupDestinations.destinations.length > 0) {
        await mkdir(join(projectPath, '__setup__'), { recursive: true })
        for (const destination of setupDestinations.destinations) {
          await writeFile(
            join(projectPath, '__setup__', destination.destination),
            setupSqlFileContent(destination, setupHeader),
          )
        }
      }
    }

    // A migration whose SQL the package could not provide fails the request
    // too (its table would be missing at runtime), but it does NOT gate the
    // holistic files: router.ts and bonds/index.ts are synthesized from the
    // plans, and an unreadable SQL file changes no plan's routes or bond
    // wiring — the survivors' output is correct as-is.
    const migrationFailures = plans.flatMap((plan) => plan.migrationFailures ?? [])
    for (const failure of migrationFailures) {
      this.warn(
        `Could not read a migration: ${failure} — its migration was NOT injected. ` +
          `Reinstall the package (npm install) and re-run \`${CLI_COMMAND} inject\`.`,
      )
    }

    // Filter peer dependencies whose runtime a bundler alias supplies.
    if (framework) {
      const excludedPeers = loadAppFrameworks()[framework]?.excludePeerDependencies
      if (excludedPeers?.length) {
        filterExcludedPeerDependencies(plans, excludedPeers)
      }
    }

    // Synthesize holistic project files (router.ts, server.ts, wrappers, bonds)
    // Remove individual bonds/index.ts modify operations — synthesize handles it
    const bondsIndexPath = join(bondsBase, 'index.ts')
    for (const plan of plans) {
      plan.files = plan.files.filter(
        (f) => f.targetPath !== bondsIndexPath || f.action !== 'modify',
      )
    }

    const registryPackages = loadRegistry()
    // An API can serve a feature the app workspace consumes. Only the API's own
    // packages join its injection plans, even when the app's declarations enable routes.
    const appDir = !isAppProject ? siblingWorkspace(projectPath, 'app') : undefined
    const appPkg: typeof projectPkg = appDir
      ? JSON.parse(await readFile(join(appDir, 'package.json'), 'utf8'))
      : {}
    const optionalFeatures = deriveOptionalFeatures(
      [
        ...molecules,
        ...Object.keys(projectDeps),
        ...Object.keys({ ...appPkg.dependencies, ...appPkg.devDependencies }),
      ],
      registryPackages,
      [
        ...recordedOptionalFeatures(projectPkg.molecule),
        ...recordedOptionalFeatures(appPkg.molecule),
      ],
    )
    // A named package that brings an optional feature (an email transport brings `emails`) turns
    // on routes another package of the project marks with it (the user resource's password reset):
    // that package joins the synthesis, never the execution, so its router mounts them and its
    // editable router gains their code. An add of an email transport wired the bond and mounted no
    // reset route.
    const featurePlans: InjectionPlan[] = []
    if (flags.molecule?.length && !isAppProject) {
      const beforeFeatures = deriveOptionalFeatures(
        [
          ...Object.keys(projectDeps).filter((name) => !molecules.includes(name)),
          ...Object.keys({ ...appPkg.dependencies, ...appPkg.devDependencies }),
        ],
        registryPackages,
        [
          ...recordedOptionalFeatures(projectPkg.molecule),
          ...recordedOptionalFeatures(appPkg.molecule),
        ],
      )
      const features = new Set(
        [...optionalFeatures].filter((feature) => !beforeFeatures.has(feature)),
      )
      for (const name of Object.keys(projectDeps)) {
        if (molecules.includes(name)) continue
        const pkg = registryPackages.find((entry) => entry.name === name)
        if (!pkg?.routes.some((route) => route.optional && features.has(route.optional))) continue
        const plan = await planInjection(name, projectPath, sharedSubdir, planOptions(name))
        if (plan.moleculePackage) featurePlans.push(plan)
      }
    }
    const synthesisPlans = [...plans, ...featurePlans]
    const synthesisMolecules = [...molecules, ...featurePlans.map((plan) => plan.molecule)]
    const syntheticFiles = isAppProject
      ? synthesizeAppProjectFiles(plans, molecules, projectPath, registryPackages, sharedSubdir)
      : await synthesizeProjectFiles(
          synthesisPlans,
          synthesisMolecules,
          projectPath,
          registryPackages,
          undefined,
          { optionalFeatures },
        )
    // An app loads a companion locale bond in its i18n bond, which is the i18n core's default
    // bond: synthesized from the named packages alone it is not written at all, so an add that
    // brought a locale bond left it unloaded. Render it from every package the project declares,
    // and the merge below adds the loaders the project's copy lacks.
    const i18nBondPath = join(bondsBase, appI18nBondFile())
    if (
      isAppProject &&
      flags.molecule?.length &&
      installedLocaleBonds(molecules, 'app').length > 0 &&
      !syntheticFiles.some((file) => file.targetPath === i18nBondPath)
    ) {
      const declared = Object.keys(projectDeps).filter((name) => name.startsWith('@molecule/'))
      const whole = synthesizeAppProjectFiles(
        plans,
        [...new Set([...declared, ...molecules])],
        projectPath,
        registryPackages,
        sharedSubdir,
      )
      const i18nBond = whole.find((file) => file.targetPath === i18nBondPath)
      if (i18nBond) syntheticFiles.push(i18nBond)
    }

    // Only the manifest-derived migration runner may be REWRITTEN while a
    // request is unresolved: every other synthesized file is derived from the
    // plans, so regenerating it would drop the unresolved package's routes /
    // bond wiring from a project that already has them (with nothing resolved
    // at all, server.ts / router.ts / bonds/index.ts came back as empty shells
    // over a working project). Files that do not exist yet are still created —
    // nothing to lose, and the post-injection validator requires them — and the
    // runner is rendered from the target project's own manifest (see
    // synthesizeProjectFiles), so it is correct regardless of what resolved.
    const projectFiles = existingProject
      ? existingProjectFiles(syntheticFiles, projectPath, language)
      : syntheticFiles
    if (existingProject && language !== 'typescript')
      for (const plan of plans) plan.files = plan.files.map((file) => inLanguage(file, language))
    const migrateRunnerPath = inLanguage(
      {
        action: 'create',
        targetPath: join(projectPath, 'src', 'scripts', 'migrate.ts'),
        description: '',
      },
      existingProject ? language : 'typescript',
    ).targetPath
    // Adding named packages (`-m`, which `mlcl add --inject` passes) synthesizes the
    // shared files from those packages alone, so an existing copy is never replaced by
    // one: the API's setupBonds(), locale list and router get the new packages' lines
    // merged in, and every other existing file stays as it is. Only files rendered from
    // the whole manifest or the existing file (the migration runner, the app's provider
    // index and config) are written as synthesized. Replacing them made each
    // `mlcl add --inject` rewrite setupBonds() to wire the one new provider, dropping
    // every provider the project already had.
    const mergeFailures: string[] = []
    const addedWiring = (file: FileOperation): FileOperation[] => {
      // A synthesized `modify` is the project's own file with this inject's additions in it.
      if (!existsSync(file.targetPath) || file.action === 'modify') return [file]
      const inProject = (path: string): string =>
        existingProject
          ? inLanguage({ action: 'create', targetPath: path, description: '' }, language).targetPath
          : path
      // The synthesizer already extends a TypeScript app's provider index (it reads index.ts);
      // a JavaScript one is extended here.
      const appIndexMerged = isAppProject && existingProject && language !== 'typescript'
      const rendered = [
        migrateRunnerPath,
        ...(isAppProject && !appIndexMerged ? [bondsIndexPath] : []),
        ...(isAppProject
          ? [inProject(join(projectPath, 'src', sharedSubdir ?? '', 'config.ts'))]
          : []),
      ]
      if (rendered.includes(file.targetPath)) return [file]
      const merge = new Map<string, (existing: string, generated: string) => string>(
        isAppProject
          ? [
              ...(appIndexMerged ? ([[inProject(bondsIndexPath), extendAppBonds]] as const) : []),
              // A companion locale bond the add declares is loaded, not only installed.
              [inProject(join(bondsBase, appI18nBondFile())), extendAppLocales],
            ]
          : [
              [inProject(bondsIndexPath), extendApiBonds],
              [inProject(join(bondsBase, `${API_LOCALES_BOND}.ts`)), extendApiLocales],
              [inProject(join(projectPath, 'src', 'App', 'router.ts')), extendApiRouter],
            ],
      ).get(file.targetPath)
      if (!merge || file.content === undefined) return []
      try {
        const existing = readFileSync(file.targetPath, 'utf8')
        const merged = merge(existing, file.content)
        // Keep a sorted import block sorted (scaffolds lint it); leave any other order alone.
        const content =
          sortImportStatements(existing, file.targetPath) === existing
            ? sortImportStatements(merged, file.targetPath)
            : merged
        return content === existing ? [] : [{ ...file, content }]
      } catch (error) {
        mergeFailures.push(error instanceof Error ? error.message : String(error))
        return []
      }
    }
    // A bare inject (what `mlcl add` without --inject says to run) keeps the project's copies
    // the same way: only `--force`, which `mlcl create` passes, writes every file as rendered.
    // Writing over them replaced a created app's auth bond, and the HTTP client bonded in it,
    // with a plain JWT client.
    const filesToWrite = !holisticSynthesisAllowed
      ? projectFiles.filter((f) => f.targetPath === migrateRunnerPath || !existsSync(f.targetPath))
      : flags.molecule?.length || existingProject || !flags.force
        ? projectFiles.flatMap(addedWiring)
        : projectFiles
    for (const failure of mergeFailures) this.warn(failure)

    spinner.stop(t('commands.inject.spinners.planned'))

    // Step 4: Show the plan to someone asked to confirm it, or who asked for it (--dry-run). A run
    // with no one to ask (--force, or no TTY: agents, CI, the molecule MCP server) reports the files
    // it wrote once it is done instead: the plan, with absolute paths, was 2.6 KB of a 4.3 KB
    // `mlcl add --inject` result in the r18 add eval, ahead of the usage the agent needed.
    const previewing =
      flags['dry-run'] ||
      (!flags.force && this.outputBudget === undefined && process.stdin.isTTY === true)
    if (previewing) {
      this.emitLog('')
      this.emitLog(chalk.bold(t('commands.inject.labels.injectionPlan')))
      this.emitLog('')
    }

    // Show per-molecule plans (bond files, middleware files, migrations, deps)
    for (const plan of previewing ? plans : []) {
      this.emitLog(chalk.cyan(`  ${plan.molecule}`))

      if (plan.moleculePackage) {
        this.emitLog(
          chalk.gray(
            `    ${t('commands.inject.labels.type', { type: plan.moleculePackage.type })}`,
          ),
        )
      }

      if (plan.files.length > 0) {
        this.emitLog(chalk.gray(`    ${t('commands.inject.labels.files')}`))
        for (const file of plan.files) {
          const icon =
            file.action === 'create'
              ? chalk.green('+')
              : file.action === 'modify'
                ? chalk.yellow('~')
                : file.action === 'transform'
                  ? chalk.magenta('⟳')
                  : file.action === 'delete'
                    ? chalk.red('-')
                    : chalk.blue('→')
          this.emitLog(`      ${icon} ${file.targetPath}`)
          this.emitLog(chalk.gray(`        ${file.description}`))
        }
      }

      if (plan.dependencies.length > 0) {
        this.emitLog(chalk.gray(`    ${t('commands.inject.labels.dependencies')}`))
        for (const dep of plan.dependencies) {
          this.emitLog(`      ${chalk.blue('+')} ${dep.name}@${dep.version}`)
        }
      }

      if (plan.migrations.length > 0) {
        this.emitLog(chalk.gray(`    ${t('commands.inject.labels.migrations')}`))
        for (const migration of plan.migrations) {
          this.emitLog(
            `      ${chalk.magenta('+')} ${migration.name} (table: ${migration.tableName})`,
          )
        }
      }

      if (plan.moleculePackage?.routes && plan.moleculePackage.routes.length > 0) {
        this.emitLog(chalk.gray(`    ${t('commands.inject.labels.routes')}`))
        for (const route of plan.moleculePackage.routes) {
          this.emitLog(
            `      ${chalk.cyan(route.method.toUpperCase().padEnd(6))} ${route.path}${route.optional ? chalk.gray(` [${route.optional}]`) : ''}`,
          )
        }
      }

      if (plan.bondSetup) {
        this.emitLog(chalk.gray(`    ${t('commands.inject.labels.bondSetup')}`))
        this.emitLog(
          `      ${chalk.green('⚡')} ${plan.bondSetup.providerPackage} → ${plan.bondSetup.interfacePackage}`,
        )
      }

      if (plan.conflicts.length > 0) {
        this.emitLog(chalk.yellow(`    ${t('commands.inject.labels.conflicts')}`))
        for (const conflict of plan.conflicts) {
          this.emitLog(`      ${chalk.yellow('!')} ${conflict.path}: ${conflict.message}`)
        }
      }

      this.emitLog('')
    }

    // A conflict is shown either way: it is what the run will not do.
    if (!previewing)
      for (const plan of plans)
        for (const conflict of plan.conflicts)
          this.emitLog(`  ${chalk.yellow('!')} ${conflict.path}: ${conflict.message}`)

    // Show synthesized holistic files — the ones that will actually be
    // written, so an unresolved request never previews files it will skip.
    if (previewing && filesToWrite.length > 0) {
      this.emitLog(chalk.cyan(`  ${t('commands.inject.labels.generatedFiles')}`))
      this.emitLog(chalk.gray(`    ${t('commands.inject.labels.files')}`))
      for (const file of filesToWrite) {
        this.emitLog(`      ${chalk.green('+')} ${file.targetPath}`)
        this.emitLog(chalk.gray(`        ${file.description}`))
      }
      this.emitLog('')
    }

    // Check for blocking conflicts
    const blockingConflicts = plans.flatMap((p) =>
      p.conflicts.filter((c) => !c.resolution || c.resolution === 'skip'),
    )

    if (blockingConflicts.length > 0 && !flags.force) {
      this.emitLog(
        chalk.yellow(
          t('commands.inject.messages.conflictsFound', { count: blockingConflicts.length }),
        ),
      )
    }

    // Step 5: Execute (or dry-run)
    if (flags['dry-run']) {
      // Preview the .env append too — the real run appends the injected
      // packages' missing secrets, so the dry-run must show them.
      try {
        const rawName: unknown = projectPkg.name
        const projectName =
          typeof rawName === 'string' && rawName.length > 0
            ? (rawName.split('/').pop() ?? rawName)
            : 'my-app'
        const envPreview = await appendSecretsToEnvFile(
          projectPath,
          collectSecrets(plans.map((plan) => plan.moleculePackage).filter(Boolean)),
          isAppProject ? 'app' : 'api',
          projectName,
          { dryRun: true },
        )
        if (envPreview.appended.length > 0) {
          this.emitLog(chalk.cyan(`  ${t('commands.inject.labels.envDryRun')}`))
          for (const secret of envPreview.appended) {
            const note = secret.generated
              ? chalk.green(t('commands.inject.messages.envGenerated'))
              : chalk.yellow(t('commands.inject.messages.envNeedsSetup'))
            this.emitLog(`    ${chalk.green('+')} ${secret.name}: ${note}`)
          }
          if (envPreview.skipped.length > 0) {
            this.emitLog(
              chalk.gray(
                `    ${t('commands.inject.messages.envAlreadyPresent', { keys: envPreview.skipped.join(', ') })}`,
              ),
            )
          }
          this.emitLog('')
        }
      } catch (error) {
        this.warn(`Could not preview .env changes: ${error}`)
      }
      if (!quietChrome) p.outro(chalk.blue(t('commands.inject.messages.dryRunComplete')))
      return true
    }

    // Confirm. A confirm can never be answered when stdin isn't a TTY (agents,
    // CI, the molecule MCP server) — a piped-open stdin hangs the prompt
    // forever, an ignored one never resolves, so proceed with a logged notice.
    if (!flags.force && (!process.stdin.isTTY || this.outputBudget !== undefined)) {
      if (this.outputBudget === undefined) {
        this.emitLog(chalk.dim(t('commands.inject.messages.nonInteractiveProceed')))
      }
    } else if (!flags.force) {
      const proceed = await p.confirm({
        message: t('commands.inject.prompts.proceed'),
      })

      if (p.isCancel(proceed) || !proceed) {
        this.cancelOrLog(t('commands.inject.prompts.cancelled'))
        // oclif's exit throws, so the project lock this runs under is released on the way out.
        this.exit(0)
      }
    }

    // What an install would read before any write, so a run that changed none of it can skip one.
    const installInputsBefore = installInputs(projectPath)
    spinner.start(t('commands.inject.spinners.executing'))

    const errors: string[] = []
    const warnings: string[] = []
    // What this command wrote: the only files the formatter below may touch.
    const written: string[] = []
    // The same files, as the closing report names them.
    const created: string[] = []
    const modified: string[] = []

    // Execute per-molecule plans (bond files, middleware files, migrations, deps)
    for (const plan of plans) {
      const result = await executeInjection(plan, projectPath, {
        dryRun: flags['dry-run'],
        force: flags.force,
        autoInstall: false, // Defer npm install to after all plans
      })

      written.push(...result.filesCreated, ...result.filesModified)
      created.push(...result.filesCreated)
      modified.push(...result.filesModified)
      errors.push(...result.errors)
      warnings.push(...result.warnings)
    }

    // Execute synthesized holistic files (router.ts, server.ts, wrappers, bonds/index.ts).
    // The helper snapshots every target BEFORE the first write and restores on
    // failure — created files removed, pre-existing files (server.ts,
    // migrate.ts, … on a re-inject) put back — so a failed write leaves the
    // project unchanged, never worse.
    //
    // Skipped when a plan FAILED: the failed plan rolled back its own writes
    // (its bond file is gone again), and the synthesized bonds/index.ts was
    // built from ALL plans — writing it would export `./<name>.js` of a file
    // the rollback just removed, a TS2307 the project cannot compile. The
    // errors below fail the command (exit 1); the successful plans' files stay
    // but nothing references a missing module.
    //
    // `filesToWrite` is `syntheticFiles` except when a requested package could
    // not be resolved, where it narrows to the manifest-derived migration
    // runner — see `holisticSynthesisAllowed`.
    if (errors.length === 0) {
      const existed = new Set(
        filesToWrite.filter((file) => existsSync(file.targetPath)).map((file) => file.targetPath),
      )
      const synthesized = await writeSynthesizedFiles(filesToWrite)
      if (!synthesized.error)
        for (const path of synthesized.written) (existed.has(path) ? modified : created).push(path)
      // `written` names the files the loop wrote BEFORE the failing one; on a
      // failure those were all rolled back (they no longer exist), so they are
      // not listed (nor counted) in the summary.
      if (!synthesized.error) written.push(...synthesized.written)
      if (synthesized.error) {
        errors.push(synthesized.error)
      }
    }

    // Back the migration runner the synthesized files may just have written
    // (API projects only — the app synthesis ships no runner). The runner
    // statically imports its PGlite migrator from
    // @molecule/api-bonds-default-express — never a peer of a database bond,
    // so no inject plan declares it — and its browser-profile branch lazily
    // imports @molecule/api-database-pglite: a `mlcl add --dev … --inject`
    // hands over a manifest whose PGlite pin sits in devDependencies, which
    // production deploys prune. The create (`copySqlSetupScripts`) and swap
    // paths already route through ensureMigrateRunnerImports; this command is
    // the remaining writer of the runner. No-op for database-less projects
    // and manifests that already back the runner.
    //
    // A FAILURE here is an error, not a warning. The runner is already on disk
    // (writeSynthesizedFiles just landed it) and server.ts imports it at boot,
    // so it cannot be taken back — and the manifest write this step failed on
    // is what declared the packages that runner imports. Warning and carrying
    // on left exactly the project `8e1014958` fixed, with the exit status
    // saying success: tsc fails TS2307 and `db:setup` dies
    // ERR_MODULE_NOT_FOUND on a real install, far from the cause. The other
    // two writers of this pair treat it the same way (copySqlSetupScripts
    // lets it throw; syncMigrateRunner surfaces it from `mlcl swap`).
    if (!isAppProject) {
      try {
        await ensureMigrateRunnerImports(projectPath)
      } catch (error) {
        errors.push(
          `Could not declare src/scripts/migrate.ts's imports in ${join(projectPath, 'package.json')}: ` +
            `${error instanceof Error ? error.message : String(error)}. The runner on disk imports ` +
            'packages the manifest does not declare — fix the manifest (or its permissions) and re-run ' +
            `\`${CLI_COMMAND} inject\`; until then \`npm run build\` fails and the API cannot boot.`,
        )
      }
    }

    // The deferred install: the per-plan autoInstall above is disabled so a
    // multi-molecule inject runs npm ONCE, after every plan + synthesized file
    // has landed and the manifest is final. Without it the `--install` flag
    // (default true) promised an install that never ran — package.json named
    // packages node_modules did not have, and the unit tests below failed on
    // the missing modules instead of the injection. A failure warns and
    // continues (the same policy `mlcl add` uses); `--no-install` skips the
    // step and the next-steps hint names the manual install. A run that changed nothing an install
    // reads, in a tree that already holds every declared pin, has nothing to install (the inject
    // half of `mlcl add --inject`, whose add just installed): see ../lib/install-needed.ts.
    if (
      flags.install &&
      !(installInputs(projectPath) === installInputsBefore && installedAsDeclared(projectPath))
    ) {
      try {
        await npmInstall(npmInstallRoot(projectPath))
      } catch (error) {
        warnings.push(`npm install failed: ${error}`)
      }
    }

    spinner.stop(t('commands.inject.spinners.complete'))

    // Append the injected packages' secrets to the project's .env — a user
    // adding e.g. Stripe to an existing app gets the same commented
    // credential guidance (label / instructions / setup URL / example) that
    // `mlcl create` scaffolds. Existing keys are NEVER overwritten or
    // duplicated, so re-running inject appends nothing new.
    let envResult: EnvAppendResult | null = null
    try {
      const rawName: unknown = projectPkg.name
      const projectName =
        typeof rawName === 'string' && rawName.length > 0
          ? envProjectName(rawName.split('/').pop() ?? rawName)
          : 'my-app'
      envResult = await appendSecretsToEnvFile(
        projectPath,
        collectSecrets(plans.map((plan) => plan.moleculePackage).filter(Boolean)),
        isAppProject ? 'app' : 'api',
        projectName,
      )
    } catch (error) {
      warnings.push(`Could not append secrets to .env: ${error}`)
    }

    if (envResult && envResult.appended.length > 0) {
      this.emitLog('')
      this.emitLog(
        chalk.cyan(
          `  ${t(envResult.created ? 'commands.inject.labels.envCreated' : 'commands.inject.labels.envUpdated')}`,
        ),
      )
      for (const secret of envResult.appended) {
        const note = secret.generated
          ? chalk.green(t('commands.inject.messages.envGenerated'))
          : chalk.yellow(t('commands.inject.messages.envNeedsSetup'))
        this.emitLog(`    ${chalk.green('+')} ${secret.name}: ${note}`)
      }
      if (envResult.skipped.length > 0) {
        this.emitLog(
          chalk.gray(
            `    ${t('commands.inject.messages.envAlreadyPresent', { keys: envResult.skipped.join(', ') })}`,
          ),
        )
      }
    }

    // Sync static assets (font files, HTML font block) from installed packages
    if (isAppProject) {
      spinner.start(t('commands.inject.spinners.syncing'))
      try {
        await syncProjectAssets(projectPath)
        spinner.stop(t('commands.inject.spinners.synced'))
      } catch (error) {
        this.warn(`Asset sync skipped: ${error}`)
        spinner.stop(chalk.gray(t('commands.inject.spinners.syncSkipped')))
      }
    }

    // Post-injection validation
    if (isAppProject) await refreshAppTranslationCatalogs(projectPath)
    spinner.start(t('commands.inject.spinners.validating'))
    const validation = await validateInjectionOutput(projectPath, {
      existingProject,
      bondsIndex: inLanguage(
        { action: 'create', targetPath: bondsIndexPath, description: '' },
        existingProject ? language : 'typescript',
      ).targetPath,
    })
    spinner.stop(
      validation.valid
        ? t('commands.inject.spinners.validated')
        : chalk.yellow(t('commands.inject.spinners.validationIssues')),
    )

    warnings.push(...validation.warnings)
    errors.push(...validation.errors)

    // Format what this command wrote, never the project's own files: the project's
    // formatter (or none) owns those, and reformatting them put unrelated changes
    // into the user's diff on every `mlcl add --inject`.
    if (flags.format && validation.valid) {
      spinner.start(t('commands.inject.spinners.formatting'))
      try {
        await formatGeneratedFiles(projectPath, written)
        spinner.stop(t('commands.inject.spinners.formatted'))
      } catch (error) {
        this.warn(`Formatting skipped: ${error}`)
        spinner.stop(chalk.gray(t('commands.inject.spinners.formattingSkipped')))
      }
    }

    // Run the project's unit tests. A project Molecule did not create keeps its own test routine.
    let testsPassed = false
    let noTests = false
    const runsVitest = Boolean(
      projectPkg.devDependencies?.vitest ?? projectPkg.dependencies?.vitest,
    )
    if (flags.test && validation.valid && !existingProject && runsVitest) {
      spinner.start(t('commands.inject.spinners.testing'))
      const testResult = await this.runTests(projectPath)
      if (testResult.noTests) {
        noTests = true
        spinner.stop(chalk.gray(t('commands.inject.spinners.noTests')))
      } else if (testResult.success) {
        testsPassed = true
        spinner.stop(
          chalk.green(t('commands.inject.spinners.testsPassed', { summary: testResult.summary })),
        )
      } else {
        spinner.stop(chalk.yellow(t('commands.inject.spinners.testsFailed')))
        // ALWAYS an error, never only when there is output to quote. A run that failed WITHOUT
        // captured output — a suite that hung and was killed at the 60 s timeout having printed
        // nothing, or a child that never spawned (`runTests` reports both as `output: ''`) —
        // left `errors` empty, so the `this.exit(1)` at the bottom never ran and the command
        // exited 0 over a failed injection (an agent or CI job reads the status, not the spinner).
        errors.push(
          testResult.output
            ? `Unit tests failed:\n${testResult.output}`
            : 'Unit tests failed — the test run was killed or produced no output to quote. ' +
                'Run `npm test` in the project to see why.',
        )
      }
    }

    if (warnings.length > 0) {
      this.emitLog('')
      this.emitLog(chalk.yellow(t('commands.inject.labels.warnings')))
      for (const warning of warnings) {
        this.emitLog(`  ${chalk.yellow('!')} ${warning}`)
      }
    }

    // A request that could not fully resolve is a failed injection, not a
    // partial success: the unresolved package's files, dependencies and bond
    // wiring did NOT land (only the manifest-derived migration runner may have,
    // see `filesToWrite`). This merge sits AFTER the synthesis gate on purpose —
    // the survivors' holistic files are correct without the unresolved plan (it
    // contributed nothing to them) — so the survivors still synthesize, and the
    // exit status still says the request failed.
    errors.push(...resolutionFailures.map((failure) => failure.detail))
    errors.push(...migrationFailures)

    if (errors.length > 0) {
      this.emitLog('')
      this.emitLog(chalk.red(t('commands.inject.labels.errors')))
      for (const error of errors) {
        const fullErrorLine = `  ${chalk.red('•')} ${error}`
        if (!this.emitLog(fullErrorLine)) {
          const avail = this.remainingLogChars()
          if (avail !== undefined && avail >= 24) {
            this.emitLog(`${fullErrorLine.slice(0, avail - 4)}...`)
          }
        }
      }
    }

    // The AGENTS.md capability map lists the project's packages: keep it current.
    try {
      await refreshAgentsCapabilityMap(npmInstallRoot(projectPath))
    } catch (error) {
      this.warn(`Could not update the capability map in AGENTS.md: ${error}`)
    }

    if (flags.guide?.length) {
      const avail = this.remainingLogChars()
      // Reserve room for a compact file summary line when total output is bounded.
      const tailReserve =
        avail !== undefined ? (avail >= 160 ? Math.min(64, Math.floor(avail * 0.15)) : 0) : 0
      const remainingForGuide =
        avail !== undefined ? Math.max(0, avail - tailReserve - 1) : undefined
      if (remainingForGuide === undefined || remainingForGuide > 0) {
        const wired = JSON.parse(readFileSync(join(projectPath, 'package.json'), 'utf8')) as {
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        const guideRegistry = getRawRegistry()
        const installed = declaredNames(wired)
        const guidanceLines = batchAfterAddGuidance(
          flags.guide,
          installed,
          guideRegistry,
          (name, opts) => addedDeclarations(name, projectPath, guideRegistry, opts),
          { maxChars: remainingForGuide },
        )
        for (const line of guidanceLines) {
          this.emitLog(line)
        }
      }
    }

    // The counts are of the paths listed below: each plan that declares dependencies modifies
    // package.json, and a per-plan sum said "modified 4 files" above a list of one, which sent an
    // agent to git status to find the other three (harness eval `add`, 2026-11-25). The list comes
    // after the guide, next to the steps, so the end of the report (what a `| tail` keeps) says what
    // was written and what to do with it.
    if (!quietChrome) {
      p.outro(
        chalk.green(
          t('commands.inject.messages.summary', {
            created: new Set(created).size,
            modified: new Set(modified).size,
          }),
        ),
      )
    }
    if (!previewing) {
      const shown = (path: string): string => relative(process.cwd(), path) || path
      const createdPaths = [...new Set(created)]
      const modifiedPaths = [...new Set(modified)]
      // In a project Molecule did not create, the created files are the only new code: show it.
      const files = existingProject
        ? writtenCode(createdPaths, (path) => readFileSync(path, 'utf8'))
        : createdPaths.map((path) => ({ path, lines: [] }))
      const fileLines: string[] = []
      for (const file of files) {
        fileLines.push(`  ${chalk.green('+')} ${shown(file.path)}`)
        for (const line of file.lines) fileLines.push(`      ${chalk.dim(line)}`)
      }
      for (const path of modifiedPaths) fileLines.push(`  ${chalk.yellow('~')} ${shown(path)}`)
      const fileLinesCost = fileLines.reduce((sum, l) => sum + l.length + 1, 0)
      const availForFiles = this.remainingLogChars()
      if (availForFiles === undefined || fileLinesCost <= availForFiles) {
        for (const line of fileLines) this.emitLog(line)
      } else if (createdPaths.length > 0 || modifiedPaths.length > 0) {
        this.emitLog(`  Files: +${createdPaths.length} created, ~${modifiedPaths.length} modified`)
      }
    }

    const nextStepLines: string[] = ['', t('commands.inject.messages.nextSteps')]
    let stepNum = 1
    if (!flags.install) {
      nextStepLines.push(
        `  ${t('commands.inject.messages.runInstall', { num: stepNum++, command: chalk.cyan('npm install') })}`,
      )
    }
    // A project Molecule did not create runs none of the injected code until its entry file
    // calls the setup function: name the file and the exact lines.
    if (existingProject) {
      const inProject = (path: string): string =>
        inLanguage({ action: 'create', targetPath: path, description: '' }, language).targetPath
      for (const step of wiringSteps({
        projectPath,
        manifest: projectPkg,
        language,
        app: isAppProject,
        bondsIndex: inProject(bondsIndexPath),
        router: isAppProject ? undefined : inProject(join(projectPath, 'src', 'App', 'router.ts')),
        migrateRunner: isAppProject ? undefined : migrateRunnerPath,
      })) {
        nextStepLines.push(`  ${stepNum++}. ${step[0]}`)
        for (const line of step.slice(1)) nextStepLines.push(`       ${chalk.cyan(line)}`)
      }
    }
    if (!existingProject || projectPkg.scripts?.build)
      nextStepLines.push(
        `  ${t('commands.inject.messages.runBuild', { num: stepNum++, command: chalk.cyan('npm run build') })}`,
      )
    // An API with a start script is tried by starting it and calling a route. Stopping a server
    // started in the background with `pkill -f <pattern>` also matches the shell running that
    // command, which dies with it and loses every command after the kill (harness eval `add`:
    // Claude Code, 25 of 25 runs). Job control puts npm and the listener it starts in one process
    // group, which the trap stops when the command ends; a plain `kill` of npm leaves the listener.
    if (!isAppProject && projectPkg.scripts?.start) {
      nextStepLines.push(`  ${t('commands.inject.messages.tryServer', { num: stepNum++ })}`)
      nextStepLines.push(`       ${chalk.cyan(TRY_SERVER)}`)
    }
    if (!testsPassed && !noTests && (!existingProject || projectPkg.scripts?.test)) {
      nextStepLines.push(
        `  ${t('commands.inject.messages.runTest', { num: stepNum, command: chalk.cyan('npm test') })}`,
      )
    }
    const nextStepsCost = nextStepLines.reduce((sum, l) => sum + l.length + 1, 0)
    const availForSteps = this.remainingLogChars()
    if (availForSteps === undefined || nextStepsCost <= availForSteps) {
      for (const line of nextStepLines) this.emitLog(line)
    }

    // The errors are printed above; the exit status has to say so too, or an agent or CI job
    // reading it takes a failed injection for a success.
    if (errors.length > 0) {
      if (options.exitOnError !== false) this.exit(1)
      return false
    }
    return true
  }

  private async runTests(
    projectPath: string,
  ): Promise<{ success: boolean; noTests: boolean; summary: string; output?: string }> {
    try {
      // `--no`: a project without vitest installed (its install failed) gets npm's "missing
      // packages" error, never a download of the newest vitest in place of the project's pin.
      const result = await execa(
        'npx',
        ['--no', NPM_DIAGNOSTICS, 'vitest', 'run', '--reporter=verbose'],
        {
          cwd: projectPath,
          stdio: 'pipe',
          timeout: 60_000,
          // The timeout must take the whole TREE, not just `npx`. execa's default
          // kill signals the direct child only, and `npx` is a wrapper: the vitest
          // runner and its workers are its children, so a suite that hangs and is
          // killed at the timeout above left them running — reparented to init,
          // holding the project's ports and CPU — while this command reported the
          // failure and moved on. `killDescendants` spawns the child as its own
          // process-group leader and signals the GROUP, so the workers die with
          // the wrapper (execa 10; a no-op on Windows, which has no groups).
          killDescendants: true,
        },
      )

      // Extract summary from vitest output (e.g. "Tests  3 passed (3)")
      const summaryMatch = result.stdout.match(/Tests\s+(\d+\s+passed[^)]*\))/)
      const summary = summaryMatch ? summaryMatch[0] : 'all passed'
      const untested = unitRunWithoutTests([result.stdout, result.stderr].join('\n'), 0)
      if (untested?.status === 'failed')
        return { success: false, noTests: false, summary: 'failed', output: untested.errors[0] }
      return { success: true, noTests: untested?.status === 'skipped', summary }
    } catch (error: unknown) {
      const execError = error as { stdout?: string; stderr?: string; exitCode?: number }
      const full = [execError.stdout, execError.stderr].filter(Boolean).join('\n')
      // A project whose vitest config predates passWithNoTests exits 1 on finding no test files.
      const noTests = unitRunWithoutTests(full, execError.exitCode ?? null)?.status === 'skipped'
      return { success: false, noTests, summary: 'failed', output: full.slice(-500) }
    }
  }

  /**
   * Detect if this is an App (frontend) project by checking package.json.
   * Looks for molecule.projectType field, or framework dependencies.
   */
  private async detectAppProject(projectPath: string): Promise<boolean> {
    try {
      const packageJsonPath = join(projectPath, 'package.json')
      const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf-8'))

      // Explicit marker from mlcl create
      if (packageJson.molecule?.projectType === 'app') return true

      // Detect by framework dependencies (derived from registry)
      const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }
      const frameworkDeps = getAppFrameworkDeps()
      if (frameworkDeps.some((d) => d in deps) && !('express' in deps)) return true

      // Detect by @molecule/app-* packages (vs @molecule/api-*)
      const moleculeDeps = Object.keys(deps).filter((d) => d.startsWith('@molecule/'))
      const hasAppPkgs = moleculeDeps.some((d) => getPackageStack(d) === 'app')
      const hasApiPkgs = moleculeDeps.some((d) => getPackageStack(d) === 'api')
      if (hasAppPkgs && !hasApiPkgs) return true

      return false
    } catch (_error) {
      // package.json unreadable or unparseable — treat as non-app project
      return false
    }
  }

  /**
   * The `@molecule/*` packages the target manifest declares — what a bare
   * `mlcl inject` (no `-m`) has to inject.
   *
   * A manifest that does not EXIST is a directory that declares nothing, which
   * is what the friendly "no molecules to inject" path is for. A manifest that
   * exists but cannot be READ or PARSED is a broken project, and reporting
   * "no molecules to inject" for it is a wrong answer with a success status:
   * the hint that follows points the user at `mlcl add`, which reads the same
   * manifest and fails, so the real problem is never named. Fail with the
   * reason instead — the same rule the bare read in `run()` enforces for the
   * `-m` path (see inject-manifest-error.test.ts).
   */
  private async findPendingMolecules(path: string): Promise<string[]> {
    const packageJsonPath = join(path, 'package.json')
    let raw: string
    try {
      raw = await readFile(packageJsonPath, 'utf-8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return []
      this.error(`Cannot read ${packageJsonPath}: ${String(error)}`, { exit: 1 })
    }
    let packageJson: {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    try {
      packageJson = JSON.parse(raw)
    } catch (error) {
      this.error(
        `Cannot inject into ${path}: package.json is missing or unparseable (${String(error)})`,
        { exit: 1 },
      )
    }
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

    return Object.keys(deps).filter((dep) => dep.startsWith('@molecule/'))
  }
}
