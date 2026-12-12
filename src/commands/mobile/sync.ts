import * as p from '@clack/prompts'
import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import chalk from 'chalk'

import { syncMobileProject } from '../../lib/mobile.js'

export default class MobileSync extends Command {
  static override description =
    'Build the frontend with an absolute HTTPS VITE_API_URL, generate native icons if present, and run cap sync'

  static override examples = [
    '<%= config.bin %> mobile sync --api-url https://api.acme.example',
    '<%= config.bin %> mobile sync --api-url https://api.acme.example --platform ios',
  ]

  static override flags = {
    'api-url': Flags.string({
      description: 'Absolute HTTPS API origin injected as VITE_API_URL during the build',
    }),
    platform: Flags.string({
      description: 'Sync a single platform instead of all added platforms',
      options: ['ios', 'android'],
    }),
    path: Flags.string({
      char: 'p',
      description: 'Path to the Molecule project root',
      default: '.',
    }),
    'allow-http': Flags.boolean({
      description: 'Allow http:// API URLs for local LAN device testing (never for store builds)',
      default: false,
    }),
    'skip-build': Flags.boolean({
      description: 'Skip `npm run build` and only run asset generation + `cap sync`',
      default: false,
    }),
    assets: Flags.boolean({
      description: 'Run @capacitor/assets generate when assets/icon.png is present',
      default: true,
      allowNo: true,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(MobileSync)
    const projectRoot = flags.path === '.' ? process.cwd() : flags.path

    p.intro(chalk.bgCyan(` ${CLI_COMMAND} mobile sync `))
    const result = syncMobileProject({
      projectRoot,
      apiUrl: flags['api-url'],
      platform: flags.platform as 'ios' | 'android' | undefined,
      allowHttp: flags['allow-http'],
      skipBuild: flags['skip-build'],
      generateAssets: flags.assets,
    })

    for (const step of result.steps) {
      this.log(`  ${chalk.green('✓')} ${step}`)
    }
    p.outro(chalk.green('Mobile sync complete.'))
  }
}
