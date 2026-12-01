import { Command } from '@oclif/core'

import { sandboxAction } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

export default class SandboxStartCmd extends Command {
  static override description = 'Boot a project sandbox'

  static override examples = ['<%= config.bin %> sandbox start --project <id>']

  static override flags = { project: projectFlag }

  public async run(): Promise<void> {
    const { flags } = await this.parse(SandboxStartCmd)
    await requireAuth()
    const status = await sandboxAction(flags.project, 'start')
    this.log(ui.check('Started.') + ' ' + ui.dim(String(status.status ?? '')))
    if (status.previewUrl) this.log(ui.cmd(String(status.previewUrl)))
  }
}
