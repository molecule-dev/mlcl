import { Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { browserLogin, storeVerified } from '../../lib/platform-login.js'
import { setTelemetryContext } from '../../lib/telemetry.js'
import { ui } from '../../lib/ui.js'

export default class Login extends Command {
  static override aliases = ['login']
  static override description = `Sign in to molecule.dev in your browser. Interactive platform commands start login automatically and continue after approval. The CLI and Molecule MCP share the saved login. For CI and scripts, set MOLECULE_TOKEN to a token from \`${CLI_COMMAND} token create <name>\`.`

  static override examples = [
    '<%= config.bin %> login',
    '<%= config.bin %> login --no-browser',
    '<%= config.bin %> login --with-token < token.txt',
  ]

  static override flags = {
    token: Flags.string({
      description:
        'Headless: pass a token directly (EXPOSES it in the process list — prefer --with-token or the MOLECULE_TOKEN env var).',
    }),
    'with-token': Flags.boolean({
      description: 'Read the token from stdin (gh-style; safe for process lists).',
      default: false,
    }),
    'no-browser': Flags.boolean({
      description: 'Print the approval URL without trying to open a browser (SSH/remote).',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(Login)
    setTelemetryContext({
      loginMethod: flags['with-token'] ? 'stdin' : flags.token ? 'argv' : 'device-code',
    })

    if (flags['with-token']) {
      const token = await new Promise<string>((resolve) => {
        let data = ''
        process.stdin.setEncoding('utf8')
        process.stdin.on('data', (c) => (data += c))
        process.stdin.on('end', () => resolve(data.trim()))
        if (process.stdin.isTTY) process.stdin.resume()
      })
      if (!token) this.error('No token on stdin')
      await storeVerified(token, (message) => this.log(message))
      return
    }

    if (flags.token) {
      this.log(
        ui.warn(
          'Note: --token <value> is visible in the process list — prefer --with-token (stdin) next time.',
        ),
      )
      await storeVerified(flags.token, (message) => this.log(message))
      return
    }

    await browserLogin(!flags['no-browser'], (message) => this.log(message))
  }
}
