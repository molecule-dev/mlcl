/**
 * `mlcl examples [query... | <category>/<name>]`: compatibility entry point.
 *
 * Example slices have moved into package documentation (`mlcl search` and `mlcl docs`).
 * Performs zero filesystem scans and never manufactures fake slice files.
 *
 * @module
 */

import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { EXAMPLES_RETIRED_CLI_MESSAGE } from '../lib/examples.js'

const SLUG_RE = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*\/?$/

export default class Examples extends Command {
  static override description = `Compatibility entry point: example slices have moved into package documentation (use ${CLI_COMMAND} search and ${CLI_COMMAND} docs)`

  static override examples = ['<%= config.bin %> examples', '<%= config.bin %> examples --json']

  static override args = {
    query: Args.string({
      description: 'Optional query or retired slice slug (compatibility only)',
    }),
  }

  static override strict = false

  static override flags = {
    file: Flags.string({
      description: 'Retired compatibility flag (returns unavailable error)',
    }),
    all: Flags.boolean({
      description: 'Retired compatibility flag (returns unavailable error)',
      default: false,
    }),
    json: Flags.boolean({ description: 'Output machine-readable JSON', default: false }),
  }

  public async run(): Promise<void> {
    const { argv, flags } = await this.parse(Examples)
    const query = (argv as string[]).join(' ').trim()
    const cleanSlug = query.replace(/\/+$/, '')
    const isExplicitSlug = query.length > 0 && SLUG_RE.test(query)

    if (isExplicitSlug || flags.file || flags.all) {
      const subject = cleanSlug
        ? `Example slice "${cleanSlug}" is unavailable.`
        : 'Example slice files are unavailable.'
      this.error(`${subject} ${EXAMPLES_RETIRED_CLI_MESSAGE}`, { exit: 2 })
    }

    if (!query) {
      if (flags.json) {
        this.log(JSON.stringify([], null, 2))
        return
      }
      this.log(EXAMPLES_RETIRED_CLI_MESSAGE)
      return
    }

    if (flags.json) {
      this.log(JSON.stringify({ query, matches: [] }, null, 2))
      return
    }

    this.log(EXAMPLES_RETIRED_CLI_MESSAGE)
  }
}
