import * as p from '@clack/prompts'
import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { scaffoldMobileProject } from '../../lib/mobile.js'

export default class MobileInit extends Command {
  static override description =
    'Scaffold Capacitor iOS/Android config, Fastlane lanes, and GitHub Actions mobile release workflow'

  static override examples = [
    '<%= config.bin %> mobile init --app-id com.acme.app --app-name "Acme App" --api-url https://api.acme.example',
    '<%= config.bin %> mobile init --app-id com.acme.app --app-name "Acme App" --no-fastlane',
  ]

  static override flags = {
    'app-id': Flags.string({
      description: 'Reverse-DNS iOS Bundle ID / Android Application ID (e.g. com.company.app)',
      required: true,
    }),
    'app-name': Flags.string({
      description: 'Display name shown on the device home screen',
      required: true,
    }),
    'api-url': Flags.string({
      description: 'Production HTTPS API URL (e.g. https://api.example.com)',
    }),
    path: Flags.string({
      char: 'p',
      description: 'Path to the Molecule project root',
      default: '.',
    }),
    fastlane: Flags.boolean({
      description: 'Generate fastlane/Appfile and fastlane/Fastfile',
      default: true,
      allowNo: true,
    }),
    'github-actions': Flags.boolean({
      description: 'Generate .github/workflows/mobile-release.yml',
      default: true,
      allowNo: true,
    }),
    force: Flags.boolean({
      description: 'Overwrite existing generated files',
      default: false,
    }),
    json: Flags.boolean({
      description: 'Output result as JSON',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(MobileInit)
    const projectRoot = flags.path === '.' ? process.cwd() : flags.path

    const result = scaffoldMobileProject({
      projectRoot,
      appId: flags['app-id'],
      appName: flags['app-name'],
      apiUrl: flags['api-url'],
      fastlane: flags.fastlane,
      githubActions: flags['github-actions'],
      force: flags.force,
    })

    if (flags.json) {
      this.log(JSON.stringify(result, null, 2))
      return
    }

    p.intro(chalk.bgCyan(` ${CLI_COMMAND} mobile init `))
    for (const file of result.createdFiles) {
      this.log(`  ${chalk.green('+')} created ${file}`)
    }
    for (const file of result.updatedFiles) {
      this.log(`  ${chalk.cyan('~')} updated ${file}`)
    }
    for (const file of result.skippedFiles) {
      this.log(`  ${chalk.gray('-')} kept existing ${file} (pass --force to overwrite)`)
    }

    this.log('')
    this.log(chalk.bold('Next steps:'))
    for (const step of result.nextSteps) {
      this.log(`  ${chalk.cyan('•')} ${step}`)
    }
    p.outro(chalk.green('Mobile scaffolding ready.'))
  }
}
