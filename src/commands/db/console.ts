import { Command } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'
import { execaSync } from 'execa'

import DbUrl from './url.js'

/**
 * The variable psql reads each setting of a connection URL from.
 *
 * The list is the one the PostgreSQL manual gives under "Environment
 * Variables". A setting missing from it (`replication`, `sslpassword`,
 * `fallback_application_name`) has no variable, so a URL carrying it cannot
 * reach psql without its password on the command line.
 *
 * @see https://www.postgresql.org/docs/current/libpq-envars.html
 */
const VARIABLE_FOR = new Map<string, string>([
  ['application_name', 'PGAPPNAME'],
  ['channel_binding', 'PGCHANNELBINDING'],
  ['client_encoding', 'PGCLIENTENCODING'],
  ['connect_timeout', 'PGCONNECT_TIMEOUT'],
  ['dbname', 'PGDATABASE'],
  ['gssdelegation', 'PGGSSDELEGATION'],
  ['gssencmode', 'PGGSSENCMODE'],
  ['gsslib', 'PGGSSLIB'],
  ['host', 'PGHOST'],
  ['hostaddr', 'PGHOSTADDR'],
  ['krbsrvname', 'PGKRBSRVNAME'],
  ['load_balance_hosts', 'PGLOADBALANCEHOSTS'],
  ['max_protocol_version', 'PGMAXPROTOCOLVERSION'],
  ['min_protocol_version', 'PGMINPROTOCOLVERSION'],
  ['oauth_ca_file', 'PGOAUTHCAFILE'],
  ['options', 'PGOPTIONS'],
  ['passfile', 'PGPASSFILE'],
  ['password', 'PGPASSWORD'],
  ['port', 'PGPORT'],
  ['require_auth', 'PGREQUIREAUTH'],
  ['requirepeer', 'PGREQUIREPEER'],
  ['requiressl', 'PGREQUIRESSL'],
  ['service', 'PGSERVICE'],
  ['ssl_max_protocol_version', 'PGSSLMAXPROTOCOLVERSION'],
  ['ssl_min_protocol_version', 'PGSSLMINPROTOCOLVERSION'],
  ['sslcert', 'PGSSLCERT'],
  ['sslcertmode', 'PGSSLCERTMODE'],
  ['sslcompression', 'PGSSLCOMPRESSION'],
  ['sslcrl', 'PGSSLCRL'],
  ['sslcrldir', 'PGSSLCRLDIR'],
  ['sslkey', 'PGSSLKEY'],
  ['sslmode', 'PGSSLMODE'],
  ['sslnegotiation', 'PGSSLNEGOTIATION'],
  ['sslrootcert', 'PGSSLROOTCERT'],
  ['sslsni', 'PGSSLSNI'],
  ['target_session_attrs', 'PGTARGETSESSIONATTRS'],
  ['user', 'PGUSER'],
])

/** How to open the console on a URL this command cannot pass on. */
const BY_HAND = `Run \`${CLI_COMMAND} db url\` and pass the URL to psql yourself.`

/** A part of the URL as psql reads it: percent escapes decoded, and nothing else changed. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch (error) {
    throw new Error(`DATABASE_URL has a percent escape no URL reader accepts. ${BY_HAND}`, {
      cause: error,
    })
  }
}

/** One server of a comma-separated list: its address, and the port written after it or ''. */
function readServer(server: string): { host: string; port: string } {
  if (!server.startsWith('[')) {
    const colon = server.indexOf(':')
    return colon === -1
      ? { host: server, port: '' }
      : { host: server.slice(0, colon), port: server.slice(colon + 1) }
  }
  // An IPv6 address is written in brackets, so its own colons stay in the address.
  const end = server.indexOf(']')
  const tail = end === -1 ? ':' : server.slice(end + 1)
  if (tail !== '' && !tail.startsWith(':')) {
    throw new Error(`DATABASE_URL has a server address no URL reader accepts. ${BY_HAND}`)
  }
  return { host: server.slice(1, end), port: tail.slice(1) }
}

/** A comma-separated list of servers, split on the commas outside the brackets of an address. */
function splitServers(servers: string): string[] {
  const pieces: string[] = []
  let piece = ''
  let depth = 0
  for (const char of servers) {
    if (char === '[') depth++
    else if (char === ']') depth--
    if (char === ',' && depth === 0) {
      pieces.push(piece)
      piece = ''
    } else {
      piece += char
    }
  }
  pieces.push(piece)
  return pieces
}

/**
 * A Postgres connection URL as the variables psql reads it from.
 *
 * The connection reaches psql through its environment and never through its
 * arguments. Any process on the machine can read another one's arguments, and
 * the command line of a failing program is printed with its error.
 *
 * The URL is read by the grammar libpq documents for connection URLs:
 * `postgresql:` and `//`, then
 * `[user[:password]@][netloc][:port][,...][/dbname][?param1=value1&...]`. The
 * web URL parser is not used, because it rejects two forms psql accepts: a
 * user with no server before the slash (`postgresql://reader@/app?host=/sockets`)
 * and a list of servers. Anything this cannot pass on unchanged is refused by
 * name, never guessed at.
 *
 * @param connectionString - The project's DATABASE_URL.
 * @returns The variables to run psql with.
 * @throws {Error} For a URL that is not a Postgres connection URL, or that
 *   carries something psql has no environment variable for.
 */
export function postgresEnvironment(connectionString: string): NodeJS.ProcessEnv {
  const scheme = /^([A-Za-z][A-Za-z0-9+.-]*):\/\//.exec(connectionString)?.[1]?.toLowerCase()
  if (scheme !== 'postgresql' && scheme !== 'postgres') {
    throw new Error(
      scheme
        ? `db console opens a Postgres console, and this database is ${scheme}.`
        : 'DATABASE_URL is not a Postgres URL, so db console has no database to open.',
    )
  }
  let rest = connectionString.slice(connectionString.indexOf('://') + 3)
  const question = rest.indexOf('?')
  const query = question === -1 ? '' : rest.slice(question + 1)
  if (question !== -1) rest = rest.slice(0, question)
  const slash = rest.indexOf('/')
  const database = slash === -1 ? '' : rest.slice(slash + 1)
  const authority = slash === -1 ? rest : rest.slice(0, slash)

  // psql ends the user and the password at the first @ and reads what follows as the server
  // address, so an @ in a password has to be written %40. Reading it the same way keeps the same failure.
  const at = authority.indexOf('@')
  const userinfo = at === -1 ? '' : authority.slice(0, at)
  const colon = userinfo.indexOf(':')
  const user = colon === -1 ? userinfo : userinfo.slice(0, colon)
  const env: NodeJS.ProcessEnv = {}
  if (user !== '') env.PGUSER = decoded(user)
  if (colon !== -1) env.PGPASSWORD = decoded(userinfo.slice(colon + 1))

  const servers = at === -1 ? authority : authority.slice(at + 1)
  const hosts: string[] = []
  const ports: string[] = []
  for (const piece of servers === '' ? [] : splitServers(servers)) {
    const { host, port } = readServer(piece)
    hosts.push(decoded(host))
    ports.push(port)
  }
  // psql takes one port for every server, or one for each. A list in between it refuses.
  const withPort = ports.filter((port) => port !== '')
  if (withPort.length !== 0 && withPort.length !== ports.length) {
    throw new Error(
      `DATABASE_URL gives a port for some of its servers and not for others. ${BY_HAND}`,
    )
  }
  if (hosts.length > 0) env.PGHOST = hosts.join(',')
  if (withPort.length > 0) env.PGPORT = ports.join(',')
  if (database !== '') env.PGDATABASE = decoded(database)

  for (const term of query.split('&')) {
    if (term === '') continue
    const equals = term.indexOf('=')
    if (equals === -1) {
      throw new Error(`DATABASE_URL has a setting written without a value. ${BY_HAND}`)
    }
    const name = decoded(term.slice(0, equals))
    const variable = VARIABLE_FOR.get(name)
    if (!variable) {
      throw new Error(
        `DATABASE_URL carries the setting "${name}", which psql has no environment variable for. ${BY_HAND}`,
      )
    }
    // A setting given twice keeps its last value, as it does when psql reads the URL itself.
    env[variable] = decoded(term.slice(equals + 1))
  }
  return env
}

export default class DbConsole extends Command {
  static override description = `Open a psql console on the project database (extra flags go to psql)`

  static override examples = [
    '<%= config.bin %> db console',
    '<%= config.bin %> db console -- -c "\\dt"',
  ]

  static override strict = false

  public async run(): Promise<void> {
    const { argv } = await this.parse(DbConsole)
    const { url } = await new DbUrl([], this.config).run()
    let environment: NodeJS.ProcessEnv
    try {
      environment = postgresEnvironment(url)
    } catch (error) {
      this.error((error as Error).message, { exit: 1 })
      return
    }
    const extra = (argv as string[]).filter((a) => a !== '--')
    execaSync('psql', extra, { stdio: 'inherit', env: { ...process.env, ...environment } })
  }
}
