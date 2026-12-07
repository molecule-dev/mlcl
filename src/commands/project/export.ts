import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web'

import { Args, Command, Flags } from '@oclif/core'

import { platformFetch } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'

/**
 * The file to write the bundle to when the caller gave no `-o`.
 *
 * The server names the file in its `Content-Disposition` header, and that name
 * is taken as a plain file name only: letters, digits, dot, underscore and
 * dash, not starting with a dot. It is never a path, so a server cannot choose
 * where the file lands (outside the working directory, or a dotfile in it).
 * Any other name falls back to the default.
 *
 * @param out - The caller's `-o`, used as given.
 * @param disposition - The response's `Content-Disposition` header, if any.
 * @param projectId - The project id, for the default name.
 * @returns The path to write to.
 */
export function exportOutputPath(
  out: string | undefined,
  disposition: string | null,
  projectId: string,
): string {
  if (out) return out
  const named = /filename="?([^";]+)"?/.exec(disposition ?? '')?.[1]
  return named && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(named)
    ? named
    : `molecule-export-${projectId}.tar.gz`
}

/**
 * GET /projects/:id/export — the no-lock-in EJECT bundle: a single .tar.gz
 * carrying the project source, a pg_dump of its dev database, the resolved
 * .env files (brokered tokens omitted server-side), a MANIFEST, and an
 * EJECTED.md with the run-it-anywhere-else steps. Closes the one ⬜ row in
 * docs/PARITY.md.
 */
export default class ProjectExportCmd extends Command {
  static override description =
    'Download the project eject bundle (.tar.gz: code + database dump + .env + manifest) — take the project anywhere'

  static override examples = [
    '<%= config.bin %> project export <id>',
    '<%= config.bin %> project export <id> -o ./eject.tar.gz',
  ]

  static override args = {
    id: Args.string({ description: 'project id', required: true }),
  }

  static override flags = {
    out: Flags.string({
      char: 'o',
      description:
        'Output path (default: the file name the platform sends, written in the current directory)',
    }),
  }

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(ProjectExportCmd)
    await requireAuth()
    const response = await platformFetch(`/projects/${args.id}/export`, {}, 10 * 60_000)
    if (!response.ok || !response.body) {
      // Errors arrive as JSON (a success is a streamed tarball).
      const text = await response.text().catch(() => '')
      let message = `API responded ${response.status}`
      try {
        message = (JSON.parse(text) as { error?: string }).error ?? message
      } catch (_error) {
        // Error body wasn't JSON — keep the generic line.
      }
      this.error(message, { exit: 1 })
    }

    const out = exportOutputPath(flags.out, response.headers.get('content-disposition'), args.id)

    await pipeline(Readable.fromWeb(response.body as NodeWebReadableStream), createWriteStream(out))
    this.log(`${ui.check('Exported')} ${ui.id(out)} ${ui.dim(`from project ${args.id}`)}`)
    this.log(ui.dim('The bundle carries a MANIFEST.txt describing exactly what it contains.'))
  }
}
