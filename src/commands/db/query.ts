import { Args, Command, Flags } from '@oclif/core'

import { isValidRuntimeEnvironment, queryDatabase } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DbQueryCmd extends Command {
  static override description = 'Run SQL against the cloud database (read queries recommended)'

  static override examples = [
    '<%= config.bin %> db query --project <id> "SELECT * FROM users LIMIT 5"',
    '<%= config.bin %> db query --project <id> --env prod "SELECT count(*) FROM users"',
  ]

  static override args = {
    sql: Args.string({ description: 'SQL statement', required: true }),
  }

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target database environment (dev, staging, prod, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags, args: arg } = await this.parse(DbQueryCmd)
    const env = flags.env?.trim().toLowerCase()
    if (env !== undefined && !isValidRuntimeEnvironment(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const sql = arg.sql
    if (!sql) this.error('Provide SQL after the command')
    const result = await queryDatabase(flags.project, sql, undefined, env ? { env } : {})
    if (result.error) this.log(ui.warn(result.error))
    else this.log(JSON.stringify(result.rows ?? [], null, 2))
  }
}
