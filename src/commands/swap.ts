import { readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

import * as p from '@clack/prompts'
import { Args, Command, Flags, type Interfaces } from '@oclif/core'
import chalk from 'chalk'

import {
  apiRuntimeFlag,
  assertProjectRuntime,
  assertRuntimePackages,
  projectApiRuntimeConfig,
} from '../lib/api-runtime.js'
import { refreshAgentsCapabilityMap } from '../lib/capability-map.js'
import { changeCSharpProject, detectCSharpProject } from '../lib/csharp-project.js'
import { assertDdlCompatibility } from '../lib/database-compatibility.js'
import { changeElixirProject, detectElixirProject } from '../lib/elixir-project.js'
import { appendSecretsToEnvFile, type EnvAppendResult } from '../lib/env-file.js'
import { collectSecrets } from '../lib/features.js'
import { changeFlutterBonds, detectFlutterApp } from '../lib/flutter-bonds.js'
import { formatGeneratedFiles } from '../lib/format.js'
import { changeGoProject, detectGoProject } from '../lib/go-project.js'
import { t } from '../lib/i18n.js'
import {
  applyBondSwap,
  BondSwapError,
  type BondSwapResult,
  detectProjectRoot,
  resolveBondPaths,
} from '../lib/integrate.js'
import { changeJavaBonds } from '../lib/java-bonds.js'
import { detectJavaProject } from '../lib/java-project.js'
import { changeKotlinBonds, detectKotlinApp } from '../lib/kotlin-bonds.js'
import { syncMigrateRunner } from '../lib/migrate-runner.js'
import { npmInstall } from '../lib/npm-install.js'
import { npmInstallRoot } from '../lib/npm-install-root.js'
import { frameworksAcceptedBy, packageFramework } from '../lib/package-search.js'
import { detectPhpProject, swapPhpProvider } from '../lib/php-project.js'
import { withProjectLock } from '../lib/project-lock.js'
import { changePythonProject, detectPythonProject } from '../lib/python-project.js'
import { getMoleculeVersion, loadAppFrameworks, loadRegistry } from '../lib/registry.js'
import { changeRubyProject, detectRubyProject } from '../lib/ruby-project.js'
import { detectRustProject, swapRustProvider } from '../lib/rust-project.js'
import { syncProjectAssets } from '../lib/scaffold.js'
import type { InferredPackage } from '../lib/schema.js'
import { createSpinner } from '../lib/spinner.js'
import { dropReplacedProviderDependencies } from '../lib/swap-orphans.js'
import { changeSwiftBonds, swiftAppDirectory } from '../lib/swift-bonds.js'
import { setTelemetryContext } from '../lib/telemetry.js'
import { describeWebOnlyChains, rendererFramework, webOnlyChains } from '../lib/web-only.js'

/** The provider a swap installs and the project it goes into. */
interface SwapTarget {
  newName: string
  newPkg: InferredPackage
  implementsInterface: string
  stack: 'api' | 'app'
  projectPath: string
  spinner: ReturnType<typeof createSpinner>
  registry: InferredPackage[]
}

export default class Swap extends Command {
  static override description = t('commands.swap.description')

  static override examples = [
    '<%= config.bin %> <%= command.id %> @molecule/app-icons-lucide',
    '<%= config.bin %> <%= command.id %> @molecule/api-database-mysql --no-interactive',
    '<%= config.bin %> <%= command.id %> @molecule/api-oauth-apple --replace @molecule/api-oauth-github',
  ]

  static override args = {
    molecule: Args.string({
      description: t('commands.swap.args.molecule'),
      required: true,
    }),
  }

  static override flags = {
    runtime: apiRuntimeFlag,
    replace: Flags.string({
      char: 'r',
      description: t('commands.swap.flags.replace'),
    }),
    'no-interactive': Flags.boolean({
      description: t('commands.swap.flags.noInteractive'),
      default: false,
    }),
    install: Flags.boolean({
      description: t('commands.swap.flags.install'),
      default: true,
      allowNo: true,
    }),
    format: Flags.boolean({
      description: t('commands.swap.flags.format'),
      default: true,
      allowNo: true,
    }),
  }

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(Swap)
    assertProjectRuntime(process.cwd(), flags.runtime)
    const php = detectPhpProject(process.cwd())
    if (php && !args.molecule.startsWith('@molecule/app-')) {
      if (flags.runtime !== undefined) this.error(t('commands.php.errors.runtime'))
      if (!args.molecule.startsWith('@molecule/api-')) this.error(t('commands.php.errors.apiOnly'))
      await swapPhpProvider(php, args.molecule, flags.replace)
      this.log(t('commands.php.messages.updated', { root: php }))
      return
    }
    const kotlin = detectKotlinApp(process.cwd())
    if (kotlin && args.molecule.startsWith('@molecule/app-')) {
      await changeKotlinBonds(kotlin, [args.molecule], { swap: true, replace: flags.replace })
      this.log(`Wired ${args.molecule} in ${kotlin}`)
      return
    }
    const app = detectFlutterApp(process.cwd())
    if (app && args.molecule.startsWith('@molecule/app-')) {
      await changeFlutterBonds(app, [args.molecule], {
        operation: 'swap',
        inject: true,
        install: flags.install,
        replace: flags.replace,
      })
      this.log(`Wired ${args.molecule} in ${app}`)
      return
    }
    const swift = swiftAppDirectory(process.cwd())
    if (swift && args.molecule.startsWith('@molecule/app-')) {
      await changeSwiftBonds(swift, [args.molecule], { replace: flags.replace })
      this.log(`Wired ${args.molecule} in ${swift}`)
      return
    }
    const pythonRoot = detectPythonProject(process.cwd())
    if (pythonRoot && !args.molecule?.startsWith('@molecule/app-')) {
      if (!args.molecule) this.error('Name the Python provider to swap in.')
      await changePythonProject(pythonRoot, [args.molecule], 'swap', {
        replace: flags.replace,
        install: flags.install,
      })
      this.log(`Wired ${args.molecule} in ${pythonRoot}`)
      return
    }
    const java = detectJavaProject(process.cwd())
    if (java && args.molecule.startsWith('@molecule/api-')) {
      await changeJavaBonds(java, [args.molecule], true, { replace: flags.replace })
      this.log(`Selected ${args.molecule} in ${java}`)
      return
    }
    const elixir = detectElixirProject(process.cwd())
    if (elixir && args.molecule?.startsWith('@molecule/api-')) {
      await changeElixirProject(elixir, [args.molecule], 'swap', flags.replace)
      this.log(`Selected ${args.molecule} in ${elixir}`)
      return
    }
    const csharp = detectCSharpProject(process.cwd())
    if (csharp && args.molecule.startsWith('@molecule/api-')) {
      if (!flags.replace) this.error('Specify the active provider with --replace.')
      await changeCSharpProject(csharp, [args.molecule], true, flags.replace)
      this.log(`Selected ${args.molecule} in ${csharp}`)
      return
    }
    const ruby = detectRubyProject(process.cwd())
    if (ruby && args.molecule.startsWith('@molecule/api-')) {
      if (!flags.replace) this.error('Name the Ruby provider to replace with --replace.')
      await changeRubyProject(ruby, [args.molecule], true, flags.replace)
      this.log(`Selected ${args.molecule} in ${ruby}`)
      return
    }
    const target = await this.resolveTarget(args, flags)
    if ('rustPath' in target) {
      await swapRustProvider(target.rustPath, args.molecule, flags.replace)
      this.log(`Selected ${args.molecule} in ${target.rustPath}`)
      return
    }
    if ('goRoot' in target) {
      if (flags.runtime !== undefined) this.error('Omit --runtime when wiring a Go API.')
      await changeGoProject(target.goRoot, [args.molecule], 'swap', {
        replace: flags.replace,
        install: flags.install,
      })
      this.log(`Wired ${args.molecule} in ${target.goRoot}`)
      return
    }
    assertRuntimePackages(projectApiRuntimeConfig(target.projectPath), [target.newName])
    // Lock the directory npm installs into for the project the swap changes.
    await withProjectLock(npmInstallRoot(target.projectPath), () => this.swapWith(flags, target), {
      onWait: (pid) => this.log(t('commands.add.messages.waitingForLock', { pid })),
    })
  }

  /**
   * Resolve the new provider and the project it goes into, before anything is written.
   *
   * @param args - The command arguments.
   * @param flags - The command flags.
   * @returns A Go API directory or the JavaScript provider and its project metadata.
   */
  private async resolveTarget(
    args: Interfaces.InferredArgs<typeof Swap.args>,
    flags: Interfaces.InferredFlags<typeof Swap.flags>,
  ): Promise<SwapTarget | { goRoot: string } | { rustPath: string }> {
    const goRoot = detectGoProject(process.cwd())
    if (goRoot && !args.molecule.startsWith('@molecule/app-')) return { goRoot }
    setTelemetryContext({
      swapTo: args.molecule?.slice(0, 80),
      swapFrom: flags.replace?.slice(0, 80),
    })
    const newName = args.molecule
    const rustPath = detectRustProject(process.cwd())
    if (rustPath && newName.startsWith('@molecule/api-')) return { rustPath }

    p.intro(chalk.bgCyan(` ${t('commands.swap.labels.intro')} `))

    if (!newName.startsWith('@molecule/')) {
      p.cancel(t('commands.swap.errors.mustBeMolecule'))
      this.exit(1)
    }

    const spinner = createSpinner()

    // 1. Resolve the new provider from the registry
    spinner.start(t('commands.swap.spinners.resolving'))

    const registry = [...loadRegistry('api'), ...loadRegistry('app')]
    const newPkg = registry.find((pkg) => pkg.name === newName)

    if (!newPkg) {
      spinner.stop(chalk.red(t('commands.swap.errors.notFound', { name: newName })))
      p.cancel(t('commands.swap.errors.cannotResolve'))
      this.exit(1)
    }

    if (newPkg.molecule?.type !== 'provider' || !newPkg.molecule?.implements) {
      spinner.stop(chalk.red(t('commands.swap.errors.notProvider', { name: newName })))
      p.cancel(t('commands.swap.errors.notProviderDetail'))
      this.exit(1)
    }

    const implementsInterface = newPkg.molecule.implements
    // A provider is in the api or app registry (loaded above), so its stack is one of the two.
    const stack = newPkg.molecule.stack === 'api' ? 'api' : 'app'
    spinner.stop(
      t('commands.swap.spinners.resolved', {
        name: chalk.cyan(newName),
        interface: chalk.dim(implementsInterface),
      }),
    )

    // 2. Detect project path (marker, api/ or app/ subdirectory, or src/bonds/)
    const projectPath = await detectProjectRoot(process.cwd(), stack)
    if (!projectPath) {
      p.cancel(t('commands.swap.errors.noProjectDir', { stack }))
      this.exit(1)
    }
    return { newName, newPkg, implementsInterface, stack, projectPath, spinner, registry }
  }

  /**
   * Swap, under the project lock.
   *
   * @param flags - The command flags.
   * @param target - What {@link resolveTarget} found.
   */
  private async swapWith(
    flags: Interfaces.InferredFlags<typeof Swap.flags>,
    target: SwapTarget,
  ): Promise<void> {
    const { newName, newPkg, implementsInterface, stack, projectPath, spinner, registry } = target

    // 3. Find the existing provider for this interface
    spinner.start(t('commands.swap.spinners.findingExisting'))

    const packageJsonPath = join(projectPath, 'package.json')
    const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf-8'))
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

    if (stack === 'app') {
      const projectFramework = rendererFramework(packageJson)
      const appFrameworks = loadAppFrameworks()
      const providerFramework =
        newPkg.molecule?.framework ??
        packageFramework(
          {
            stack: newPkg.molecule?.stack,
            framework: newPkg.molecule?.framework,
            runtimeDependencies: newPkg.molecule?.runtimeDependencies,
          },
          appFrameworks,
        )
      if (
        projectFramework &&
        providerFramework &&
        !frameworksAcceptedBy(projectFramework, appFrameworks).includes(providerFramework)
      ) {
        spinner.stop(
          chalk.red(
            t('commands.swap.errors.incompatibleFramework', {
              name: newName,
              providerFramework,
              projectFramework,
            }),
          ),
        )
        p.cancel(
          t('commands.swap.errors.incompatibleFrameworkDetail', {
            projectFramework,
          }),
        )
        this.exit(1)
      }
      if (projectFramework === 'react-native') {
        const chains = webOnlyChains([newName], new Map(registry.map((pkg) => [pkg.name, pkg])))
        if (chains.length > 0) {
          spinner.stop(chalk.red(t('commands.swap.errors.webOnly', { name: newName })))
          p.cancel(describeWebOnlyChains(chains))
          this.exit(1)
        }
      }
    }

    let oldPkg: InferredPackage | undefined

    if (flags.replace) {
      // User specified which provider to replace
      oldPkg = registry.find((pkg) => pkg.name === flags.replace)
      if (!oldPkg) {
        spinner.stop(chalk.red(t('commands.swap.errors.replaceNotFound', { name: flags.replace })))
        p.cancel(t('commands.swap.errors.replaceNotFoundDetail'))
        this.exit(1)
      }
    } else {
      // Auto-detect: find installed provider for the same interface
      const candidates: InferredPackage[] = []
      for (const depName of Object.keys(deps)) {
        if (!depName.startsWith('@molecule/')) continue
        const pkg = registry.find((r) => r.name === depName)
        if (pkg?.molecule?.type === 'provider' && pkg.molecule.implements === implementsInterface) {
          candidates.push(pkg)
        }
      }

      if (candidates.length === 0) {
        spinner.stop(
          chalk.red(
            t('commands.swap.errors.noExistingProvider', { interface: implementsInterface }),
          ),
        )
        p.cancel(t('commands.swap.errors.noExistingProviderDetail'))
        this.exit(1)
      }

      // A manifest also declares providers it never wires (the peers a bundle imports, such as
      // a capture provider beside the real one). The provider to replace is the one the
      // project's setup file imports; ask only when that does not settle it.
      if (candidates.length > 1) {
        const wired: InferredPackage[] = []
        for (const candidate of candidates) {
          const { bondsIndexFile, oldBondName } = await resolveBondPaths(
            projectPath,
            candidate.name,
            candidate.name,
          )
          const index = await readFile(bondsIndexFile, 'utf-8').catch(() => '')
          // Bond names are lowercase letters, digits and hyphens (extractBondName).
          if (new RegExp(`from\\s*['"]\\./${oldBondName}\\.m?js['"]`).test(index))
            wired.push(candidate)
        }
        if (wired.length === 1) candidates.splice(0, candidates.length, ...wired)
      }

      if (candidates.length > 1) {
        spinner.stop(
          chalk.yellow(
            t('commands.swap.errors.multipleProviders', { interface: implementsInterface }),
          ),
        )
        // Interactive: ask which one to replace. Non-interactive has nobody to
        // ask, so it needs --replace.
        if (flags['no-interactive']) {
          p.note(
            candidates.map((c) => `  ${c.name}`).join('\n'),
            t('commands.swap.labels.multipleProvidersNote'),
          )
          p.cancel(t('commands.swap.errors.multipleProvidersDetail'))
          this.exit(1)
        }
        const picked = await p.select({
          message: t('commands.swap.prompts.whichToReplace'),
          options: candidates.map((c) => ({ value: c.name, label: c.name })),
        })
        if (p.isCancel(picked)) {
          p.cancel(t('commands.swap.prompts.cancelled'))
          this.exit(0)
        }
        oldPkg = candidates.find((c) => c.name === picked) ?? candidates[0]
        spinner.start(t('commands.swap.spinners.findingExisting'))
      } else {
        oldPkg = candidates[0]
      }
    }

    if (oldPkg.name === newName) {
      spinner.stop(chalk.yellow(t('commands.swap.errors.alreadyInstalled', { name: newName })))
      p.cancel(t('commands.swap.errors.alreadyInstalledDetail'))
      this.exit(1)
    }

    spinner.stop(
      t('commands.swap.spinners.foundExisting', {
        old: chalk.cyan(oldPkg.name),
        new: chalk.cyan(newName),
      }),
    )

    // 4. Resolve bond file paths (framework-aware: honours a shared-code subdir
    //    like SvelteKit's src/lib, mirroring `mlcl inject` — never hardcodes
    //    src/bonds). Shared with the executor below so the preview matches reality.
    const paths = await resolveBondPaths(projectPath, oldPkg.name, newName)
    const rel = (abs: string): string => relative(projectPath, abs)

    // 4b. A database swap re-renders the runner that replays the SQL already on
    // disk — `__setup__/*.sql` and `migrations/*.sql` — so the target database
    // must be able to run exactly those files. Refuse BEFORE anything is
    // modified: a swap onto a database that cannot honour `ON DELETE CASCADE`
    // in the app's schema produces an app whose boot migrations never finish.
    // Manifest keys are not the source set: a transitive peer's SQL may never
    // have been copied, and judging it refuses SQL nothing will replay.
    if (newPkg.molecule?.category === 'database') {
      try {
        await assertDdlCompatibility({
          projectPath,
          sqlDirs: [join(projectPath, '__setup__'), join(projectPath, 'migrations')],
          // The manifest still declares the database being REPLACED, so name
          // the target explicitly — the swap's verdict is the target's.
          database: newName,
        })
      } catch (error) {
        spinner.stop()
        p.cancel(error instanceof Error ? error.message : String(error))
        this.exit(1)
      }
    }

    // The new provider's credentials will be appended to .env after the swap
    // (same commented format as `mlcl create`/`mlcl inject`; existing keys are
    // never touched). Dry-run the append now so the preview shows exactly
    // which keys a real run will add.
    const rawName: unknown = packageJson.name
    const projectName =
      typeof rawName === 'string' && rawName.length > 0
        ? (rawName.split('/').pop() ?? rawName)
        : 'my-app'
    let envPreview: EnvAppendResult | null = null
    try {
      envPreview = await appendSecretsToEnvFile(
        projectPath,
        collectSecrets([newPkg]),
        stack,
        projectName,
        { dryRun: true },
      )
    } catch (error) {
      // Preview-only failure must not block the swap; the real append below
      // reports its own errors.
      this.warn(`Could not preview .env changes: ${error}`)
    }

    // 5. Preview & confirm
    const previewLines = [
      `${chalk.dim(t('commands.swap.labels.interface'))}  ${implementsInterface}`,
      `${chalk.red(t('commands.swap.labels.remove'))}   ${oldPkg.name}`,
      `${chalk.green(t('commands.swap.labels.add'))}      ${newName}`,
      '',
      chalk.dim(t('commands.swap.labels.files')),
      `  ${chalk.red('-')} ${rel(paths.oldBondFile)}`,
      `  ${chalk.green('+')} ${rel(paths.newBondFile)}`,
      `  ${chalk.yellow('~')} ${rel(paths.bondsIndexFile)}`,
    ]
    if (envPreview && envPreview.appended.length > 0) {
      previewLines.push('', chalk.dim(t('commands.swap.labels.envPreview')))
      for (const secret of envPreview.appended) {
        previewLines.push(`  ${chalk.green('+')} ${secret.name}`)
      }
    }
    p.note(previewLines.join('\n'), t('commands.swap.labels.swapPreview'))

    if (!flags['no-interactive']) {
      const confirmed = await p.confirm({ message: t('commands.swap.prompts.proceed') })
      if (p.isCancel(confirmed) || !confirmed) {
        p.cancel(t('commands.swap.prompts.cancelled'))
        this.exit(0)
      }
    }

    // 6. Execute the swap atomically.
    //
    // Pin the exact lockstep version from the registry (InferredPackage.version
    // is a vestigial '0.0.0' placeholder); the registry's moleculeVersions map is
    // the single source of truth for what @molecule deps pin to. Preserve the
    // file: protocol pattern for monorepo dev.
    const oldVersion = deps[oldPkg.name]
    const runtime = projectApiRuntimeConfig(projectPath)
    let newVersion = runtime?.versions?.[newName] ?? getMoleculeVersion(newName)
    if (oldVersion?.startsWith('file:')) {
      newVersion = `file:${newPkg.path}`
    }

    spinner.start(t('commands.swap.spinners.swapping'))

    // applyBondSwap pre-flights the bonds/index.ts rewrite BEFORE deleting the old
    // bond file and orders deletion last with full rollback — so a project that
    // doesn't match the expected index format aborts cleanly (project untouched)
    // instead of shipping a green "success" that no longer compiles.
    let result: BondSwapResult
    try {
      result = await applyBondSwap({
        projectPath,
        oldPkg,
        newPkg,
        newName,
        implementsInterface,
        newVersion,
      })
    } catch (error) {
      spinner.stop(chalk.red(t('commands.swap.spinners.swapFailed')))
      if (error instanceof BondSwapError) {
        p.cancel(error.message)
      } else {
        p.cancel(t('commands.swap.errors.swapFailedDetail', { error: String(error) }))
      }
      this.exit(1)
    }

    spinner.stop(t('commands.swap.spinners.swapped'))
    // The files this swap wrote: the only ones the formatter below may touch.
    const swapWritten = [
      result.newBondFile,
      result.bondsIndexFile,
      join(projectPath, 'package.json'),
    ]

    // The import was rewritten (else applyBondSwap would have aborted). If the
    // setup call wasn't found, the new provider compiles but is never wired —
    // tell the user to add the call manually rather than silently shipping it.
    if (!result.callRewritten) {
      this.warn(t('commands.swap.warnings.setupCallNotWired', { file: rel(result.bondsIndexFile) }))
    }
    // The preview said "remove": the bond file went, but the pin stays for the package that needs it.
    if (result.keptFor) {
      this.log(
        chalk.cyan(
          `  ${t('commands.swap.messages.keptFor', { old: oldPkg.name, keptFor: result.keptFor, new: newName })}`,
        ),
      )
    }

    // 6b. Append the new provider's secrets to .env — swapping to a
    // credentialed provider (e.g. mailgun → sendgrid) must leave the project
    // runnable: the same commented credential guidance `mlcl create`
    // scaffolds, never overwriting existing keys. The old provider's keys are
    // deliberately left untouched (they may be swapped back to).
    let envResult: EnvAppendResult | null = null
    try {
      envResult = await appendSecretsToEnvFile(
        projectPath,
        collectSecrets([newPkg]),
        stack,
        projectName,
        { generatedBy: 'mlcl swap' },
      )
    } catch (error) {
      this.warn(`Could not append secrets to .env: ${error}`)
    }

    if (envResult && envResult.appended.length > 0) {
      this.log('')
      this.log(
        chalk.cyan(
          `  ${t(envResult.created ? 'commands.swap.labels.envCreated' : 'commands.swap.labels.envUpdated')}`,
        ),
      )
      for (const secret of envResult.appended) {
        const note = secret.generated
          ? chalk.green(t('commands.swap.messages.envGenerated'))
          : chalk.yellow(t('commands.swap.messages.envNeedsSetup'))
        this.log(`    ${chalk.green('+')} ${secret.name} ${chalk.gray('—')} ${note}`)
      }
      if (envResult.skipped.length > 0) {
        this.log(
          chalk.gray(
            `    ${t('commands.swap.messages.envAlreadyPresent', { keys: envResult.skipped.join(', ') })}`,
          ),
        )
      }
    }

    // 6c. A database swap: the migration runner imports the database bond, so it
    // follows the swap; the migrations themselves are SQL in the old dialect and
    // are the user's to convert (the CLI cannot rewrite their schema for them).
    if (newPkg.molecule?.category === 'database') {
      try {
        const runner = await syncMigrateRunner(projectPath, newName)
        if (runner?.updated) swapWritten.push(runner.path)
        if (runner?.updated) {
          this.log(
            chalk.cyan(
              `  ${t('commands.swap.messages.migrateRunnerUpdated', { file: rel(runner.path) })}`,
            ),
          )
        }
      } catch (error) {
        this.warn(`Could not update the migration runner: ${error}`)
      }
      this.log(chalk.yellow(`  ${t('commands.swap.messages.convertMigrations')}`))
    }

    // 7. npm install
    // Before the install, while the old provider is still installed: its own libraries, which inject
    // declared in the app, go when nothing else uses them (../lib/swap-orphans.ts).
    try {
      const dropped = dropReplacedProviderDependencies(projectPath, oldPkg.name, newName)
      if (dropped.length > 0)
        this.log(
          chalk.cyan(
            `  ${t('commands.swap.messages.droppedDependencies', { names: dropped.join(', '), old: oldPkg.name })}`,
          ),
        )
    } catch (error) {
      this.warn(`Could not remove ${oldPkg.name}'s own libraries from package.json: ${error}`)
    }

    if (flags.install) {
      spinner.start(t('commands.swap.spinners.installing'))
      try {
        await npmInstall(npmInstallRoot(projectPath))
        spinner.stop(t('commands.swap.spinners.installed'))
      } catch (error) {
        spinner.stop(chalk.yellow(t('commands.swap.spinners.installFailed')))
        this.warn(`npm install failed: ${error}`)
      }
    }

    // 7b. Sync static assets (font files, HTML font block)
    spinner.start(t('commands.swap.spinners.syncing'))
    try {
      await syncProjectAssets(projectPath)
      spinner.stop(t('commands.swap.spinners.synced'))
    } catch (_error) {
      // syncProjectAssets is best-effort (copies optional font/HTML assets); safe to skip if not applicable
      spinner.stop(chalk.gray(t('commands.swap.spinners.syncSkipped')))
    }

    // 8. Format the files the swap wrote — never the project's own files.
    if (flags.format) {
      try {
        await formatGeneratedFiles(projectPath, swapWritten)
      } catch (_error) {
        // Formatting is best-effort; a missing prettier or config error should not abort the swap
      }
    }

    // The AGENTS.md capability map lists the project's packages: keep it current.
    try {
      await refreshAgentsCapabilityMap(npmInstallRoot(projectPath))
    } catch (error) {
      this.warn(`Could not update the capability map in AGENTS.md: ${error}`)
    }

    p.outro(chalk.green(t('commands.swap.messages.success', { old: oldPkg.name, new: newName })))
  }
}
