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
  afterAddGuidance,
  declaredNames,
  extractResourceClientExports,
  formatGeneratedResourceClientLine,
  installedPackageDir,
  providerDeclarations,
  supersedesGuidanceLine,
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
  type MoleculePeerManifest,
  moleculesToInject,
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

/** An app written from the starter templates, which records the features its files have. */
interface StarterApp {
  appDir: string
  /** The project's other half, in a full-stack project. */
  apiDir?: string
  framework: string
  projectName: string
  features: Set<string>
  /** The packages the project declared before the add. */
  declared: string[]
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
    molecule?: { framework?: string; templateFeatures?: unknown }
  }
  const recorded = pkg.molecule?.templateFeatures
  if (!Array.isArray(recorded) || !pkg.molecule?.framework) return undefined
  return {
    appDir,
    apiDir,
    framework: pkg.molecule.framework,
    projectName: pkg.name ?? 'app',
    features: new Set(recorded.filter((name): name is string => typeof name === 'string')),
    declared: [...manifestNames(appDir), ...manifestNames(apiDir)],
  }
}

type AddFlags = { 'no-install': boolean; dev: boolean; inject: boolean; capability?: string }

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

  public async run(): Promise<void> {
    const { argv, flags } = await this.parse(Add)
    assertProjectRuntime(process.cwd(), flags.runtime)
    let named = (argv as string[]).filter((argument) => argument.length > 0)
    if (named.length === 0 && !flags.capability) this.error(t('commands.add.errors.missingName'))

    const swift = swiftAppDirectory(process.cwd())
    if (swift && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || flags.capability || named.some((name) => !name.startsWith('@molecule/app-')))
        this.error('Add Swift app bindings separately from API and development dependencies.')
      await changeSwiftBonds(swift, named, { inject: flags.inject })
      this.log(`Wired ${named.join(', ')} in ${swift}`)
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
      this.log(
        `${flags.inject ? 'Installed and wired' : 'Added'} ${packages.join(', ')} in ${pythonRoot}`,
      )
      if (!frontend.length) return
      named = frontend
    }

    p.intro(chalk.bgCyan(` ${t('commands.add.labels.intro')} `))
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
      this.log(`${action} ${packages.join(', ')} in ${goRoot}`)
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
      this.log(t('commands.php.messages.updated', { root: php }))
      return
    }
    const java = detectJavaProject(process.cwd())
    if (java && named.some((arg) => arg.startsWith('@molecule/api-'))) {
      if (flags.dev) this.error('Java API bonds are runtime dependencies.')
      await changeJavaBonds(java, named, flags.inject)
      this.log(`Updated Java API packages in ${java}`)
      return
    }
    const elixir = detectElixirProject(process.cwd())
    if (elixir && named.some((name) => name.startsWith('@molecule/api-'))) {
      if (flags.dev) this.error('Elixir API packages cannot be added as dev dependencies.')
      await changeElixirProject(elixir, named, flags.inject ? 'inject' : 'add')
      this.log(`Updated Elixir API packages in ${elixir}`)
      return
    }
    const kotlin = detectKotlinApp(process.cwd())
    if (kotlin && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || !named.every((name) => name.startsWith('@molecule/app-'))) {
        this.error('Select Kotlin providers separately from API or development dependencies.')
      }
      await changeKotlinBonds(kotlin, named, { inject: flags.inject })
      this.log(`${flags.inject ? 'Wired' : 'Already bundled'} ${named.join(', ')} in ${kotlin}`)
      return
    }
    const csharp = detectCSharpProject(process.cwd())
    const csharpNames = named.map((argument) => parseAddArgument(argument).name)
    if (csharp && csharpNames.some((name) => name.startsWith('@molecule/api-'))) {
      if (flags.dev || csharpNames.some((name) => !name.startsWith('@molecule/api-'))) {
        this.error('Add C# API packages in a separate command from app or dev dependencies.')
      }
      await changeCSharpProject(csharp, csharpNames, flags.inject)
      this.log(`Updated C# API packages in ${csharp}`)
      return
    }
    const ruby = detectRubyProject(process.cwd())
    if (ruby && named.some((item) => item.startsWith('@molecule/api-'))) {
      if (flags.dev || named.some((item) => !item.startsWith('@molecule/api-')))
        this.error('Add Ruby API dependencies separately.')
      await changeRubyProject(ruby, named, Boolean(flags.inject))
      this.log(`Updated Ruby API packages in ${ruby}`)
      return
    }
    const app = detectFlutterApp(process.cwd())
    if (app && named.some((name) => name.startsWith('@molecule/app-'))) {
      if (flags.dev || !named.every((name) => name.startsWith('@molecule/app-'))) {
        this.error('Select Flutter providers separately from API or development dependencies.')
      }
      await changeFlutterBonds(app, named, { inject: flags.inject, install: !flags['no-install'] })
      this.log(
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
      this.log(`Updated Rust API packages in ${rust}`)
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
      p.cancel(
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
      onWait: (pid) => this.log(t('commands.add.messages.waitingForLock', { pid })),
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
    const plans = await Promise.all(
      [...groups].map(async ([workDir, requests]) => ({
        workDir,
        requests,
        plan: await this.planAdd(workDir, requests),
      })),
    )
    for (const { workDir, requests, plan } of plans)
      await this.addTo(
        workDir,
        requests,
        flags,
        plan,
        selectOptionalFeatures(requests.map((request) => request.name)),
      )
    if (starter) {
      const requested = [...groups.values()].flat().map((request) => request.name)
      await this.addFeatureFiles(starter, requested, flags)
    }
    if (appDir && apiDir) {
      const appRequests = groups.get(appDir)?.map((request) => request.name) ?? []
      const added = manifestNames(appDir).filter((name) => !appBefore.has(name))
      await this.injectAppFeatureRoutes(
        apiDir,
        appBefore,
        appRequests,
        [...appRequests, ...added],
        selectOptionalFeatures(appRequests),
        flags,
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
    if (resources.length > 0)
      await this.config.runCommand('inject', [
        ...resources.flatMap((pkg) => ['--molecule', pkg.name]),
        '-p',
        apiDir,
        ...(flags['no-install'] ? ['--no-install'] : []),
      ])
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
  ): Promise<void> {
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
    ])
    const added = [...after].filter((feature) => !before.has(feature))
    const vars = {
      before: providerTemplateVars(app.declared, registry),
      after: providerTemplateVars(names, registry),
    }
    if (added.length === 0 && JSON.stringify(vars.before) === JSON.stringify(vars.after)) return
    // The packages only the features' files import (the settings panel brought by billing).
    const declared = new Set(manifestNames(app.appDir))
    const missing = featureTemplatePackages(
      join(getTemplatesDir(), 'app'),
      app.framework,
      new Set(added),
    ).filter((name) => !declared.has(name) && getRawRegistry().packages[name])
    if (missing.length > 0) {
      const requests = missing.map((name) => this.request(name))
      await this.addTo(app.appDir, requests, flags, await this.planAdd(app.appDir, requests))
      for (const feature of deriveOptionalFeatures(missing, registry, [...after]))
        after.add(feature)
    }
    const changes = await writeAddedFeatureFiles({
      appDir: app.appDir,
      framework: app.framework,
      projectName: app.projectName,
      before,
      after,
      varsBefore: vars.before,
      varsAfter: vars.after,
    })
    const manifestPath = join(app.appDir, 'package.json')
    const manifest = JSON.parse(await readFile(manifestPath, 'utf-8'))
    manifest.molecule = { ...manifest.molecule, templateFeatures: [...after].sort() }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    const shown = (path: string): string => relative(process.cwd(), join(app.appDir, path))
    if (changes.created.length + changes.merged.length + changes.conflicted.length === 0) return
    const reported =
      added.length > 0
        ? added
        : activeInputs
            .map((name) => registry.find((pkg) => pkg.name === name)?.molecule?.optionalFeature)
            .filter((feature): feature is string => Boolean(feature && after.has(feature)))
    const loggedFeatures = [...new Set(reported)].sort()
    this.log(t('commands.add.messages.featureFiles', { features: loggedFeatures.join(', ') }))
    for (const path of changes.created) this.log(`  + ${shown(path)}`)
    for (const path of changes.merged) this.log(`  ~ ${shown(path)}`)
    for (const { path, diff } of changes.conflicted) {
      this.log(`  ! ${t('commands.add.messages.featureFileConflict', { path: shown(path) })}`)
      this.log(diff)
    }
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
      p.log.info(
        t('commands.add.messages.capabilityResolved', {
          query,
          name: resolved.name,
          because: resolved.because,
        }),
      )
      return resolved.name
    }
    const lines = resolved.choices.map(
      (hit) => `  ${hit.name}  ${hit.label}\n      ${installCommand(hit.name)}`,
    )
    p.cancel(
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
      p.log.warn(t('commands.add.warnings.replaced', { name, replacement }))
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
      p.cancel(t('commands.add.errors.toolingAtRoot', { name }))
      this.exit(1)
    }
    if (stack !== 'api' && stack !== 'app') {
      p.cancel(t('commands.add.errors.workspaceUnknown', { name }))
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
      p.cancel(t('commands.add.errors.noPackageJson', { dir: workDir }))
      this.exit(1)
    }

    const packageJson: AddPlan['packageJson'] = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
    const declared = { ...packageJson.dependencies, ...packageJson.devDependencies }
    const projected = { ...declared, ...Object.fromEntries(names.map((name) => [name, ''])) }
    const framework = rendererFramework({ ...packageJson, dependencies: projected })
    const appFramework = framework ? loadAppFrameworks()[framework] : undefined
    // Web push depends on a service worker when explicitly requested in a browser project.
    const worker =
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
    const { missing, refused } = inspectMoleculePeers(roots, undefined, framework, addedSeeds, [], {
      scopeToRequested: true,
    })
    if (refused.length > 0) {
      p.cancel(t('commands.add.errors.webOnly', { list: describeWebOnlyChains(refused) }))
      this.exit(1)
    }
    // Static sites have no Express runtime and read build-time env vars directly
    // (Vite loadEnv / --env-file), so auto-pulling the server-only env secrets
    // provider would only leave an unused package warning.
    const isStaticManifest =
      (packageJson as { molecule?: { projectType?: string } }).molecule?.projectType === 'static'
    const filteredMissing = isStaticManifest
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
  ): Promise<void> {
    const names = requests.map((request) => request.name)
    const label = names.join(', ')
    const runtime = projectApiRuntimeConfig(workDir)
    assertRuntimePackages(runtime, peers)

    const spinner = createSpinner()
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
          p.cancel(error instanceof Error ? error.message : String(error))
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
          p.cancel(error instanceof Error ? error.message : String(error))
          this.exit(1)
        }
      }

      // Dev tooling (stack `tooling`) is a devDependency without `--dev`.
      // On a static site (`projectType: 'static'`), `@molecule/api-*` packages
      // run only at build time (Vite plugins, prerender scripts), never in the
      // browser bundle, so they also default to `devDependencies`.
      const isStaticApp =
        (packageJson as { molecule?: { projectType?: string } }).molecule?.projectType === 'static'
      const depKeyOf = (stack: AddRequest['stack']): 'dependencies' | 'devDependencies' =>
        flags.dev || stack === 'tooling' || (isStaticApp && stack === 'api')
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
      // declare and installs nothing.
      const toInject = [...new Set(names.flatMap((name) => moleculesToInject(name, peers)))]
      if (flags.inject) declareInjectedThirdParty(packageJson, toInject)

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
      if (unchanged) spinner.stop(t('commands.add.spinners.alreadyAdded', { name: label }))
      else {
        const [first, ...rest] = [...added].map(([depKey, list]) =>
          t('commands.add.spinners.addedTo', { name: list.join(', '), depKey }),
        )
        spinner.stop(first)
        for (const line of rest) this.log(line)
      }
      for (const [depKey, list] of addedPeers) {
        this.log(t('commands.add.messages.peersAdded', { names: list.join(', '), depKey }))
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
          this.log('')
          this.log(chalk.yellow(t('commands.add.messages.installNote')))
          this.error(t('commands.add.errors.installFailed'), { exit: 1 })
        }
      }

      if (names.includes('@molecule/app-auth') || names.includes('@molecule/api-resource-user')) {
        this.log(AUTH_PRECONFIGURATION_GUIDANCE)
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
        const isStaticNode =
          isStaticApp &&
          (packageJson as { molecule?: { framework?: string } }).molecule?.framework === 'none'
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
        p.outro(chalk.green(`✓ ${t('commands.add.messages.success', { name: label })}`))
        if (injectTargets.length > 0) {
          await this.config.runCommand('inject', [
            ...injectTargets.flatMap((name) => ['--molecule', name]),
            '-p',
            workDir,
            ...(flags['no-install'] ? ['--no-install'] : []),
            ...guideTargets.flatMap((name) => ['--guide', name]),
          ])
          // `inject --guide` skips `afterAddGuidance` for a second provider sharing the same
          // core in one batch, so emit any supersedes overlap note for those skipped entries.
          const injectGuideRegistry = getRawRegistry()
          const seenInjectGuideApis = new Set<string>()
          const installedNow = declaredNames(packageJson)
          for (const name of guideTargets) {
            const api = injectGuideRegistry.packages[name]?.implements ?? name
            if (seenInjectGuideApis.has(api)) {
              const overlap = supersedesGuidanceLine(name, installedNow)
              if (overlap) this.log(overlap)
            } else {
              seenInjectGuideApis.add(api)
            }
          }
        } else {
          try {
            await refreshAgentsCapabilityMap(
              workDir === process.cwd() ? npmInstallRoot(workDir) : process.cwd(),
            )
          } catch (error) {
            this.warn(`Could not update the capability map in AGENTS.md: ${error}`)
          }
        }
        const seenApiGuides = new Set<string>()
        const seenQuickStarts = new Set<string>()
        const guideRegistry = getRawRegistry()
        for (const name of staticApiTargets) {
          const api = guideRegistry.packages[name]?.implements ?? name
          const qs = guideRegistry.packages[api]?.quickStart?.trim()
          const isProvider = name !== api
          if (seenApiGuides.has(api)) {
            if (isProvider && !flags['no-install']) {
              const pDecls = providerDeclarations(name, workDir, guideRegistry)
              if (pDecls.length > 0) {
                this.log(`${name} declarations:`)
                for (const text of pDecls) {
                  for (const line of text.split('\n')) this.log(`    ${line}`)
                }
              }
            }
            const secrets = guideRegistry.packages[name]?.secrets ?? []
            if (secrets.length > 0) {
              const envNames = secrets.map((secret) =>
                secret.required === false
                  ? t('commands.add.messages.envVarOptional', { name: secret.name })
                  : secret.name,
              )
              this.log(t('commands.add.messages.envVars', { names: envNames.join(', ') }))
            }
            const overlap = supersedesGuidanceLine(name, declaredNames(packageJson))
            if (overlap) this.log(overlap)
            continue
          }
          const omitQuickStart = Boolean(qs && seenQuickStarts.has(qs))
          seenApiGuides.add(api)
          if (qs) seenQuickStarts.add(qs)
          if (isProvider) {
            const providerExports = guideRegistry.packages[name]?.exports ?? []
            const factory =
              providerExports.find((sym) => sym === 'createProvider') ??
              providerExports.find((sym) => /^create[A-Z]/.test(sym))
            const factoryHint = factory ? ` (or ${factory}(...))` : ''
            this.log(
              `Wire ${name} into ${api} at startup: import { setProvider } from '${api}'; import { provider } from '${name}'; setProvider(provider)${factoryHint}`,
            )
          }
          for (const line of afterAddGuidance(
            name,
            declaredNames(packageJson),
            undefined,
            flags['no-install'] ? [] : addedDeclarations(name, workDir),
            { omitQuickStart },
          )) {
            this.log(line)
          }
        }
        // When an API resource package is added to a full-stack project, generate its typed
        // app-side client (`app/src/resources/<name>.ts`) if not already present, and surface
        // the client path and exported hooks so callers use them instead of raw http.get wrappers.
        const projectRoot = workDir === process.cwd() ? npmInstallRoot(workDir) : process.cwd()
        if (
          existsSync(join(projectRoot, 'api', 'package.json')) &&
          existsSync(join(projectRoot, 'app', 'package.json'))
        ) {
          try {
            const { writeAppResourceModule } = await import('../lib/app-resource-modules.js')
            const { readDeclaredPackages } = await import('../lib/capability-map.js')
            const rawRegistry = getRawRegistry()
            const declared = await readDeclaredPackages(projectRoot)
            for (const name of names) {
              if (rawRegistry.packages[name]?.type === 'resource') {
                const generated = await writeAppResourceModule(
                  projectRoot,
                  rawRegistry,
                  declared,
                  name,
                )
                for (const mod of generated.written) {
                  const exports = extractResourceClientExports(mod.source)
                  this.log(formatGeneratedResourceClientLine(mod.path, exports, 'generated'))
                }
                for (const keptPath of generated.kept) {
                  const existingSource = readFileSync(join(projectRoot, keptPath), 'utf8')
                  const exports = extractResourceClientExports(existingSource)
                  this.log(formatGeneratedResourceClientLine(keptPath, exports, 'existing'))
                }
              }
            }
          } catch (_error) {
            // Best-effort: never fail `add --inject` if optional client generation cannot run.
          }
        }
        return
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
      p.outro(chalk.green(`✓ ${t('commands.add.messages.success', { name: label })}`))

      this.log('')
      this.log(t('commands.add.messages.nextSteps'))
      if (flags['no-install']) {
        this.log(
          `  ${t('commands.add.messages.stepInstall', { command: chalk.cyan('npm install') })}`,
        )
        this.log(
          `  ${t('commands.add.messages.stepInject', { num: 2, command: chalk.cyan(`${CLI_COMMAND} inject`) })}`,
        )
      } else {
        this.log(
          `  ${t('commands.add.messages.stepInject', { num: 1, command: chalk.cyan(`${CLI_COMMAND} inject`) })}`,
        )
      }
      for (const name of names)
        for (const line of afterAddGuidance(
          name,
          declaredNames(packageJson),
          undefined,
          flags['no-install'] ? [] : addedDeclarations(name, workDir),
        ))
          this.log(line)
    } catch (error) {
      // A refusal above already stopped the spinner and said why (`this.exit` and `this.error`
      // throw oclif's CLIError), as does a refusal inside the inject handoff: a line here would
      // repeat it. Anything else failed unreported.
      if (!(error instanceof Errors.CLIError))
        spinner.stop(t('commands.add.spinners.addFailed', { name: label }))
      throw error
    }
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
