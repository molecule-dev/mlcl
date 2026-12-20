import { Command, Flags } from '@oclif/core'

import { detectLocalEnvVars } from '../../lib/env-detect.js'
import { filterPushableEnvEntries } from '../../lib/env-import.js'
import { loadEnvFile } from '../../lib/env-store.js'
import { isValidEnvironmentName, type PlatformEnvScope, putProjectEnv } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'
import { envPath } from './list.js'

export default class EnvPush extends Command {
  static override description =
    'Push local .env values up to the molecule.dev project (skips empty, sandbox-blocked, platform-generated, and local runtime keys by default)'

  static override examples = [
    '<%= config.bin %> env push --project <id>',
    '<%= config.bin %> env push --project <id> --scope prod --file ./prod.env',
    '<%= config.bin %> env push --project <id> --keys STRIPE_SECRET_KEY,MAILGUN_API_KEY',
    '<%= config.bin %> env push --project <id> --dry-run',
  ]

  static override flags = {
    project: Flags.string({ char: 'p', description: 'molecule.dev project id', required: true }),
    keys: Flags.string({
      description: 'Comma-separated allowlist of keys to push (default: all pushable set keys)',
    }),
    scope: Flags.string({
      description:
        'Platform environment scope for the values (all = shared, dev, staging, prod, or custom lowercase name)',
      default: 'all',
    }),
    app: Flags.boolean({
      description: 'Push app/.env instead of api/.env (full-stack projects)',
      default: false,
    }),
    file: Flags.string({
      description: 'Read from a specific .env file instead of the workspace default',
    }),
    'include-local': Flags.boolean({
      description: 'Also push local runtime / provisioned keys (DATABASE_URL, PORT, NODE_ENV)',
      default: false,
    }),
    'dry-run': Flags.boolean({
      description: 'Preview which keys would be pushed or skipped without calling molecule.dev',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(EnvPush)
    const targetPath = flags.file ?? envPath(flags.app)
    const file = loadEnvFile(targetPath)
    const allowKeys = flags.keys
      ? new Set(
          flags.keys
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
        )
      : null

    const provisionedKeys = new Set(
      detectLocalEnvVars(process.cwd())
        .vars.filter((v) => v.group === 'platform')
        .map((v) => v.key),
    )

    const { values, skipped } = filterPushableEnvEntries(file.entries, {
      allowKeys,
      provisionedKeys,
      includeLocal: flags['include-local'],
    })

    const pushedKeys = Object.keys(values)
    const rawScope = flags.scope.trim().toLowerCase()
    if (!isValidEnvironmentName(rawScope)) {
      this.error(
        `Invalid environment scope "${flags.scope}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    const scope = rawScope as PlatformEnvScope

    if (pushedKeys.length === 0) {
      if (skipped.length > 0) {
        this.log(
          ui.warn(
            `Skipped ${skipped.length} key(s): ${skipped.map((s) => `${s.key} (${s.reason})`).join(', ')}`,
          ),
        )
      }
      this.error(`No pushable values found in ${targetPath}`)
    }

    if (flags['dry-run']) {
      this.log(
        `\n${ui.heading(`Would push ${pushedKeys.length} variable(s)`)} ${ui.dim(`from ${targetPath} → project ${flags.project} (scope ${scope})`)}`,
      )
      for (const key of pushedKeys) this.log(`  ${ui.check(key)}`)
      if (skipped.length > 0) {
        this.log(`\n${ui.heading(`Skipped (${skipped.length})`)}`)
        for (const s of skipped) this.log(`  ${ui.dim(s.key)} ${ui.dim(`— ${s.detail}`)}`)
      }
      this.log('')
      return
    }

    await requireAuth()
    await putProjectEnv(flags.project, values, undefined, { environment: scope })
    this.log(
      `${ui.check('Pushed')} ${pushedKeys.length} variable(s) ${ui.dim(`→ project ${flags.project} (scope ${scope})`)}`,
    )
    const nonEmptySkipped = skipped.filter((s) => s.reason !== 'empty')
    if (nonEmptySkipped.length > 0) {
      this.log(
        ui.dim(
          `  Skipped ${nonEmptySkipped.length} managed/local key(s): ${nonEmptySkipped.map((s) => `${s.key} (${s.reason})`).join(', ')}`,
        ),
      )
    }
  }
}
