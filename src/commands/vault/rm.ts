import { Args, Command, Flags } from '@oclif/core'

import {
  deleteVaultSecret,
  isValidEnvironmentName,
  type PlatformEnvScope,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class VaultRmCmd extends Command {
  static override description = 'Delete a vault secret'

  static override examples = [
    '<%= config.bin %> vault rm --project <id> <key>',
    '<%= config.bin %> vault rm --project <id> --scope staging <key>',
  ]

  static override args = {
    key: Args.string({ description: 'secret key', required: true }),
  }

  static override flags = {
    project: projectFlag,
    scope: Flags.string({
      description: 'Environment scope to remove from (all, dev, staging, prod, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags, args: arg } = await this.parse(VaultRmCmd)
    const scope = flags.scope?.trim().toLowerCase()
    if (scope !== undefined && !isValidEnvironmentName(scope)) {
      this.error(
        `Invalid environment scope "${flags.scope}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    await deleteVaultSecret(
      flags.project,
      arg.key,
      undefined,
      scope ? { environment: scope as PlatformEnvScope } : {},
    )
    this.log(ui.check('Deleted ') + arg.key + (scope ? ` ${ui.dim(`(scope ${scope})`)}` : ''))
  }
}
