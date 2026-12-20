import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import {
  createDeployment,
  DEPLOY_STATUS_LOGIN_EXIT,
  getDeployment,
  isValidDeployEnvironment,
} from '../../lib/platform.js'
import { LoginRequiredError } from '../../lib/platform-login.js'
import { setTelemetryContext } from '../../lib/telemetry.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'

export default class Deploy extends Command {
  static override description =
    'Deploy a molecule.dev project to production (builds in the sandbox, launches the runtime container — same pipeline as the IDE\u2019s Deploy button)'

  static override examples = [
    '<%= config.bin %> deploy --project <id>',
    '<%= config.bin %> deploy --project <id> --env staging --follow',
    '<%= config.bin %> deploy --project <id> --follow',
  ]

  static override flags = {
    project: Flags.string({ char: 'p', description: 'molecule.dev project id', required: true }),
    env: Flags.string({
      description: 'Target deploy environment (defaults to prod; accepts staging or a custom name)',
    }),
    hosting: Flags.option({
      options: ['auto', 'static', 'machine'] as const,
      description: 'Choose the hosting target for this deployment',
    })(),
    follow: Flags.boolean({
      description: 'Poll until the deploy finishes and print the live URL',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(Deploy)
    const explicitEnv = flags.env?.trim().toLowerCase()
    if (explicitEnv !== undefined && !isValidDeployEnvironment(explicitEnv)) {
      this.error(
        `Invalid deploy environment "${flags.env}". Use "prod", "staging", or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    const env = explicitEnv ?? 'prod'
    await requireAuth()

    this.log(ui.dim(`Triggering deploy (${env})…`))
    const deployment = await createDeployment(flags.project, undefined, {
      hosting: flags.hosting,
      ...(explicitEnv ? { environment: explicitEnv } : {}),
    })
    this.log(
      `${ui.check('Deployment started')} ${ui.id(deployment.id)} ${ui.dim(`(${deployment.status})`)}`,
    )

    if (!flags.follow) {
      this.log(
        ui.dim(
          `\nPoll with: ${CLI_COMMAND} deploy status --project <id> --deployment <id> (or --follow next time)`,
        ),
      )
      return
    }

    for (let i = 0; i < 120; i++) {
      await new Promise((r) => setTimeout(r, 5_000))
      const state = await getDeployment(flags.project, deployment.id).catch((error: unknown) => {
        if (error instanceof LoginRequiredError) {
          this.error(
            `Deployment ${deployment.id} has started. After login, run \`${CLI_COMMAND} deploy status --project ${flags.project} --deployment ${deployment.id}\`. ${error.message}`,
            { exit: DEPLOY_STATUS_LOGIN_EXIT },
          )
        }
        throw error
      })
      // The platform's own states are pending | building | deploying | ready | failed | cancelled;
      // the older names stay accepted for a platform build that still sends them.
      if (
        state.status === 'ready' ||
        state.status === 'live' ||
        state.status === 'running' ||
        state.status === 'succeeded'
      ) {
        setTelemetryContext({ deployOutcome: 'succeeded' })
        const liveUrl = state.url ?? state.liveUrl
        this.log(
          `${ui.check('Live')} ${liveUrl ? ui.cmd(liveUrl) : ui.dim('(URL in the IDE dashboard)')}`,
        )
        return
      }
      setTelemetryContext({ deployOutcome: state.status })
      if (state.status === 'failed' || state.status === 'cancelled' || state.status === 'error') {
        this.log(ui.cross(`Deployment ${state.status}.`))
        if (state.buildLog) this.log(ui.dim(state.buildLog.split('\n').slice(-40).join('\n')))
        process.exitCode = 1
        return
      }
      this.log(ui.dim(`  ${state.status}…`))
    }
    this.log(ui.warn('Timed out waiting — check the IDE deployments panel.'))
  }
}
