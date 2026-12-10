import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { type CapabilityGapKind, trackCapabilityGap } from '../../lib/telemetry.js'
import { ui } from '../../lib/ui.js'

export default class GapReport extends Command {
  static override description = `Anonymously report a missing @molecule/* package, UI component, provider, or feature so Molecule can build it (honors \`${CLI_COMMAND} telemetry off\`, MOLECULE_TELEMETRY=0, and DO_NOT_TRACK=1)`

  static override examples = [
    '<%= config.bin %> gap report sandboxed-html-email-viewer --kind missing_component --stack app --framework react --reason "Render untrusted HTML emails safely without tracking pixels"',
    '<%= config.bin %> gap report mailgun-domain-management --kind missing_feature --stack api --package @molecule/api-emails-mailgun',
  ]

  static override args = {
    capability: Args.string({
      description:
        'Short generic slug or title for the missing capability (no PII or project names)',
      required: true,
    }),
  }

  static override flags = {
    kind: Flags.string({
      description: 'Type of gap',
      options: ['missing_package', 'missing_component', 'missing_provider', 'missing_feature'],
      default: 'missing_package',
    }),
    stack: Flags.string({
      description: 'Target stack',
      options: ['api', 'app', 'shared', 'fullstack'],
    }),
    category: Flags.string({
      description: 'Bond or UI category (e.g. ui, emails, payments, editor)',
    }),
    framework: Flags.string({
      description: 'UI framework (e.g. react, vue, svelte, solid, angular, react-native)',
    }),
    package: Flags.string({
      description: 'Existing @molecule/* package that was close but missing the feature/provider',
    }),
    reason: Flags.string({
      description: 'Short generic sentence explaining what was missing (no user data or secrets)',
    }),
    harness: Flags.string({
      description: 'Calling coding agent harness (e.g. claude-code, codex, cursor)',
    }),
    json: Flags.boolean({ description: 'Machine-readable JSON output', default: false }),
  }

  public async run(): Promise<unknown> {
    const { args, flags } = await this.parse(GapReport)
    const capability = args.capability.trim()
    if (!capability) this.error('Provide a short generic capability name')

    const packageName =
      flags.package && flags.package.trim().startsWith('@molecule/')
        ? flags.package.trim()
        : undefined

    const recorded = trackCapabilityGap({
      surface: 'explicit_report',
      kind: flags.kind as CapabilityGapKind,
      capability,
      stack: flags.stack,
      category: flags.category,
      framework: flags.framework,
      packageName,
      reason: flags.reason,
      harness: flags.harness,
    })

    const result = recorded
      ? { recorded: true, capability, kind: flags.kind }
      : {
          recorded: false,
          reason: 'telemetry_disabled',
          capability,
          kind: flags.kind,
        }

    if (flags.json) {
      this.log(JSON.stringify(result, null, 2))
      return result
    }

    if (recorded) {
      this.log(
        `${ui.check('Reported capability gap')} ${ui.id(capability)} ${ui.dim(`(${flags.kind}; opt out anytime with \`${CLI_COMMAND} telemetry off\`)`)}`,
      )
    } else {
      this.log(ui.dim(`Capability gap not sent (telemetry disabled).`))
    }
    return result
  }
}
