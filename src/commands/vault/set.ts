import { Args, Command, Flags } from '@oclif/core'

import {
  isValidEnvironmentName,
  type PlatformEnvScope,
  setVaultSecret,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class VaultSetCmd extends Command {
  static override description = 'Write a vault secret'

  static override examples = [
    '<%= config.bin %> vault set --project <id> <key> <value>',
    '<%= config.bin %> vault set --project <id> --scope staging <key> <value>',
  ]

  static override args = {
    key: Args.string({ description: 'secret key', required: true }),
    value: Args.string({ description: 'secret value', required: true }),
  }

  static override flags = {
    project: projectFlag,
    scope: Flags.string({
      description: 'Environment scope (all, dev, staging, prod, or custom lowercase name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags, args: arg } = await this.parse(VaultSetCmd)
    const scope = flags.scope?.trim().toLowerCase()
    if (scope !== undefined && !isValidEnvironmentName(scope)) {
      this.error(
        `Invalid environment scope "${flags.scope}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const [key, value] = [arg.key, arg.value]
    if (!key || !value) this.error('Provide <key> <value>')
    await setVaultSecret(
      flags.project,
      key,
      value,
      undefined,
      scope ? { environment: scope as PlatformEnvScope } : {},
    )
    this.log(ui.check('Set ') + key + (scope ? ` ${ui.dim(`(scope ${scope})`)}` : ''))
  }
}
