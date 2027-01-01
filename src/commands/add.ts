import { existsSync, readFileSync } from 'node:fs'
import { access, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'

import * as p from '@clack/prompts'
import { Args, Command, Errors, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'
import { execa } from 'execa'

import {
  addedDeclarations,
  batchAfterAddGuidance,
  declaredNames,
  extractResourceClientExports,
  formatGeneratedResourceClientLine,
  installedPackageDir,
} from '../lib/add-guidance.js'
import {
  apiRuntimeFlag,
  assertProjectRuntime,
  assertRuntimePackages,
  projectApiRuntimeConfig,
} from '../lib/api-runtime.js'
import { AUTH_PRECONFIGURATION_GUIDANCE } from '../lib/auth-contract.js'
import { manifestStack, resolveCapability } from '../lib/capability-add.js'
import { refreshAgentsCapabilityMap } from '../lib/capability-map.js'
import { changeCSharpProject, detectCSharpProject } from '../lib/csharp-project.js'
import { assertDdlCompatibility } from '../lib/database-compatibility.js'
import { changeElixirProject, detectElixirProject } from '../lib/elixir-project.js'
import { providerTemplateVars, writeAddedFeatureFiles } from '../lib/feature-files.js'
import { changeFlutterBonds, detectFlutterApp } from '../lib/flutter-bonds.js'
import { changeGoProject, detectGoProject, isGoProject } from '../lib/go-project.js'
import {
  checkHostPrerequisites,
  formatMissingHostPrerequisitesHint,
} from '../lib/host-prerequisites.js'
import { t } from '../lib/i18n.js'
import { declareInjectedThirdParty } from '../lib/injected-third-party.js'
import { type AddVersionSource, parseAddArgument, resolveAddVersion } from '../lib/integrate.js'
import { changeJavaBonds } from '../lib/java-bonds.js'
import { detectJavaProject } from '../lib/java-project.js'
import { changeKotlinBonds, detectKotlinApp } from '../lib/kotlin-bonds.js'
import { databasePackageOf } from '../lib/migration-dialect.js'
import { npmInstall } from '../lib/npm-install.js'
import { npmInstallRoot, siblingWorkspace } from '../lib/npm-install-root.js'
import {
  deriveOptionalFeatures,
  featureTemplatePackages,
  recordedOptionalFeatures,
  selectOptionalFeatures,
} from '../lib/optional-features.js'
import { installCommand } from '../lib/package-search.js'
import {
  inspectMoleculePeers,
  isFrameworkFreeStaticNodeManifest,
  type MoleculePeerManifest,
  moleculesToInject,
  peerClosureOptionsForManifest,
  serviceWorkerPackageFor,
} from '../lib/peer-closure.js'
import { addPhpPackages, detectPhpProject, isPhpProject } from '../lib/php-project.js'
import { withProjectLocks } from '../lib/project-lock.js'
import { changePythonProject, detectPythonProject, isPythonProject } from '../lib/python-project.js'
import {
  getMoleculeVersion,
  getPackageStack,
  getRawRegistry,
  loadAppFrameworks,
  loadRegistry,
} from '../lib/registry.js'
import { changeRubyProject, detectRubyProject } from '../lib/ruby-project.js'
import { addRustPackages, detectRustProject } from '../lib/rust-project.js'
import { getTemplatesDir } from '../lib/scaffold.js'
import { scaffoldOnlyNames } from '../lib/scaffold-only.js'
import { createSpinner } from '../lib/spinner.js'
import { changeSwiftBonds, swiftAppDirectory } from '../lib/swift-bonds.js'
import { setTelemetryContext } from '../lib/telemetry.js'
import { describeWebOnlyChains, rendererFramework } from '../lib/web-only.js'

/** One package named on the command line, after a rename is followed. */
interface AddRequest {
  name: string
  requestedVersion?: string
  stack: ReturnType<typeof getPackageStack>
}

/** Feature files left incomplete by unresolved merge conflicts, persisted for deterministic retry. */
interface PendingFeatureFiles {
  /** Features whose template files had unresolved merge conflicts. */
  features: string[]
  /** Provider template vars baseline before the incomplete application (for retry). */
  varsBefore?: Record<string, string>
  /** Target provider template vars that had unresolved conflicts. */
  varsAfter?: Record<string, string>
  /** App-relative paths that conflicted and kept user edits. */
  conflicted: string[]
  /** App-relative paths newly created during the partial application (merged on multi-step retry). */
  createdFiles?: string[]
}

/** An app written from the starter templates, which records the features its files have. */
interface StarterApp {
  appDir: string
  /** The project's other half, in a full-stack project. */
  apiDir?: string
  framework: string
  projectName: string
  features: Set<string>
  /** Incomplete feature file changes persisted from a previous conflicted add, if any. */
  pendingFeatureFiles?: PendingFeatureFiles
  /** The packages the project declared before the add. */
  declared: string[]
}

/** Extract a string-to-string record from untrusted JSON metadata. */
function parseStringRecord(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') out[key] = value
  }
  return out
}

/** Parse `molecule.pendingFeatureFiles` from an app manifest when present and non-empty. */
function parsePendingFeatureFiles(raw: unknown): PendingFeatureFiles | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const record = raw as Record<string, unknown>
  const features = Array.isArray(record.features)
    ? record.features.filter((name): name is string => typeof name === 'string')
    : []
  const conflicted = Array.isArray(record.conflicted)
    ? record.conflicted.filter((path): path is string => typeof path === 'string')
    : []
  const createdFiles = Array.isArray(record.createdFiles)
    ? record.createdFiles.filter((path): path is string => typeof path === 'string')
    : []
  const varsBefore = parseStringRecord(record.varsBefore)
  const varsAfter = parseStringRecord(record.varsAfter)
  if (
    features.length === 0 &&
    conflicted.length === 0 &&
    createdFiles.length === 0 &&
    !varsBefore &&
    !varsAfter
  ) {
    return undefined
  }
  return {
    features,
    ...(varsBefore !== undefined ? { varsBefore } : {}),
    ...(varsAfter !== undefined ? { varsAfter } : {}),
    conflicted,
    ...(createdFiles.length > 0 ? { createdFiles } : {}),
  }
}

/** The package names a workspace's manifest declares, or none without one. */
function manifestNames(dir: string | undefined): string[] {
  if (!dir || !existsSync(join(dir, 'package.json'))) return []
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  return [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]
}

/** The workspaces a project root declares (`['api', 'app']` for a full-stack one), or none. */
function rootWorkspaces(dir: string): string[] {
  if (!existsSync(join(dir, 'package.json'))) return []
  const { workspaces } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    workspaces?: unknown
  }
  return Array.isArray(workspaces) ? workspaces.filter((w) => typeof w === 'string') : []
}

/**
 * The starter app of the project an add runs in: the app itself, or the app of the project root
 * the add runs in or in one of whose workspaces it runs. A flagship template or an app made
 * before the record (`molecule.templateFeatures`) has none.
 */
function starterAppOf(cwd: string): StarterApp | undefined {
  const parent = dirname(cwd)
  const root = rootWorkspaces(cwd).includes('app')
    ? cwd
    : ['app', 'api'].includes(basename(cwd)) && rootWorkspaces(parent).includes(basename(cwd))
      ? parent
      : undefined
  const appDir = root ? join(root, 'app') : cwd
  const apiDir = root && rootWorkspaces(root).includes('api') ? join(root, 'api') : undefined
  const file = join(appDir, 'package.json')
  if (!existsSync(file)) return undefined
  const pkg = JSON.parse(readFileSync(file, 'utf8')) as {
    name?: string
    molecule?: { framework?: string; templateFeatures?: unknown; pendingFeatureFiles?: unknown }
  }
  const recorded = pkg.molecule?.templateFeatures
  if (!Array.isArray(recorded) || !pkg.molecule?.framework) return undefined
  const pendingFeatureFiles = parsePendingFeatureFiles(pkg.molecule.pendingFeatureFiles)
  return {
    appDir,
    apiDir,
    framework: pkg.molecule.framework,
    projectName: pkg.name ?? 'app',
    features: new Set(recorded.filter((name): name is string => typeof name === 'string')),
    ...(pendingFeatureFiles ? { pendingFeatureFiles } : {}),
    declared: [...manifestNames(appDir), ...manifestNames(apiDir)],
  }
}

type AddFlags = {
  'no-install': boolean
  dev: boolean
  inject: boolean
  capability?: string
  'max-chars'?: number
}

interface AddPlan {
  packageJsonPath: string
  packageJson: MoleculePeerManifest & { molecule?: { selectedFeatures?: string[] } }
  peers: string[]
}

export default class Add extends Command {
  static override description = t('commands.add.description')

  static override examples = [
    '<%= config.bin %> <%= command.id %> @molecule/api-resource-user',
    '<%= config.bin %> <%= command.id %> @molecule/api-oauth-github --no-install',
    '<%= config.bin %> <%= command.id %> @molecule/api-emails-mailgun --inject',
    '<%= config.bin %> <%= command.id %> @molecule/api-uploads-filesystem @molecule/api-emails-resend --inject',
    '<%= config.bin %> <%= command.id %> --capability "file uploads" --inject',
  ]

  static override flags = {
    runtime: apiRuntimeFlag,
    'no-install': Flags.boolean({
      description: t('commands.add.flags.noInstall'),
      default: false,
    }),
    dev: Flags.boolean({
      char: 'D',
      description: t('commands.add.flags.dev'),
      default: false,
    }),
    inject: Flags.boolean({
      description: t('commands.add.flags.inject'),
      default: false,
    }),
    capability: Flags.string({
      description: t('commands.add.flags.capability'),
    }),
    'max-chars': Flags.integer({
      description: 'Maximum characters for post-add guidance output',
    }),
  }

  // More names may follow the first, as with `npm install a b`: agents write
  // `mlcl add a b --inject` and it used to exit 2 on the second name (harness eval `add`).
  static override strict = false

  static override args = {
    // Not required: `--capability` names the package instead.
    molecule: Args.string({
      description: t('commands.add.args.molecule'),
    }),
  }

  private outputBudget: { remaining: number } | undefined

  /** Deduct characters emitted (or reserved for nested `inject`) from the shared command budget. */
  private deductOutputBudget(chars: number): void {
    if (this.outputBudget !== undefined && chars > 0) {
      this.outputBudget.remaining = Math.max(0, this.outputBudget.remaining - chars)
    }
  }

  /**
   * Emit a line via `this.log` while deducting from `this.outputBudget` when `--max-chars` is set.
   */
  private emitPreAddLog(msg = ''): boolean {
    if (this.outputBudget === undefined) {
      this.log(msg)
      return true
    }
    const cost = msg.length + 1
    if (cost > this.outputBudget.remaining) return false
    this.deductOutputBudget(cost)
    this.log(msg)
    return true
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
    const avail = this.outputBudget.remaining
    if (avail <= 1) return
    const singleLine = message.replace(/\s+/g, ' ').trim()
    const maxText = avail - 1
    const bounded =
      singleLine.length <= maxText
        ? singleLine
        : maxText <= 3
          ? singleLine.slice(0, maxText)
          : `${singleLine.slice(0, maxText - 3).trimEnd()}...`
    this.emitPreAddLog(bounded)
  }

  public async run(): Promise<void> {
    const { argv, flags } = await this.parse(Add)
    this.outputBudget =
      flags['max-chars'] !== undefined ? { remaining: flags['max-chars'] } : undefined
    assertProjectRuntime(process.cwd(), flags.runtime)
    let named = (argv as string[]).filter((argument) => argument.length > 0)
    if (named.length === 0 && !flags.capability) this.error(t('commands.add.errors.missingName'))

    const swift = swiftAppDirectory(process.cwd())
    if (swift && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || flags.capability || named.some((name) => !name.startsWith('@molecule/app-')))
        this.error('Add Swift app bindings separately from API and development dependencies.')
      await changeSwiftBonds(swift, named, { inject: flags.inject })
      this.emitPreAddLog(`Wired ${named.join(', ')} in ${swift}`)
      return
    }
    const pythonRoot = detectPythonProject(process.cwd())
    if (
      pythonRoot &&
      (flags.capability || !named.every((name) => name.startsWith('@molecule/app-')))
    ) {
      if (flags.capability || flags.dev) this.error('Name the Python packages to add directly.')
      const frontend = named.filter((name) => name.startsWith('@molecule/app-'))
      const packages = named
        .filter((name) => !frontend.includes(name))
        .map((argument) => {
          const { name, requestedVersion } = parseAddArgument(argument)
          if (requestedVersion)
            this.error('Python package versions are selected by the Molecule registry.')
          return name
        })
      await changePythonProject(pythonRoot, packages, 'add', {
        inject: flags.inject,
        install: !flags['no-install'],
      })
      this.emitPreAddLog(
        `${flags.inject ? 'Installed and wired' : 'Added'} ${packages.join(', ')} in ${pythonRoot}`,
      )
      if (!frontend.length) return
      named = frontend
    }

    if (flags['max-chars'] === undefined) {
      p.intro(chalk.bgCyan(` ${t('commands.add.labels.intro')} `))
    }
    const goRoot = detectGoProject(process.cwd())
    const backendNames = named.filter((name) => !name.startsWith('@molecule/app-'))
    if (goRoot && backendNames.length === 0 && named.length > 0 && isGoProject(process.cwd())) {
      this.error('Run frontend package changes from the React project.')
    }
    if (goRoot && (backendNames.length > 0 || isGoProject(process.cwd()))) {
      if (flags.runtime !== undefined) this.error('Omit --runtime when wiring a Go API.')
      if (flags.capability || flags.dev) this.error('Name the Go packages to add directly.')
      const packages = backendNames.map((argument) => {
        const { name, requestedVersion } = parseAddArgument(argument)
        if (requestedVersion) this.error('Go packages use the runtime version pinned in go.mod.')
        return name
      })
      await changeGoProject(goRoot, packages, 'add', {
        inject: flags.inject,
        install: !flags['no-install'],
      })
      const action = flags.inject ? 'Wired' : 'Selected'
      this.emitPreAddLog(`${action} ${packages.join(', ')} in ${goRoot}`)
      named = named.filter((name) => name.startsWith('@molecule/app-'))
      if (named.length === 0) return
    }

    if (flags.capability) named.unshift(this.capabilityPackage(flags.capability, named))
    const php = detectPhpProject(process.cwd())
    if (php && named.some((name) => !name.startsWith('@molecule/app-'))) {
      if (flags.runtime !== undefined) this.error(t('commands.php.errors.runtime'))
      const packages = named.map((argument) => {
        const { name, requestedVersion } = parseAddArgument(argument)
        if (flags.dev || !name.startsWith('@molecule/api-'))
          this.error(t('commands.php.errors.apiOnly'))
        if (requestedVersion) this.error(t('commands.php.errors.version'))
        return name
      })
      await addPhpPackages(php, packages, flags.inject)
      this.emitPreAddLog(t('commands.php.messages.updated', { root: php }))
      return
    }
    const java = detectJavaProject(process.cwd())
    if (java && named.some((arg) => arg.startsWith('@molecule/api-'))) {
      if (flags.dev) this.error('Java API bonds are runtime dependencies.')
      await changeJavaBonds(java, named, flags.inject)
      this.emitPreAddLog(`Updated Java API packages in ${java}`)
      return
    }
    const elixir = detectElixirProject(process.cwd())
    if (elixir && named.some((name) => name.startsWith('@molecule/api-'))) {
      if (flags.dev) this.error('Elixir API packages cannot be added as dev dependencies.')
      await changeElixirProject(elixir, named, flags.inject ? 'inject' : 'add')
      this.emitPreAddLog(`Updated Elixir API packages in ${elixir}`)
      return
    }
    const kotlin = detectKotlinApp(process.cwd())
    if (kotlin && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || !named.every((name) => name.startsWith('@molecule/app-'))) {
        this.error('Select Kotlin providers separately from API or development dependencies.')
      }
      await changeKotlinBonds(kotlin, named, { inject: flags.inject })
      this.emitPreAddLog(
        `${flags.inject ? 'Wired' : 'Already bundled'} ${named.join(', ')} in ${kotlin}`,
      )
      return
    }
    const csharp = detectCSharpProject(process.cwd())
    const csharpNames = named.map((argument) => parseAddArgument(argument).name)
    if (csharp && csharpNames.some((name) => name.startsWith('@molecule/api-'))) {
      if (flags.dev || csharpNames.some((name) => !name.startsWith('@molecule/api-'))) {
        this.error('Add C# API packages in a separate command from app or dev dependencies.')
      }
      await changeCSharpProject(csharp, csharpNames, flags.inject)
      this.emitPreAddLog(`Updated C# API packages in ${csharp}`)
      return
    }
    const ruby = detectRubyProject(process.cwd())
    if (ruby && named.some((item) => item.startsWith('@molecule/api-'))) {
      if (flags.dev || named.some((item) => !item.startsWith('@molecule/api-')))
        this.error('Add Ruby API dependencies separately.')
      await changeRubyProject(ruby, named, Boolean(flags.inject))
      this.emitPreAddLog(`Updated Ruby API packages in ${ruby}`)
      return
    }
    const app = detectFlutterApp(process.cwd())
    if (app && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || !named.every((name) => name.startsWith('@molecule/app-'))) {
        this.error('Select Flutter providers separately from API or development dependencies.')
      }
      await changeFlutterBonds(app, named, { inject: flags.inject, install: !flags['no-install'] })
      this.emitPreAddLog(
        `${flags.inject ? 'Wired' : 'Available in the Flutter provider library:'} ${named.join(', ')} in ${app}`,
      )
      return
    }
    const rust = detectRustProject(process.cwd())
    const rustNames = named.map((argument) => parseAddArgument(argument).name)
    if (rust && rustNames.some((name) => name.startsWith('@molecule/api-'))) {
      if (flags.dev || rustNames.some((name) => !name.startsWith('@molecule/api-'))) {
        this.error('Add Rust API packages in a separate command from app or dev dependencies.')
      }
      await addRustPackages(rust, rustNames, flags.inject)
      this.emitPreAddLog(`Updated Rust API packages in ${rust}`)
      return
    }
    // A bundle only the scaffolds choose installs every provider it wires: refuse it before
    // anything is written. Only the names given here; a feature's own packages are added below.
    const resolved = named.map((argument) => {
      const { name } = parseAddArgument(argument)
      return getRawRegistry().packages[name]?.replacedBy ?? name
    })
    const scaffoldOnly = scaffoldOnlyNames(resolved)
    if (scaffoldOnly.length > 0) {
      const rest = named.filter((_, index) => !scaffoldOnly.includes(resolved[index]))
      this.cancelOrLog(
        t('commands.add.errors.scaffoldOnly', {
          names: scaffoldOnly.join(', '),
          retry:
            rest.length > 0
              ? `Run \`${CLI_COMMAND} add ${rest.join(' ')}\` for the others.`
              : `Add the capability you need instead (\`${CLI_COMMAND} search <words>\` finds it).`,
        }),
      )
      return this.exit(1)
    }
    setTelemetryContext({ packages: named.join(',') })
    // Names that land in one workspace share one install and one inject.
    const groups = new Map<string, AddRequest[]>()
    for (const argument of named) {
      const request = this.request(argument)
      const workDir = this.workspaceOf(request)
      assertRuntimePackages(projectApiRuntimeConfig(workDir), [request.name])
      if (groups.get(workDir)?.some((other) => other.name === request.name)) continue
      groups.set(workDir, [...(groups.get(workDir) ?? []), request])
    }
    // Lock each directory npm installs into (the inject handed off with a workspace locks the same).
    const installRoots = [...groups.keys()].map((workDir) => npmInstallRoot(workDir))
    await withProjectLocks(installRoots, () => this.addAll(groups, flags), {
      onWait: (pid) => this.emitPreAddLog(t('commands.add.messages.waitingForLock', { pid })),
    })
  }

  /**
   * Add the packages, each group into its workspace, under the project locks.
   *
   * @param groups - The requests by workspace.
   * @param flags - The command flags.
   */
  private async addAll(groups: Map<string, AddRequest[]>, flags: AddFlags): Promise<void> {
    // A package that brings an optional feature to an app made from the starter templates brings
    // the feature's pages too, and its parts of the app's files (`feature-files.ts`).
    const starter = flags.inject ? starterAppOf(process.cwd()) : undefined
    const appDir = starter?.appDir ?? [...groups.keys()].find((dir) => basename(dir) === 'app')
    const apiDir = flags.inject && appDir ? siblingWorkspace(appDir, 'api') : undefined
    const appBefore = new Set(apiDir ? manifestNames(appDir) : [])
    const plans: Array<{ workDir: string; requests: AddRequest[]; plan: AddPlan }> = []
    for (const [workDir, requests] of groups) {
      plans.push({
        workDir,
        requests,
        plan: await this.planAdd(workDir, requests),
      })
    }
    const totalRequestedCount = plans.reduce((sum, entry) => sum + entry.requests.length, 0)
    const allRequestedNames = [...groups.values()].flat().map((request) => request.name)
    let remainingBudget =
      this.outputBudget !== undefined ? this.outputBudget.remaining : flags['max-chars']
    let featureReserve = 0
    if (starter && remainingBudget !== undefined && remainingBudget > 0) {
      const registry = loadRegistry()
      const beforeFeatures = deriveOptionalFeatures([], registry, [...starter.features])
      const projectedNames = [...new Set([...starter.declared, ...allRequestedNames])]
      const afterFeatures = deriveOptionalFeatures(allRequestedNames, registry, [
        ...beforeFeatures,
        ...selectOptionalFeatures(allRequestedNames),
        ...(starter.pendingFeatureFiles?.features ?? []),
      ])
      const hasAddedFeatures = [...afterFeatures].some((feature) => !beforeFeatures.has(feature))
      const varsBefore =
        starter.pendingFeatureFiles?.varsBefore ?? providerTemplateVars(starter.declared, registry)
      const varsAfter = providerTemplateVars(projectedNames, registry)
      const hasFeatureWork =
        hasAddedFeatures ||
        JSON.stringify(varsBefore) !== JSON.stringify(varsAfter) ||
        Boolean(starter.pendingFeatureFiles)
      if (hasFeatureWork) {
        // Hold back a protected budget slice so ordinary package guidance never starves
        // feature-file conflict diffs or retry notices.
        featureReserve =
          remainingBudget <= 300
            ? Math.floor(remainingBudget * 0.65)
            : Math.min(Math.max(420, Math.floor(remainingBudget * 0.45)), remainingBudget - 120)
        remainingBudget = Math.max(0, remainingBudget - featureReserve)
      }
    }
    let remainingRequests = totalRequestedCount
    for (const { workDir, requests, plan } of plans) {
      if (this.outputBudget !== undefined && remainingBudget !== undefined) {
        remainingBudget = Math.min(
          remainingBudget,
          Math.max(0, this.outputBudget.remaining - featureReserve),
        )
      }
      let workspaceBudget: number | undefined
      if (remainingBudget !== undefined && remainingRequests > 0) {
        workspaceBudget =
          remainingRequests === requests.length
            ? remainingBudget
            : Math.min(
                remainingBudget,
                Math.max(0, Math.floor((remainingBudget * requests.length) / remainingRequests)),
              )
        remainingBudget = Math.max(0, remainingBudget - workspaceBudget)
        remainingRequests -= requests.length
      }
      const unused = await this.addTo(
        workDir,
        requests,
        workspaceBudget !== undefined ? { ...flags, 'max-chars': workspaceBudget } : flags,
        plan,
        selectOptionalFeatures(requests.map((request) => request.name)),
      )
      if (remainingBudget !== undefined && unused > 0) {
        remainingBudget += unused
      }
      if (this.outputBudget !== undefined && remainingBudget !== undefined) {
        remainingBudget = Math.min(
          remainingBudget,
          Math.max(0, this.outputBudget.remaining - featureReserve),
        )
      }
    }
    if (remainingBudget !== undefined && featureReserve > 0) {
      remainingBudget += featureReserve
    }
    if (starter) {
      const requested = allRequestedNames
      const featureBudget =
        this.outputBudget !== undefined && remainingBudget !== undefined
          ? Math.min(remainingBudget, this.outputBudget.remaining)
          : remainingBudget
      const featureFlags =
        featureBudget !== undefined ? { ...flags, 'max-chars': featureBudget } : flags
      const usedByFeature = await this.addFeatureFiles(starter, requested, featureFlags)
      if (remainingBudget !== undefined) {
        remainingBudget = Math.max(0, remainingBudget - usedByFeature)
      }
    }
    if (appDir && apiDir) {
      const appRequests = groups.get(appDir)?.map((request) => request.name) ?? []
      const added = manifestNames(appDir).filter((name) => !appBefore.has(name))
      const routeBudget =
        this.outputBudget !== undefined && remainingBudget !== undefined
          ? Math.min(remainingBudget, this.outputBudget.remaining)
          : remainingBudget
      const routeFlags = routeBudget !== undefined ? { ...flags, 'max-chars': routeBudget } : flags
      await this.injectAppFeatureRoutes(
        apiDir,
        appBefore,
        appRequests,
        [...appRequests, ...added],
        selectOptionalFeatures(appRequests),
        routeFlags,
      )
    }
  }

  /** Let a newly selected app capability mount the optional API routes it consumes. */
  private async injectAppFeatureRoutes(
    apiDir: string,
    appBefore: ReadonlySet<string>,
    appRequests: string[],
    appPackages: string[],
    selectedFeatures: string[],
    flags: AddFlags,
  ): Promise<void> {
    if (appPackages.length === 0) return
    const registry = loadRegistry()
    const declared = new Set(manifestNames(apiDir))
    const requestedSet = new Set(appRequests)
    // Only mount optional API routes newly enabled by the packages being added,
    // never re-injecting unrelated API resources that were already declared.
    const priorApp = [...appBefore].filter((name) => !requestedSet.has(name))
    const beforeFeatures = deriveOptionalFeatures([...declared, ...priorApp], registry)
    const afterFeatures = deriveOptionalFeatures(
      [...declared, ...priorApp, ...appPackages],
      registry,
      selectedFeatures,
    )
    const addedFeatures = new Set(
      [...afterFeatures].filter((feature) => !beforeFeatures.has(feature)),
    )
    if (addedFeatures.size === 0) return
    const resources = registry.filter(
      (pkg) =>
        declared.has(pkg.name) &&
        pkg.routes.some((route) => route.optional && addedFeatures.has(route.optional)),
    )
    if (resources.length > 0) {
      const injectBudget =
        flags['max-chars'] !== undefined
          ? this.outputBudget !== undefined
            ? Math.min(flags['max-chars'], this.outputBudget.remaining)
            : flags['max-chars']
          : undefined
      if (injectBudget !== undefined) this.deductOutputBudget(injectBudget)
      await this.config.runCommand('inject', [
        ...resources.flatMap((pkg) => ['--molecule', pkg.name]),
        '-p',
        apiDir,
        ...(flags['no-install'] ? ['--no-install'] : []),
        ...(injectBudget !== undefined ? ['--max-chars', String(injectBudget)] : []),
      ])
    }
  }

  /**
   * Write the app files of the features the added packages bring: the packages named and the ones
   * the add declared (a package declared earlier without `--inject` brings its feature when it is
   * named).
   */
  private async addFeatureFiles(
    app: StarterApp,
    requested: string[],
    flags: AddFlags,
  ): Promise<number> {
    const registry = loadRegistry()
    const names = [...manifestNames(app.appDir), ...manifestNames(app.apiDir)]
    const newlyDeclared = names.filter((name) => !app.declared.includes(name))
    const activeInputs = [...newlyDeclared, ...requested]
    // Transitively close `app.features` before diffing so older scaffolds whose
    // recorded `templateFeatures` omitted an implied container (such as `auth`
    // implied by `settings`) do not retroactively re-write unrelated feature files.
    const before = deriveOptionalFeatures([], registry, [...app.features])
    const after = deriveOptionalFeatures(activeInputs, registry, [
      ...before,
      ...selectOptionalFeatures(requested),
      ...(app.pendingFeatureFiles?.features ?? []),
    ])
    let added = [...after].filter((feature) => !before.has(feature))
    const varsBefore =
      app.pendingFeatureFiles?.varsBefore ?? providerTemplateVars(app.declared, registry)
    const varsAfter = providerTemplateVars(names, registry)
    const varsChanged = JSON.stringify(varsBefore) !== JSON.stringify(varsAfter)
    if (added.length === 0 && !varsChanged && !app.pendingFeatureFiles) return 0
    let remaining = flags['max-chars']
    let usedChars = 0
    // The packages only the features' files import (the settings panel brought by billing).
    const declared = new Set(manifestNames(app.appDir))
    const missing = featureTemplatePackages(
      join(getTemplatesDir(), 'app'),
      app.framework,
      new Set(added),
    ).filter((name) => !declared.has(name) && getRawRegistry().packages[name])
    if (missing.length > 0) {
      const requests = missing.map((name) => this.request(name))
      const conflictReserve =
        remaining !== undefined
          ? Math.min(remaining, Math.max(Math.min(remaining, 360), Math.floor(remaining * 0.6)))
          : 0
      const subBudget =
        remaining !== undefined ? Math.max(0, remaining - conflictReserve) : undefined
      const unused = await this.addTo(
        app.appDir,
        requests,
        subBudget !== undefined ? { ...flags, 'max-chars': subBudget } : flags,
        await this.planAdd(app.appDir, requests),
      )
      if (subBudget !== undefined && remaining !== undefined) {
        const spent = Math.max(0, subBudget - unused)
        usedChars += spent
        remaining = Math.max(0, remaining - spent)
      }
      for (const feature of deriveOptionalFeatures(missing, registry, [...after]))
        after.add(feature)
      added = [...after].filter((feature) => !before.has(feature))
    }
    const priorAttempt = app.pendingFeatureFiles
      ? {
          features: deriveOptionalFeatures([], registry, [
            ...before,
            ...app.pendingFeatureFiles.features,
          ]),
          vars:
            app.pendingFeatureFiles.varsAfter ?? app.pendingFeatureFiles.varsBefore ?? varsBefore,
          conflicted: new Set(app.pendingFeatureFiles.conflicted),
          ...(app.pendingFeatureFiles.createdFiles
            ? { createdFiles: new Set(app.pendingFeatureFiles.createdFiles) }
            : {}),
        }
      : undefined
    const changes = await writeAddedFeatureFiles({
      appDir: app.appDir,
      framework: app.framework,
      projectName: app.projectName,
      before,
      after,
      varsBefore,
      varsAfter,
      ...(priorAttempt ? { priorAttempt } : {}),
    })
    const manifestPath = join(app.appDir, 'package.json')
    const manifest = JSON.parse(await readFile(manifestPath, 'utf-8')) as {
      molecule?: Record<string, unknown>
    }
    if (changes.conflicted.length > 0) {
      const mergedCreatedFiles = [
        ...new Set([...(app.pendingFeatureFiles?.createdFiles ?? []), ...changes.created]),
      ].sort()
      const pending: PendingFeatureFiles = {
        features: [...added].sort(),
        ...(varsChanged ? { varsBefore, varsAfter } : {}),
        conflicted: changes.conflicted.map((conflict) => conflict.path).sort(),
        ...(mergedCreatedFiles.length > 0 ? { createdFiles: mergedCreatedFiles } : {}),
      }
      manifest.molecule = {
        ...manifest.molecule,
        templateFeatures: [...before].sort(),
        pendingFeatureFiles: pending,
      }
    } else {
      const nextMolecule: Record<string, unknown> = {
        ...manifest.molecule,
        templateFeatures: [...after].sort(),
      }
      delete nextMolecule.pendingFeatureFiles
      manifest.molecule = nextMolecule
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    const shown = (path: string): string => relative(process.cwd(), join(app.appDir, path))
    if (changes.created.length + changes.merged.length + changes.conflicted.length === 0)
      return usedChars
    const reported =
      added.length > 0
        ? added
        : activeInputs
            .map((name) => registry.find((pkg) => pkg.name === name)?.molecule?.optionalFeature)
            .filter((feature): feature is string => Boolean(feature && after.has(feature)))
    const loggedFeatures = [...new Set(reported)].sort()
    const featureLabel = loggedFeatures.length > 0 ? loggedFeatures.join(', ') : 'pending updates'
    const availableBudget = (): number | undefined => {
      if (remaining === undefined && this.outputBudget === undefined) return undefined
      if (remaining === undefined) return this.outputBudget!.remaining
      if (this.outputBudget === undefined) return remaining
      return Math.min(remaining, this.outputBudget.remaining)
    }
    const emitLine = (line: string, force = false): void => {
      const cost = line.length + 1
      const avail = availableBudget()
      if (!force && avail !== undefined && cost > avail) return
      if (remaining !== undefined) remaining = Math.max(0, remaining - cost)
      this.deductOutputBudget(cost)
      usedChars += cost
      this.log(line)
    }
    if (changes.conflicted.length === 0) {
      emitLine(t('commands.add.messages.featureFiles', { features: featureLabel }))
      for (const path of changes.created) emitLine(`  + ${shown(path)}`)
      for (const path of changes.merged) emitLine(`  ~ ${shown(path)}`)
      return usedChars
    }
    const retryArgs = requested.length > 0 ? requested.join(' ') : '<package>'
    const retryCommand = `${CLI_COMMAND} add ${retryArgs} --inject`
    const retryNotice = t('commands.add.messages.featureFilesIncomplete', {
      features: featureLabel,
      command: retryCommand,
    })
    const conflictEntries = changes.conflicted.map(({ path, diff }) => ({
      headline: `  ! ${t('commands.add.messages.featureFileConflict', { path: shown(path) })}`,
      diff,
    }))
    const requiredCost =
      conflictEntries.reduce((sum, entry) => sum + entry.headline.length + 1, 0) +
      retryNotice.length +
      1
    const emitOptional = (line: string): boolean => {
      const cost = line.length + 1
      const avail = availableBudget()
      if (avail !== undefined && avail - cost < requiredCost) return false
      emitLine(line)
      return true
    }
    emitOptional(t('commands.add.messages.featureFiles', { features: featureLabel }))
    for (const path of changes.created) emitOptional(`  + ${shown(path)}`)
    for (const path of changes.merged) emitOptional(`  ~ ${shown(path)}`)
    let remainingRequired = requiredCost
    for (const entry of conflictEntries) {
      const headlineCost = entry.headline.length + 1
      remainingRequired = Math.max(0, remainingRequired - headlineCost)
      emitLine(entry.headline, true)
      const avail = availableBudget()
      if (avail === undefined) {
        emitLine(entry.diff)
      } else {
        const diffBudget = Math.max(0, avail - remainingRequired - 1)
        if (diffBudget >= entry.diff.length) {
          emitLine(entry.diff)
        } else if (diffBudget > 4) {
          emitLine(`${entry.diff.slice(0, diffBudget - 4).trimEnd()}\n...`)
        }
      }
    }
    emitLine(retryNotice, true)
    return usedChars
  }

  /**
   * The package `--capability` adds (`lib/capability-add.ts` has the rule), on the project's stack
   * and framework. When the words do not decide, it lists the candidates and exits 1, having
   * written nothing.
   */
  private capabilityPackage(query: string, requested: readonly string[]): string {
    const root = process.cwd()
    const fullStack =
      existsSync(join(root, 'api', 'package.json')) && existsSync(join(root, 'app', 'package.json'))
    const manifestPath = join(root, ...(fullStack ? ['app'] : []), 'package.json')
    const manifest: MoleculePeerManifest = existsSync(manifestPath)
      ? JSON.parse(readFileSync(manifestPath, 'utf8'))
      : {}
    const registry = getRawRegistry()
    const requestedNames = requested.map((argument) => {
      const { name, requestedVersion } = parseAddArgument(argument)
      return requestedVersion ? name : (registry.packages[name]?.replacedBy ?? name)
    })
    const resolved = resolveCapability(
      Object.entries(registry.packages).map(([name, entry]) => ({ name, ...entry })),
      query,
      {
        stack: fullStack ? undefined : manifestStack(manifest),
        framework: rendererFramework(manifest),
        appFrameworks: loadAppFrameworks(),
        declared: [
          ...manifestNames(root),
          ...(fullStack
            ? [...manifestNames(join(root, 'api')), ...manifestNames(join(root, 'app'))]
            : []),
          ...requestedNames,
        ],
      },
    )
    if ('name' in resolved) {
      const resolvedMsg = t('commands.add.messages.capabilityResolved', {
        query,
        name: resolved.name,
        because: resolved.because,
      })
      if (this.outputBudget !== undefined) {
        this.emitPreAddLog(resolvedMsg)
      } else {
        p.log.info(resolvedMsg)
      }
      return resolved.name
    }
    const lines = resolved.choices.map(
      (hit) => `  ${hit.name}  ${hit.label}\n      ${installCommand(hit.name)}`,
    )
    this.cancelOrLog(
      [t('commands.add.errors.capabilityUndecided', { because: resolved.because }), ...lines].join(
        '\n',
      ),
    )
    return this.exit(1)
  }

  /** The package a command-line argument names, following a registry rename. */
  private request(argument: string): AddRequest {
    // `pkg@1.2.3` names one exact version; a bare name uses the registry pin for
    // a registered `@molecule/*` package (see `resolveAddVersion`).
    const parsed = parseAddArgument(argument)
    const { requestedVersion } = parsed
    let name = parsed.name

    // A renamed package: add the package that replaced it. An exact version asked for
    // (`pkg@1.2.3`) is a version of the old name, so it is installed as asked.
    const replacement = getRawRegistry().packages[name]?.replacedBy
    if (replacement && !requestedVersion) {
      const replacedMsg = t('commands.add.warnings.replaced', { name, replacement })
      if (this.outputBudget !== undefined) {
        this.emitPreAddLog(replacedMsg)
      } else {
        p.log.warn(replacedMsg)
      }
      name = replacement
    }

    if (!name.startsWith('@molecule/')) {
      this.warn(t('commands.add.warnings.namingConvention', { name }))
    }
    return { name, requestedVersion, stack: getPackageStack(name) }
  }

  /**
   * The workspace a package belongs in. A full-stack project keeps its dependencies in `api/` and
   * `app/`, not at the root. Run from the root, the package used to land in the root package.json
   * and `--inject` scaffolded a phantom second project there, leaving the real one unwired, with a
   * success exit. Pick the workspace from the package's own stack, the way `swap` does.
   */
  private workspaceOf({ name, stack }: AddRequest): string {
    const root = process.cwd()
    if (
      stack === 'app' &&
      isGoProject(join(root, 'api')) &&
      existsSync(join(root, 'app', 'package.json'))
    ) {
      return join(root, 'app')
    }
    const isFullStackRoot =
      (existsSync(join(root, 'api', 'package.json')) ||
        isPythonProject(join(root, 'api')) ||
        isPhpProject(join(root, 'api'))) &&
      existsSync(join(root, 'app', 'package.json'))
    // Single-app workspace root (e.g. a static-site repo with `workspaces: ["app"]`
    // and no `api/`): route added packages into `app/` so static-site metadata
    // (`molecule.projectType === 'static'`) applies and deps stay out of root.
    if (
      !isFullStackRoot &&
      existsSync(join(root, 'app', 'package.json')) &&
      rootWorkspaces(root).includes('app') &&
      !rootWorkspaces(root).includes('api')
    ) {
      return join(root, 'app')
    }
    if (!isFullStackRoot) return root
    if (stack === 'tooling') {
      this.cancelOrLog(t('commands.add.errors.toolingAtRoot', { name }))
      this.exit(1)
    }
    if (stack !== 'api' && stack !== 'app') {
      this.cancelOrLog(t('commands.add.errors.workspaceUnknown', { name }))
      this.exit(1)
    }
    return join(root, stack)
  }

  /** Read the manifest and validate its final renderer closure before any workspace is changed. */
  private async planAdd(workDir: string, requests: AddRequest[]): Promise<AddPlan> {
    const names = requests.map((request) => request.name)

    // Pre-flight: must be run from a directory that has a package.json.
    const packageJsonPath = join(workDir, 'package.json')
    try {
      await access(packageJsonPath)
    } catch (_error) {
      // No package.json in cwd — give an actionable error instead of a raw
      // ENOENT later. This is the most common external-app misstep.
      this.cancelOrLog(t('commands.add.errors.noPackageJson', { dir: workDir }))
      this.exit(1)
    }

    const packageJson: AddPlan['packageJson'] = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
    const declared = { ...packageJson.dependencies, ...packageJson.devDependencies }
    const projected = { ...declared, ...Object.fromEntries(names.map((name) => [name, ''])) }
    const framework = rendererFramework({ ...packageJson, dependencies: projected })
    const appFramework = framework ? loadAppFrameworks()[framework] : undefined
    const isStaticNodeManifest = isFrameworkFreeStaticNodeManifest(packageJson)
    // Web push depends on a service worker when explicitly requested in a browser project.
    const worker =
      isStaticNodeManifest ||
      framework === 'react-native' ||
      appFramework?.bundler === 'next' ||
      appFramework?.bundler === 'astro' ||
      appFramework?.bundler === 'sveltekit' ||
      appFramework?.bundler === 'nuxt'
        ? undefined
        : serviceWorkerPackageFor(names)
    const workerAdded = worker !== undefined && !(worker in projected)
    const rawRegistry = getRawRegistry()
    // Any provider whose core interface (`implements`) the caller imports from
    // must be declared directly in package.json so strict/non-hoisted imports,
    // `addedDeclarations`, and static quality checks succeed on the first add.
    const implementedCores: string[] = []
    for (const name of names) {
      const core = rawRegistry.packages[name]?.implements
      if (core && !(core in projected) && !implementedCores.includes(core)) {
        implementedCores.push(core)
      }
    }
    const roots = [...Object.keys(projected), ...implementedCores]
    const addedSeeds = [...names, ...(workerAdded ? [worker] : []), ...implementedCores]
    if (workerAdded) roots.push(worker)
    const peerClosureOptions = peerClosureOptionsForManifest(packageJson)
    const { missing, refused } = inspectMoleculePeers(roots, undefined, framework, addedSeeds, [], {
      scopeToRequested: true,
      ...peerClosureOptions,
    })
    if (refused.length > 0) {
      this.cancelOrLog(t('commands.add.errors.webOnly', { list: describeWebOnlyChains(refused) }))
      this.exit(1)
    }
    // Browser-bundled static sites (`projectType: 'static', framework !== 'none'`) have no Express
    // runtime and read build-time env vars directly (Vite loadEnv / --env-file), so auto-pulling
    // the server-only env secrets provider would only leave an unused package warning.
    // Framework-free static-node projects already omit all unrequested default providers above.
    const isStaticManifest =
      (packageJson as { molecule?: { projectType?: string } }).molecule?.projectType === 'static'
    const filteredMissing =
      isStaticManifest && !isStaticNodeManifest
        ? missing.filter((peer) => peer !== '@molecule/api-secrets-env' || names.includes(peer))
        : missing
    return {
      packageJsonPath,
      packageJson,
      peers: [
        ...new Set([...(workerAdded ? [worker] : []), ...implementedCores, ...filteredMissing]),
      ],
    }
  }

  /** Pin, install and (with `--inject`) wire the packages that belong in one workspace. */
  private async addTo(
    workDir: string,
    requests: AddRequest[],
    flags: AddFlags,
    { packageJsonPath, packageJson, peers }: AddPlan,
    selectedFeatures: readonly string[] = [],
  ): Promise<number> {
    const names = requests.map((request) => request.name)
    const label = names.join(', ')
    const runtime = projectApiRuntimeConfig(workDir)
    assertRuntimePackages(runtime, peers)

    const quietChrome = flags['max-chars'] !== undefined
    const spinner = createSpinner(process.stdout, { silent: quietChrome })
    spinner.start(t('commands.add.spinners.adding', { name: label }))

    try {
      const manifestBefore = JSON.stringify(packageJson)

      // Resolve the exact version to pin. A registered `@molecule/*` package
      // uses the registry's own lockstep pin (what `create` writes and what the
      // registry's `setupSql`/`setupSqlVersion` describe), so the preflight below
      // judges the bytes of the version this command writes. An explicit
      // `pkg@version` must name exactly one version; a third-party package still
      // resolves from npm, and nothing here ever throws an opaque npm error.
      const versions: Record<string, string> = {}
      for (const { name, requestedVersion } of requests) {
        let source: AddVersionSource
        try {
          ;({ version: versions[name], source } = await resolveAddVersion(
            name,
            async (npmName) => {
              // Array form — the package name is never shell-interpolated (same
              // shape as check-package-upgrades.ts's npmViewFetcher).
              const { stdout } = await execa('npm', ['view', npmName, 'version'], {
                timeout: 20_000,
                reject: true,
              })
              return stdout
            },
            { requestedVersion: requestedVersion ?? runtime?.versions?.[name] },
          ))
        } catch (error) {
          spinner.stop(t('commands.add.spinners.addFailed', { name: label }))
          this.cancelOrLog(error instanceof Error ? error.message : String(error))
          this.exit(1)
        }
        if (source === 'fallback') {
          // Neither npm nor the registry knows the name: writing `latest` would break the
          // exact-pin rule and the next `npm install` would 404.
          spinner.stop(t('commands.add.spinners.addFailed', { name: label }))
          this.error(t('commands.add.errors.notFound', { name }), { exit: 1 })
        }
      }

      // --inject hands off to `mlcl inject`, which refuses a database that
      // cannot replay this project's SQL. That refusal used to arrive AFTER the
      // pin was written (and installed), so the app was left with a dependency
      // that broke every later inject and looked like the user's change. Judge
      // it HERE, before the manifest is touched: the pin and the install are
      // the only writes `add` performs, so this is the last safe moment.
      //
      // The SQL set is the one the runner replays (`__setup__/` + `migrations/`)
      // plus the packages being added. Its bytes come from the shared resolver
      // (`resolveSetupSqlSources`): an installed copy, the molecule source tree,
      // or the exact SQL bundled in `registry.json` — so a standalone CLI that
      // has not installed the package YET can still judge it. "Not installed" is
      // not an input to defer: the vendor package publishes its setup SQL, and
      // the registry carries those bytes.
      if (flags.inject) {
        const projectDeps = { ...packageJson.dependencies, ...packageJson.devDependencies }
        try {
          await assertDdlCompatibility({
            projectPath: workDir,
            packageNames: names,
            // The versions this command is about to write. A registered package
            // resolves to the registry pin (the version whose capability/setup
            // metadata ships here); an explicit `pkg@x.y.z` binds to that exact
            // version and refuses when no copy/bundle of it exists.
            versions,
            sqlDirs: [join(workDir, '__setup__'), join(workDir, 'migrations')],
            database: databasePackageOf([...Object.keys(projectDeps), ...names]) ?? undefined,
          })
        } catch (error) {
          spinner.stop()
          this.cancelOrLog(error instanceof Error ? error.message : String(error))
          this.exit(1)
        }
      }

      // Dev tooling (stack `tooling`) is a devDependency without `--dev`.
      // On browser-bundled static sites (`projectType: 'static'` with a frontend
      // framework), `@molecule/api-*` packages run only at build time (Vite
      // plugins, prerender scripts) and default to `devDependencies`. On a Node
      // static generator (`framework: 'none'`), `@molecule/api-*` packages are
      // runtime imports of the generator itself (matching `mlcl create`), so
      // they belong in `dependencies`.
      const moleculeMeta = (
        packageJson as { molecule?: { projectType?: string; framework?: string } }
      ).molecule
      const isStaticApp = moleculeMeta?.projectType === 'static'
      const isStaticNode = isStaticApp && moleculeMeta?.framework === 'none'
      const depKeyOf = (stack: AddRequest['stack']): 'dependencies' | 'devDependencies' =>
        flags.dev || stack === 'tooling' || (isStaticApp && !isStaticNode && stack === 'api')
          ? 'devDependencies'
          : 'dependencies'
      const added = new Map<string, string[]>()
      for (const { name, stack } of requests) {
        const depKey = depKeyOf(stack)
        packageJson[depKey] = packageJson[depKey] ?? {}
        packageJson[depKey][name] = versions[name]
        added.set(depKey, [...(added.get(depKey) ?? []), name])
      }
      // Peers go beside the packages that need them: each peer follows its own
      // stack's placement (so a mixed static-site batch puts `@molecule/api-*`
      // peers into `devDependencies` and `@molecule/app-*` peers into
      // `dependencies`), or `devDependencies` when every requested package is dev.
      const allDev = requests.every(({ stack }) => depKeyOf(stack) === 'devDependencies')
      const addedPeers = new Map<'dependencies' | 'devDependencies', string[]>()

      // Declare the required `@molecule/*` peers with them, at their registry pins. A
      // scaffold installs with `--legacy-peer-deps` (its `.npmrc`), which installs no
      // peers, so a provider added alone left its core out of `node_modules` and the
      // first import of it failed. Closed over BOTH dependency maps so a peer that is
      // already declared anywhere is never declared twice.
      for (const peer of peers) {
        const key = allDev ? 'devDependencies' : depKeyOf(getPackageStack(peer) ?? undefined)
        packageJson[key] = packageJson[key] ?? {}
        packageJson[key][peer] = runtime?.versions?.[peer] ?? getMoleculeVersion(peer)
        addedPeers.set(key, [...(addedPeers.get(key) ?? []), peer])
      }

      // The packages --inject wires: the providers and locale bonds declared with them too, or
      // they sit unbonded. inject declares their own third-party dependencies (`busboy` for the
      // Express body parser); declared here, before the one install, inject has nothing left to
      // declare and installs nothing. Skip third-party wiring declarations on framework-free
      // static-node projects (and for build-time `@molecule/api-*` packages on static apps)
      // because `mlcl inject` does not generate `src/bonds/` wiring for them.
      const toInject = [...new Set(names.flatMap((name) => moleculesToInject(name, peers)))]
      const injectThirdPartyTargets = isStaticNode
        ? []
        : isStaticApp
          ? toInject.filter((name) => !name.startsWith('@molecule/api-'))
          : toInject
      if (flags.inject && injectThirdPartyTargets.length > 0) {
        declareInjectedThirdParty(packageJson, injectThirdPartyTargets)
      }

      // A package an earlier add already declared and installed (a provider the add of its
      // interface brought) changes nothing: no write and no second install. Claude added an
      // interface and its provider in two calls, and the second reinstalled the project (harness
      // eval `add`, 2026-11-25).
      const unchanged =
        JSON.stringify(packageJson) === manifestBefore &&
        names.every((name) => installedVersion(name, workDir) === versions[name])
      const previousFeatures = recordedOptionalFeatures(packageJson.molecule)
      const selected = selectedFeatures.filter((feature) => !previousFeatures.includes(feature))
      if (selected.length > 0) {
        packageJson.molecule = {
          ...packageJson.molecule,
          selectedFeatures: [...previousFeatures, ...selected].sort(),
        }
      }
      if (!unchanged || selected.length > 0)
        await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')
      let emittedLogChars = 0
      let reservedForInject = 0
      const emitLog = (msg = ''): boolean => {
        const cost = msg.length + 1
        if (
          flags['max-chars'] !== undefined &&
          emittedLogChars + reservedForInject + cost > flags['max-chars']
        ) {
          return false
        }
        if (this.outputBudget !== undefined && cost > this.outputBudget.remaining) {
          return false
        }
        emittedLogChars += cost
        this.deductOutputBudget(cost)
        this.log(msg)
        return true
      }
      if (unchanged) {
        const msg = t('commands.add.spinners.alreadyAdded', { name: label })
        if (quietChrome) emitLog(msg)
        else spinner.stop(msg)
      } else {
        const entries = [...added]
        const [first, ...rest] = entries.map(([depKey, list]) =>
          t('commands.add.spinners.addedTo', { name: list.join(', '), depKey }),
        )
        if (quietChrome) {
          if (first) {
            if (first.length + 1 > Math.floor(flags['max-chars']! * 0.25)) {
              const totalCount = entries.reduce((sum, [, list]) => sum + list.length, 0)
              const depKeys = entries.map(([depKey]) => depKey).join('/')
              emitLog(`Added ${totalCount} package${totalCount === 1 ? '' : 's'} to ${depKeys}`)
            } else {
              emitLog(first)
            }
          }
        } else {
          spinner.stop(first)
        }
        for (const line of rest) emitLog(line)
      }
      for (const [depKey, list] of addedPeers) {
        const fullLine = t('commands.add.messages.peersAdded', {
          names: list.join(', '),
          depKey,
        })
        if (
          flags['max-chars'] !== undefined &&
          emittedLogChars + fullLine.length + 1 > Math.floor(flags['max-chars'] * 0.45)
        ) {
          emitLog(`Also added ${list.length} peer dependencies to ${depKey}`)
        } else {
          emitLog(fullLine)
        }
      }

      // A registered package is pinned at the registry version on purpose (resolveAddVersion), so
      // that pin needs no word. It used to be announced as "Could not resolve … from npm", a lookup
      // that never ran, on every add of a @molecule package.

      // Install BEFORE the --inject handoff: inject's plan validation resolves
      // the package through node_modules (it warns "Run 'npm install' first"
      // otherwise), and an unattended `add --inject` (agents, the molecule MCP
      // server) must end with the dependency actually on disk.
      if (!flags['no-install'] && !unchanged) {
        spinner.start(t('commands.add.spinners.installing'))

        try {
          await npmInstall(npmInstallRoot(workDir))
          spinner.stop(t('commands.add.spinners.installed'))
        } catch (error) {
          this.warn(`npm install failed: ${error}`)
          spinner.stop(t('commands.add.spinners.installFailed'))
          if (flags['max-chars'] !== undefined) {
            emitLog(t('commands.add.messages.installNote'))
          } else {
            this.log('')
            this.log(chalk.yellow(t('commands.add.messages.installNote')))
          }
          this.error(t('commands.add.errors.installFailed'), { exit: 1 })
        }
      }

      if (names.includes('@molecule/app-auth') || names.includes('@molecule/api-resource-user')) {
        emitLog(AUTH_PRECONFIGURATION_GUIDANCE)
      }

      if (!flags['no-install'] && !unchanged) {
        const prereqHint = formatMissingHostPrerequisitesHint(
          await checkHostPrerequisites(npmInstallRoot(workDir)).catch((_error) => ({
            // Host prerequisite checks are advisory after install; never block `mlcl add`.
            ok: true,
            root: npmInstallRoot(workDir),
            results: [],
          })),
        )
        if (prereqHint) emitLog(prereqHint)
      }

      // --inject: hand off to `mlcl inject`, which wires the packages into the
      // project's bonds. inject prints its own summary, how to call the added packages (`--guide`),
      // and the next steps last. Its own
      // `install` flag defaults to true, so `--no-install` must be FORWARDED —
      // otherwise a command that promised not to install started an `npm install`
      // (r6 acceptance review, F11).
      if (flags.inject) {
        // On a static site (`projectType: 'static'`), `@molecule/api-*` packages
        // are build-time library imports (Vite plugins, prerender scripts), not an
        // HTTP server with `src/bonds/index.mjs`. On a lean Node static site
        // (`framework: 'none'`), all `@molecule/*` packages are imported directly
        // in `src/`, so skip `src/bonds/` injection and print Quick Starts/types.
        const injectTargets = isStaticNode
          ? []
          : isStaticApp
            ? toInject.filter((name) => !name.startsWith('@molecule/api-'))
            : toInject
        const guideTargets = isStaticNode
          ? []
          : isStaticApp
            ? names.filter((name) => !name.startsWith('@molecule/api-'))
            : names
        const staticApiTargets = isStaticNode
          ? names
          : isStaticApp
            ? names.filter((name) => name.startsWith('@molecule/api-'))
            : []
        const allGuideTargets = [...new Set([...guideTargets, ...staticApiTargets])]
        const useUnifiedBatchGuide = flags['max-chars'] !== undefined && allGuideTargets.length > 0
        if (!quietChrome) {
          p.outro(chalk.green(`✓ ${t('commands.add.messages.success', { name: label })}`))
        }
        if (injectTargets.length > 0) {
          let injectMaxCharsArg: string[] = []
          if (flags['max-chars'] !== undefined) {
            const remBeforeInject = Math.max(
              0,
              Math.min(
                flags['max-chars'] - emittedLogChars,
                this.outputBudget?.remaining ?? flags['max-chars'],
              ),
            )
            reservedForInject = Math.min(
              remBeforeInject,
              remBeforeInject >= 120
                ? Math.max(80, Math.floor(remBeforeInject * 0.35))
                : remBeforeInject,
            )
            this.deductOutputBudget(reservedForInject)
            injectMaxCharsArg = ['--max-chars', String(reservedForInject)]
          }
          await this.config.runCommand('inject', [
            ...injectTargets.flatMap((name) => ['--molecule', name]),
            '-p',
            workDir,
            ...(flags['no-install'] ? ['--no-install'] : []),
            ...injectMaxCharsArg,
            ...(useUnifiedBatchGuide ? [] : guideTargets.flatMap((name) => ['--guide', name])),
          ])
        } else {
          try {
            await refreshAgentsCapabilityMap(
              workDir === process.cwd() ? npmInstallRoot(workDir) : process.cwd(),
            )
          } catch (error) {
            this.warn(`Could not update the capability map in AGENTS.md: ${error}`)
          }
        }
        // Run resource client sync before emitting bounded guidance so its exact character length
        // plus nested inject's capped budget are strictly accounted for in the workspace budget.
        const projectRoot = workDir === process.cwd() ? npmInstallRoot(workDir) : process.cwd()
        const remAfterInject =
          flags['max-chars'] !== undefined
            ? Math.max(0, flags['max-chars'] - emittedLogChars - reservedForInject)
            : undefined
        const maxNoticeChars =
          remAfterInject !== undefined
            ? remAfterInject >= 280
              ? Math.floor(remAfterInject * 0.6)
              : remAfterInject
            : undefined
        const resourceClientChars = await this.syncAppResourceClients(
          projectRoot,
          names,
          peers,
          maxNoticeChars,
        )
        emittedLogChars += resourceClientChars
        const guidanceBudget =
          flags['max-chars'] !== undefined
            ? Math.max(0, flags['max-chars'] - emittedLogChars - reservedForInject - 1)
            : undefined
        if (useUnifiedBatchGuide && allGuideTargets.length > 0) {
          const batchLines =
            guidanceBudget !== undefined && guidanceBudget <= 0
              ? []
              : batchAfterAddGuidance(
                  allGuideTargets,
                  declaredNames(packageJson),
                  undefined,
                  (name, opts) =>
                    flags['no-install'] ? [] : addedDeclarations(name, workDir, undefined, opts),
                  {
                    includeWiringLines: staticApiTargets.length > 0,
                    maxChars: guidanceBudget,
                  },
                )
          for (const line of batchLines) emitLog(line)
        } else if (staticApiTargets.length > 0) {
          // Allocate ONE shared budget across mixed batches when guideTargets also printed.
          const sharedStaticBudget =
            guidanceBudget !== undefined
              ? guideTargets.length > 0
                ? Math.max(
                    0,
                    Math.floor(
                      (guidanceBudget * staticApiTargets.length) /
                        Math.max(1, guideTargets.length + staticApiTargets.length),
                    ),
                  )
                : guidanceBudget
              : staticApiTargets.length > 1
                ? 6_600
                : undefined
          const batchLines =
            sharedStaticBudget !== undefined && sharedStaticBudget <= 0
              ? []
              : batchAfterAddGuidance(
                  staticApiTargets,
                  declaredNames(packageJson),
                  undefined,
                  (name, opts) =>
                    flags['no-install'] ? [] : addedDeclarations(name, workDir, undefined, opts),
                  {
                    includeWiringLines: true,
                    maxChars: sharedStaticBudget,
                  },
                )
          for (const line of batchLines) emitLog(line)
        }
        return flags['max-chars'] !== undefined
          ? Math.max(0, flags['max-chars'] - emittedLogChars - reservedForInject)
          : 0
      }

      // The AGENTS.md capability map lists the project's packages: keep it current.
      try {
        // From a full-stack root, `add` moved into the package's workspace: the root is where it ran.
        await refreshAgentsCapabilityMap(
          workDir === process.cwd() ? npmInstallRoot(workDir) : process.cwd(),
        )
      } catch (error) {
        this.warn(`Could not update the capability map in AGENTS.md: ${error}`)
      }
      if (!quietChrome) {
        p.outro(chalk.green(`✓ ${t('commands.add.messages.success', { name: label })}`))
      }

      emitLog('')
      emitLog(t('commands.add.messages.nextSteps'))
      if (flags['no-install']) {
        emitLog(
          `  ${t('commands.add.messages.stepInstall', { command: chalk.cyan('npm install') })}`,
        )
        emitLog(
          `  ${t('commands.add.messages.stepInject', { num: 2, command: chalk.cyan(`${CLI_COMMAND} inject`) })}`,
        )
      } else {
        emitLog(
          `  ${t('commands.add.messages.stepInject', { num: 1, command: chalk.cyan(`${CLI_COMMAND} inject`) })}`,
        )
      }
      const noInjectBudget =
        flags['max-chars'] !== undefined
          ? Math.max(0, flags['max-chars'] - emittedLogChars - 1)
          : names.length > 1
            ? 6_600
            : undefined
      for (const line of noInjectBudget !== undefined && noInjectBudget <= 0
        ? []
        : batchAfterAddGuidance(
            names,
            declaredNames(packageJson),
            undefined,
            (name, opts) =>
              flags['no-install'] ? [] : addedDeclarations(name, workDir, undefined, opts),
            { maxChars: noInjectBudget },
          ))
        emitLog(line)
      return flags['max-chars'] !== undefined
        ? Math.max(0, flags['max-chars'] - emittedLogChars)
        : 0
    } catch (error) {
      // A refusal above already stopped the spinner and said why (`this.exit` and `this.error`
      // throw oclif's CLIError), as does a refusal inside the inject handoff: a line here would
      // repeat it. Anything else failed unreported.
      if (!(error instanceof Errors.CLIError))
        spinner.stop(t('commands.add.spinners.addFailed', { name: label }))
      throw error
    }
  }

  /**
   * Generate typed app resource clients for newly added API resources, reconcile existing
   * generated clients/runtime when authentication (`@molecule/app-auth` or
   * `@molecule/api-resource-user`) is added incrementally, and surface every incompatibility
   * diagnostic clearly instead of discarding it.
   */
  private async syncAppResourceClients(
    projectRoot: string,
    names: readonly string[],
    peers: readonly string[],
    maxNoticeChars?: number,
  ): Promise<number> {
    if (
      !existsSync(join(projectRoot, 'api', 'package.json')) ||
      !existsSync(join(projectRoot, 'app', 'package.json'))
    ) {
      return 0
    }
    const rawRegistry = getRawRegistry()
    const addedResources = names.filter((name) => rawRegistry.packages[name]?.type === 'resource')
    const addedAuth =
      names.includes('@molecule/app-auth') ||
      names.includes('@molecule/api-resource-user') ||
      peers.includes('@molecule/app-auth')
    if (addedResources.length === 0 && !addedAuth) return 0

    const writtenPaths: string[] = []
    const keptPaths: string[] = []
    const fullNoticeLines: string[] = []
    const warningLines: string[] = []

    try {
      const { reconcileProjectResourceClients, writeAppResourceModule } =
        await import('../lib/app-resource-modules.js')
      const { readDeclaredPackages } = await import('../lib/capability-map.js')
      const declared = await readDeclaredPackages(projectRoot)
      const reportedWritten = new Set<string>()
      const reportedKept = new Set<string>()
      const reportedReasons = new Set<string>()

      const reportResult = (
        res: {
          written: Array<{ path: string; source: string }>
          kept: string[]
          reason?: string
          reasons?: string[]
          diagnostics?: string[]
        },
        suppressMissingClientReason: boolean,
      ): void => {
        for (const mod of res.written) {
          if (reportedWritten.has(mod.path)) continue
          reportedWritten.add(mod.path)
          writtenPaths.push(mod.path)
          const exports = extractResourceClientExports(mod.source)
          fullNoticeLines.push(formatGeneratedResourceClientLine(mod.path, exports, 'generated'))
        }
        for (const keptPath of res.kept) {
          if (reportedWritten.has(keptPath) || reportedKept.has(keptPath)) continue
          reportedKept.add(keptPath)
          keptPaths.push(keptPath)
          const existingSource = readFileSync(join(projectRoot, keptPath), 'utf8')
          const exports = extractResourceClientExports(existingSource)
          fullNoticeLines.push(formatGeneratedResourceClientLine(keptPath, exports, 'existing'))
        }
        const allReasons = [
          ...(res.reason ? [res.reason] : []),
          ...(Array.isArray(res.reasons) ? res.reasons : []),
          ...(Array.isArray(res.diagnostics) ? res.diagnostics : []),
        ]
        for (const reason of allReasons) {
          if (
            suppressMissingClientReason &&
            reason.startsWith('no app resource client available for ')
          ) {
            continue
          }
          if (reportedReasons.has(reason)) continue
          reportedReasons.add(reason)
          warningLines.push(`Warning: ${reason}`)
        }
      }

      if (addedAuth) {
        const reconciled = await reconcileProjectResourceClients(projectRoot, rawRegistry, declared)
        reportResult(reconciled, true)
      }

      for (const name of addedResources) {
        const generated = await writeAppResourceModule(projectRoot, rawRegistry, declared, name)
        reportResult(generated, true)
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      warningLines.push(`Warning: Could not reconcile app resource clients: ${detail}`)
    }

    const linesLen = (lines: readonly string[]): number =>
      lines.reduce((sum, l) => sum + l.length + 1, 0)
    const allFull = [...fullNoticeLines, ...warningLines]
    let toEmit: string[] = allFull

    if (maxNoticeChars !== undefined && linesLen(allFull) > maxNoticeChars) {
      // Compact multiple resource-client lines into crisp path summaries while preserving warnings.
      const compactSummaries: string[] = []
      const formatCompactGroup = (label: string, paths: readonly string[]): string =>
        `${label} (${paths.length}): ${paths.join(', ')} (import typed exports instead of raw http.get).`
      if (writtenPaths.length > 0) {
        compactSummaries.push(formatCompactGroup('Generated app resource clients', writtenPaths))
      }
      if (keptPaths.length > 0) {
        compactSummaries.push(formatCompactGroup('Existing app resource clients', keptPaths))
      }
      const candidates = [...warningLines, ...compactSummaries]
      const bounded: string[] = []
      let used = 0
      for (const line of candidates) {
        if (used + line.length + 1 <= maxNoticeChars) {
          bounded.push(line)
          used += line.length + 1
        } else {
          const room = maxNoticeChars - used - 1
          if (room >= 24) {
            const slice = line.slice(0, room - 3)
            const cut = slice.lastIndexOf(' ')
            const clean = (cut > slice.length / 2 ? slice.slice(0, cut) : slice).trimEnd()
            bounded.push(`${clean}...`)
          }
          break
        }
      }
      toEmit = bounded
    }

    let loggedChars = 0
    for (const line of toEmit) {
      const cost = line.length + 1
      if (this.outputBudget !== undefined && cost > this.outputBudget.remaining) break
      loggedChars += cost
      this.deductOutputBudget(cost)
      this.log(line)
    }
    return loggedChars
  }
}

/**
 * The version of a package installed where a workspace resolves it.
 *
 * @param name - The package.
 * @param workDir - The workspace.
 * @returns Its installed version, or undefined when it is not installed.
 */
function installedVersion(name: string, workDir: string): string | undefined {
  const dir = installedPackageDir(name, workDir)
  if (!dir) return undefined
  try {
    return (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version?: string })
      .version
  } catch (_error) {
    // An unreadable manifest is not an installed package.
    return undefined
  }
}
