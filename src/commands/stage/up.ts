import { execFileSync, execSync } from 'node:child_process'
import { join } from 'node:path'

import * as p from '@clack/prompts'
import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { stagingProjectPath } from '../../lib/go-staging.js'
import { NPM_DIAGNOSTICS } from '../../lib/npm-diagnostics.js'
import { createSpinner } from '../../lib/spinner.js'
import { addEnvironment, allocatePort, branchToSlug, loadDriver } from '../../lib/staging.js'

export default class StageUp extends Command {
  static override description = 'Deploy a staging environment for the current branch'

  static override examples = [
    '<%= config.bin %> stage up',
    '<%= config.bin %> stage up --branch feature/login',
    '<%= config.bin %> stage up --skip-build',
    '<%= config.bin %> stage up --check',
  ]

  static override flags = {
    branch: Flags.string({
      char: 'b',
      description: 'Branch name (defaults to current git branch)',
    }),
    driver: Flags.string({
      char: 'd',
      description: 'Staging driver to use (defaults to first available)',
    }),
    'skip-build': Flags.boolean({
      description: 'Skip building before deploying',
      default: false,
    }),
    check: Flags.boolean({
      description: 'Validate Go Docker Compose configuration without deploying',
      default: false,
    }),
    'project-path': Flags.string({
      char: 'p',
      description: 'Path to the project root',
      default: '.',
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(StageUp)
    const projectPath = stagingProjectPath(
      flags['project-path'] === '.' ? process.cwd() : flags['project-path'],
    )

    p.intro(chalk.bgCyan(' stage up '))

    // 1. Detect branch
    const branch = flags.branch ?? this.detectBranch(projectPath)
    if (!branch) {
      p.cancel('Could not detect git branch. Use --branch to specify one.')
      this.exit(1)
    }

    // 2. Generate slug
    const slug = await branchToSlug(branch, projectPath)
    p.log.info(`Branch: ${chalk.cyan(branch)} → Slug: ${chalk.cyan(slug)}`)

    // 3. Load driver from registry
    let driver
    try {
      driver = await loadDriver(flags.driver, projectPath)
    } catch (error) {
      p.cancel((error as Error).message)
      this.exit(1)
    }
    if (flags.check && !driver.checkConfig) {
      p.cancel('Configuration checks are available for Go Docker Compose staging.')
      this.exit(1)
    }

    // 4. Check driver prerequisites
    const spinner = createSpinner()
    spinner.start(`Checking ${driver.config.label} prerequisites...`)

    const prereqs = await driver.provider.checkPrerequisites()

    if (!prereqs.met) {
      spinner.stop(`Prerequisites not met`)
      p.cancel(`Missing prerequisites: ${prereqs.missing.join(', ')}`)
      this.exit(1)
    }

    spinner.stop('Prerequisites OK')

    // 5. Allocate ports
    if (!driver.config.defaultPortRange) {
      p.cancel(`Driver "${driver.name}" does not define a defaultPortRange in the registry.`)
      this.exit(1)
    }

    const ports = driver.managesState
      ? undefined
      : await allocatePort(projectPath, driver.config.defaultPortRange)
    if (ports) {
      p.log.info(
        `Ports: API=${chalk.cyan(ports.api)} App=${chalk.cyan(ports.app)} DB=${chalk.cyan(ports.db)}`,
      )
    }

    // 6. Build if needed (skip when driver builds inside containers)
    if (!flags.check && !flags['skip-build'] && !driver.config.handlesBuilds) {
      spinner.start('Building project...')
      try {
        const apiPath = join(projectPath, 'api')
        const appPath = join(projectPath, 'app')
        execSync(`npm run build ${NPM_DIAGNOSTICS}`, {
          cwd: apiPath,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        execSync(`npm run build ${NPM_DIAGNOSTICS}`, {
          cwd: appPath,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        spinner.stop('Build complete')
      } catch (error) {
        spinner.stop('Build failed')
        this.warn(`Build failed: ${(error as Error).message ?? error}`)
        p.log.warn('Build failed — continuing with --skip-build behavior')
      }
    }

    // 7. Deploy
    const now = driver.managesState ? '' : new Date().toISOString()
    const env = {
      slug,
      branch,
      type: 'staging' as const,
      name: `staging-${slug}`,
      createdAt: now,
      driver: driver.name,
      driverMeta: ports ? { apiPort: ports.api, appPort: ports.app, dbPort: ports.db } : undefined,
    }

    const driverConf = {
      name: driver.name,
      projectPath,
      portRange: driver.config.defaultPortRange,
    }

    if (flags.check && driver.checkConfig) {
      spinner.start('Validating Go Docker Compose configuration...')
      const services = await driver.checkConfig(env, driverConf)
      spinner.stop('Docker Compose configuration is valid')
      p.outro(`Services ${services.join(', ')}`)
      return
    }

    spinner.start(`Deploying staging environment ${chalk.cyan(slug)}...`)
    const urls = await driver.provider.up(env, driverConf)
    spinner.stop('Deployed')

    // 8. Save state
    if (ports) {
      await addEnvironment(projectPath, {
        slug,
        branch,
        driver: driver.name,
        createdAt: now,
        updatedAt: now,
        urls: { api: urls.api, app: urls.app },
        ports,
        status: 'running',
        driverMeta: env.driverMeta,
      })
    }

    // 9. Report
    p.log.success(chalk.green('Staging environment is live!'))
    if (urls.api) p.log.info(`  API: ${chalk.cyan(urls.api)}`)
    if (urls.app) p.log.info(`  App: ${chalk.cyan(urls.app)}`)

    p.outro(`Use ${chalk.cyan(`${CLI_COMMAND} stage status`)} to check health`)
  }

  private detectBranch(projectPath: string): string | null {
    try {
      return execFileSync('git', ['-C', projectPath, 'rev-parse', '--abbrev-ref', 'HEAD'], {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim()
    } catch (_error) {
      // best-effort: git not available or not in a repo; caller handles null
      return null
    }
  }
}
