import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { checkHostPrerequisites } from '../lib/host-prerequisites.js'
import { ui } from '../lib/ui.js'

/**
 * Check host-level prerequisites for the current project (Node runtime, language toolchains,
 * native addon shared libraries, and browser E2E runtimes) and optionally repair them quietly
 * with `--fix` (redirecting noisy installer output to `node_modules/.cache/mlcl-doctor/`).
 */
export default class Doctor extends Command {
  static override description =
    'Check host prerequisites required by this project (runtimes, native libraries, browser binaries) and quietly repair missing ones with --fix'

  static override examples = [
    '<%= config.bin %> doctor',
    '<%= config.bin %> doctor --fix',
    '<%= config.bin %> doctor --only browser-runtime --fix --json',
  ]

  static override flags = {
    fix: Flags.boolean({
      description: 'Quietly install or repair missing host prerequisites (logs to cache)',
      default: false,
    }),
    only: Flags.string({
      description: 'Comma-separated prerequisite IDs to check (e.g. browser-runtime,node-runtime)',
    }),
    json: Flags.boolean({
      description: 'Machine-readable JSON report',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(Doctor)
    const only = flags.only
      ? flags.only
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined
    const report = await checkHostPrerequisites(process.cwd(), {
      fix: flags.fix,
      ...(only?.length ? { only } : {}),
    })

    if (flags.json) {
      this.log(JSON.stringify(report, null, 2))
      if (!report.ok) this.exit(1)
      return
    }

    this.log(`\n${ui.heading('Host prerequisites')} ${ui.dim(report.root)}`)
    if (report.results.length === 0) {
      this.log(`  ${ui.check('No extra host prerequisites required for this project.')}`)
      return
    }
    for (const item of report.results) {
      const icon =
        item.status === 'ok' || item.status === 'fixed'
          ? ui.check(item.label)
          : item.status === 'needs-admin'
            ? ui.warn(item.label)
            : ui.cross(item.label)
      this.log(`  ${icon}: ${item.summary}`)
      if (item.fixCommand && item.status !== 'ok' && item.status !== 'fixed') {
        this.log(`    ${ui.dim('Fix:')} ${ui.cmd(item.fixCommand)}`)
      }
    }
    if (!report.ok) {
      if (!flags.fix) {
        this.log(
          ui.dim(`\nRun \`${CLI_COMMAND} doctor --fix\` to repair automatically where permitted.`),
        )
      }
      this.exit(1)
    }
  }
}
