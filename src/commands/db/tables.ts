import { Command, Flags } from '@oclif/core'

import { getDatabaseTables, isValidRuntimeEnvironment } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DbTablesCmd extends Command {
  static override description = 'Cloud database schema tables'

  static override examples = [
    '<%= config.bin %> db tables --project <id>',
    '<%= config.bin %> db tables --project <id> --env staging',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target database environment (dev, staging, prod, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(DbTablesCmd)
    const env = flags.env?.trim().toLowerCase()
    if (env !== undefined && !isValidRuntimeEnvironment(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const tables = await getDatabaseTables(flags.project, undefined, env ? { env } : {})
    this.log(ui.heading(`${tables.length} tables`))
    for (const t of tables) this.log(`  ${ui.id(t.name)}  ${t.columns?.length ?? 0} columns`)
  }
}
