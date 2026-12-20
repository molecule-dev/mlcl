import { Command, Flags } from '@oclif/core'

import { encodeEnvSingleLine } from '../../lib/env-import.js'
import { loadEnvFile, saveEnvFile, setEnvValue } from '../../lib/env-store.js'
import { getProjectEnv, isValidEnvironmentName, type PlatformEnvScope } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'
import { envPath } from './list.js'

export default class EnvPull extends Command {
  static override description =
    'Pull the project\u2019s environment variables from molecule.dev into the local .env (uses /env/raw for owners/admins; falls back to skipping masked values for non-admin editors)'

  static override examples = [
    '<%= config.bin %> env pull --project <id>',
    '<%= config.bin %> env pull --project <id> --scope prod',
  ]

  static override flags = {
    project: Flags.string({ char: 'p', description: 'molecule.dev project id', required: true }),
    scope: Flags.string({
      description:
        'Platform environment scope to pull (all, dev, staging, prod, or custom lowercase name)',
      default: 'all',
    }),
    app: Flags.boolean({
      description: 'Write into app/.env instead of api/.env (full-stack projects)',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(EnvPull)
    const rawScope = flags.scope.trim().toLowerCase()
    if (!isValidEnvironmentName(rawScope)) {
      this.error(
        `Invalid environment scope "${flags.scope}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const scope = rawScope as PlatformEnvScope
    const remote = await getProjectEnv(flags.project, undefined, { environment: scope, raw: true })
    const file = loadEnvFile(envPath(flags.app))
    let applied = 0
    const skipped: string[] = []
    for (const entry of remote) {
      if (entry.masked || entry.value === undefined) {
        skipped.push(entry.key)
        continue
      }
      setEnvValue(file, entry.key, encodeEnvSingleLine(entry.value))
      applied++
    }
    if (applied > 0) saveEnvFile(file)
    this.log(
      `${ui.check('Pulled')} ${applied} variable(s) ${ui.dim(`(scope ${scope}) → ${file.path}`)}`,
    )
    if (skipped.length > 0) {
      this.log(
        ui.warn(
          `  ${skipped.length} secret value(s) are masked for your role and were skipped: ${skipped.join(', ')}`,
        ),
      )
    }
  }
}
