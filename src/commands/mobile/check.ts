import * as p from '@clack/prompts'
import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { checkMobileReleaseReadiness } from '../../lib/mobile.js'

export default class MobileCheck extends Command {
  static override description =
    'Run Apple App Review, Google Play policy, and Capacitor runtime preflight checks'

  static override examples = [
    '<%= config.bin %> mobile check',
    '<%= config.bin %> mobile check --api-url https://api.acme.example',
    '<%= config.bin %> mobile check --json',
  ]

  static override flags = {
    path: Flags.string({
      char: 'p',
      description: 'Path to the Molecule project root',
      default: '.',
    }),
    'api-url': Flags.string({
      description: 'Production VITE_API_URL to validate (overrides .env files)',
    }),
    json: Flags.boolean({
      description: 'Output structured JSON report',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(MobileCheck)
    const projectRoot = flags.path === '.' ? process.cwd() : flags.path

    const report = checkMobileReleaseReadiness(projectRoot, {
      apiUrl: flags['api-url'],
    })

    if (flags.json) {
      this.log(JSON.stringify(report, null, 2))
      if (!report.passed) this.exit(1)
      return
    }

    p.intro(chalk.bgCyan(` ${CLI_COMMAND} mobile check `))

    if (report.issues.length === 0) {
      p.outro(chalk.green('✓ All Apple App Store, Google Play, and Capacitor checks passed.'))
      return
    }

    for (const issue of report.issues) {
      const badge =
        issue.level === 'error'
          ? chalk.red('✗ ERROR')
          : issue.level === 'warning'
            ? chalk.yellow('! WARN ')
            : chalk.blue('i INFO ')
      this.log(`  ${badge} [${issue.code}] ${chalk.bold(issue.title)}`)
      this.log(`    ${issue.message}`)
      this.log(`    ${chalk.gray(`Fix: ${issue.fix}`)}`)
    }

    this.log('')
    if (!report.passed) {
      p.outro(
        chalk.red(
          `✗ Mobile preflight failed: ${report.errors.length} error(s), ${report.warnings.length} warning(s).`,
        ),
      )
      this.exit(1)
    } else {
      p.outro(
        chalk.yellow(
          `✓ Passed with ${report.warnings.length} warning(s) and ${report.infos.length} suggestion(s).`,
        ),
      )
    }
  }
}
