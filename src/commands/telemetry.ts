import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { isTelemetryOptedOutFile, setTelemetryOptOut, telemetryEnabled } from '../lib/telemetry.js'
import { ui } from '../lib/ui.js'

export default class Telemetry extends Command {
  static override description =
    'Manage anonymous usage & capability-gap telemetry for mlcl and molecule-mcp (on by default; opt out anytime)'

  static override examples = [
    '<%= config.bin %> telemetry status',
    '<%= config.bin %> telemetry off',
    '<%= config.bin %> telemetry on',
  ]

  static override args = {
    action: Args.string({
      description: 'Action: status, on, or off',
      options: ['status', 'on', 'off'],
      default: 'status',
    }),
  }

  static override flags = {
    json: Flags.boolean({ description: 'Machine-readable status', default: false }),
  }

  public async run(): Promise<unknown> {
    const { args, flags } = await this.parse(Telemetry)

    if (args.action === 'off') {
      setTelemetryOptOut(true)
    } else if (args.action === 'on') {
      setTelemetryOptOut(false)
    }

    const enabled = telemetryEnabled()
    const optedOutFile = isTelemetryOptedOutFile()
    const envOverride =
      process.env.DO_NOT_TRACK === '1'
        ? 'DO_NOT_TRACK=1'
        : process.env.MOLECULE_TELEMETRY === '0'
          ? 'MOLECULE_TELEMETRY=0'
          : process.env.MOLECULE_TELEMETRY === '1'
            ? 'MOLECULE_TELEMETRY=1'
            : process.env.MOLECULE_ENV === 'local'
              ? 'MOLECULE_ENV=local'
              : null

    const result = { enabled, optedOutFile, envOverride }
    if (flags.json) {
      this.log(JSON.stringify(result, null, 2))
      return result
    }

    if (args.action === 'off') {
      this.log(`${ui.check('Telemetry disabled')} ${ui.dim('for mlcl and molecule-mcp')}`)
    } else if (args.action === 'on') {
      this.log(`${ui.check('Telemetry enabled')} ${ui.dim('for mlcl and molecule-mcp')}`)
    } else {
      this.log(
        enabled
          ? `${ui.check('Telemetry is ON')} ${ui.dim(`(anonymous usage & capability-gap reports; run \`${CLI_COMMAND} telemetry off\` to disable)`)}`
          : `${ui.warn('Telemetry is OFF')}${envOverride ? ui.dim(` (${envOverride})`) : ui.dim(' (~/.mlcl/telemetry-opt-out)')}`,
      )
    }
    return result
  }
}
