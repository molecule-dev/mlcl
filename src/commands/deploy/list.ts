import { Command, Flags } from '@oclif/core'

import { isValidDeployEnvironment, listDeployments } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class DeployListCmd extends Command {
  static override description = 'List deployments'

  static override examples = [
    '<%= config.bin %> deploy list --project <id>',
    '<%= config.bin %> deploy list --project <id> --env staging',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Filter deployments by environment (prod, staging, or custom name)',
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(DeployListCmd)
    const env = flags.env?.trim().toLowerCase()
    if (env !== undefined && !isValidDeployEnvironment(env)) {
      this.error(
        `Invalid deploy environment "${flags.env}". Use "prod", "staging", or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    await requireAuth()
    const deps = await listDeployments(flags.project, undefined, env ? { environment: env } : {})
    this.log(ui.heading(`${deps.length} deployments`))
    for (const d of deps) {
      this.log(
        `  ${d.id}  ${ui.dim(d.environment ?? 'prod')}  ${d.status ?? ''}  ${d.url ?? d.liveUrl ?? ''}`,
      )
    }
  }
}
