import { Command, Flags } from '@oclif/core'

import { createBackup, isValidRuntimeEnvironment } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DbBackupCmd extends Command {
  static override description = 'Create a cloud database backup'

  static override examples = [
    '<%= config.bin %> db backup --project <id>',
    '<%= config.bin %> db backup --project <id> --env prod',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target database environment (dev, staging, prod, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(DbBackupCmd)
    const env = flags.env?.trim().toLowerCase()
    if (env !== undefined && !isValidRuntimeEnvironment(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const b = await createBackup(flags.project, undefined, env ? { env } : {})
    this.log(ui.check('Backup created ') + b.id)
  }
}
