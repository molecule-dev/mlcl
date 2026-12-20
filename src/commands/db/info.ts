import { Command, Flags } from '@oclif/core'

import { getDatabaseInfo, isValidRuntimeEnvironment } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DbInfoCmd extends Command {
  static override description = 'Cloud database connection info (password masked)'

  static override examples = [
    '<%= config.bin %> db info --project <id>',
    '<%= config.bin %> db info --project <id> --env staging',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target database environment (dev, staging, prod, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(DbInfoCmd)
    const env = flags.env?.trim().toLowerCase()
    if (env !== undefined && !isValidRuntimeEnvironment(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const info = await getDatabaseInfo(flags.project, undefined, env ? { env } : {})
    if (info.env) this.log(`  ${ui.id('env')}      ${info.env}`)
    this.log(`  ${ui.id('host')}     ${info.host ?? ''}`)
    this.log(`  ${ui.id('port')}     ${info.port ?? ''}`)
    this.log(`  ${ui.id('database')} ${info.database ?? ''}`)
    this.log(`  ${ui.id('user')}     ${info.username ?? info.user ?? ''}`)
    this.log(`  ${ui.id('password')} ${info.passwordMasked ?? '(managed)'}`)
  }
}
