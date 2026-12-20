import { Args, Command, Flags } from '@oclif/core'

import { addDomain, isValidDeployEnvironment } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DomainAddCmd extends Command {
  static override description = 'Attach a custom domain'

  static override examples = [
    '<%= config.bin %> domain add --project <id> app.example.com',
    '<%= config.bin %> domain add --project <id> --env staging staging.example.com',
  ]

  static override args = {
    domain: Args.string({ description: 'domain name', required: true }),
  }

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target deploy environment (prod, staging, or custom name)',
      default: 'prod',
    }),
  }

  public async run(): Promise<void> {
    const { flags, args: arg } = await this.parse(DomainAddCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidDeployEnvironment(env)) {
      this.error(
        `Invalid deploy environment "${flags.env}". Use "prod", "staging", or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const domain = arg.domain
    if (!domain) this.error('Provide a domain')
    const d = await addDomain(flags.project, domain, undefined, { environment: env })
    const resolvedEnv = d.environment ?? env
    this.log(`${ui.check('Added ')}${d.domain ?? domain} ${ui.dim(`(${resolvedEnv})`)}`)
  }
}
