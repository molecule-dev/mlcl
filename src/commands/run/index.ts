import { Command, Flags } from '@oclif/core'

import {
  cancelProductionJob,
  getProductionJob,
  isValidDeployEnvironment,
  type ProductionJob,
  startProductionJob,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'
import { commandLine } from '../sandbox/exec.js'

/** Compute the unseen suffix when `next` may have been head-truncated at the server's tail cap. */
function incrementalDelta(prev: string, next: string): string {
  if (!next || next === prev) return ''
  if (!prev) return next
  if (next.startsWith(prev)) return next.slice(prev.length)
  // Server persisted tail rolled over; find the longest suffix of `prev` that prefixes `next`.
  const maxOverlap = Math.min(prev.length, next.length)
  for (let len = maxOverlap; len > 0; len--) {
    if (prev.endsWith(next.slice(0, len))) {
      return next.slice(len)
    }
  }
  return next
}

export default class RunCmd extends Command {
  static override description =
    'Run a one-off command inside a deployed environment (with Vault secrets and DATABASE_URL)'

  static override strict = false

  static override examples = [
    '<%= config.bin %> run --project <id> -- npx tsx scripts/migrate.ts',
    '<%= config.bin %> run --project <id> --env staging --cwd api -- npm run seed',
    '<%= config.bin %> run --project <id> --env prod -- "npm run search:backfill"',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Target deploy environment (prod, staging, or custom name)',
      default: 'prod',
    }),
    cwd: Flags.string({
      description: 'Working directory relative to the app root (e.g. api or .)',
    }),
    timeout: Flags.integer({
      description: 'Job timeout in seconds (optional; server default 600s, max 900s)',
    }),
  }

  /** Polling cadence in milliseconds (overridable in tests). */
  static pollIntervalMs = 1_500

  public async run(): Promise<void> {
    const { flags, argv } = await this.parse(RunCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidDeployEnvironment(env)) {
      this.error(
        `Invalid deploy environment "${flags.env}". Use "prod", "staging", or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }
    const command = commandLine(argv as string[])
    if (!command) this.error('Provide a command after --')
    if (flags.timeout !== undefined && flags.timeout <= 0) {
      this.error('--timeout must be a positive number of seconds')
    }

    await requireAuth()

    const started = await startProductionJob(flags.project, {
      command,
      environment: env,
      ...(flags.cwd ? { cwd: flags.cwd } : {}),
      ...(flags.timeout !== undefined ? { timeoutMs: flags.timeout * 1000 } : {}),
    })
    this.log(`${ui.dim('Started job')} ${ui.id(started.id)} ${ui.dim(`in ${env}…`)}`)

    let cancelledBySignal = false
    const onSigint = (): void => {
      if (cancelledBySignal) return
      cancelledBySignal = true
      this.log(ui.warn(`\nCancelling job ${started.id}…`))
      void cancelProductionJob(flags.project, started.id).catch(() => undefined)
    }
    process.on('SIGINT', onSigint)

    let lastOutput = ''
    let printedAny = false
    let finalJob: ProductionJob

    try {
      for (;;) {
        const detail = await getProductionJob(flags.project, started.id)
        finalJob = detail.job
        const delta = incrementalDelta(lastOutput, detail.output)
        if (delta) {
          process.stdout.write(delta)
          printedAny = true
          lastOutput = detail.output
        }
        if (finalJob.status !== 'running') break
        await new Promise((resolve) => setTimeout(resolve, RunCmd.pollIntervalMs))
      }
    } finally {
      process.off('SIGINT', onSigint)
    }

    if (printedAny && !lastOutput.endsWith('\n')) {
      process.stdout.write('\n')
    }

    if (
      finalJob.status === 'succeeded' &&
      (finalJob.exitCode === 0 || finalJob.exitCode === null)
    ) {
      this.log(ui.check(`Job ${finalJob.id} succeeded (exit 0)`))
      return
    }

    const exitCode = finalJob.exitCode !== null && finalJob.exitCode !== 0 ? finalJob.exitCode : 1
    const reason = finalJob.error ? ` — ${finalJob.error}` : ''
    this.log(ui.cross(`Job ${finalJob.id} ${finalJob.status} (exit ${exitCode})${reason}`))
    process.exitCode = finalJob.exitCode ?? 1
    if (process.exitCode === 0) process.exitCode = 1
  }
}
