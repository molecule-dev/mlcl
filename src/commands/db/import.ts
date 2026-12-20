import { existsSync, readFileSync } from 'node:fs'

import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { importDatabaseDump, isValidRuntimeEnvironment } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

/** PostgreSQL custom-format archive magic header (`pg_dump -Fc`). */
const PGDMP_MAGIC = 'PGDMP'

export default class DbImportCmd extends Command {
  static override description =
    'Import a PostgreSQL custom-format dump (`pg_dump -Fc`) into a cloud database (DESTRUCTIVE)'

  static override examples = [
    '<%= config.bin %> db import --project <id> backup.dump',
    '<%= config.bin %> db import --project <id> --env staging --yes backup.dump',
  ]

  static override args = {
    file: Args.string({
      description: 'Path to local PostgreSQL custom-format dump (.dump from `pg_dump -Fc`)',
      required: true,
    }),
  }

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target database environment (dev, staging, prod, or custom name)',
      default: 'prod',
    }),
    yes: Flags.boolean({
      char: 'y',
      description: 'Skip the destructive confirmation prompt',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags, args } = await this.parse(DbImportCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidRuntimeEnvironment(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }

    if (!existsSync(args.file)) {
      this.error(`Dump file not found: ${args.file}`)
    }
    const raw = readFileSync(args.file)
    if (
      raw.length < PGDMP_MAGIC.length ||
      raw.subarray(0, PGDMP_MAGIC.length).toString('ascii') !== PGDMP_MAGIC
    ) {
      this.error(
        `Invalid dump format in "${args.file}": missing PGDMP header. Export with \`pg_dump -Fc\` (custom format). For plain SQL or custom scripts, use \`${CLI_COMMAND} run\`.`,
      )
    }

    await requireAuth()

    if (!flags.yes) {
      const kb = (raw.length / 1024).toFixed(1)
      this.log(
        ui.warn(
          `This overwrites objects in the "${env}" database with ${args.file} (${kb} KB). Continue? [y/N] `,
        ),
      )
      const answer = await new Promise<string>((resolve) => {
        process.stdin.once('data', (d) => resolve(d.toString().trim().toLowerCase()))
      })
      if (answer !== 'y' && answer !== 'yes') {
        this.log('Aborted.')
        return
      }
    }

    this.log(ui.dim(`Uploading and restoring ${args.file} into ${env}…`))
    const result = await importDatabaseDump(flags.project, {
      env,
      confirm: true,
      dumpBase64: raw.toString('base64'),
    })
    const sizeKb = ((result.sizeBytes ?? raw.length) / 1024).toFixed(1)
    this.log(ui.check(`Imported ${sizeKb} KB into "${result.env ?? env}" database.`))
  }
}
