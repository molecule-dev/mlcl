/** Generate a Mix consumer of the versioned Molecule OTP applications. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'

const runtime = 'd80ff837bfafdcaa2787e1376931a6f999cf9c81'
const manifest = 'molecule.elixir.json'

const providers = {
  cache: [
    '@molecule/api-cache-memory',
    '@molecule/api-cache-redis',
    '@molecule/api-cache-memcached',
  ],
  database: ['@molecule/api-database-sqlite', '@molecule/api-database-postgresql'],
}
type Category = keyof typeof providers
const categories = Object.keys(providers) as Category[]
const defaults = [
  '@molecule/api-bond',
  '@molecule/api-cache',
  '@molecule/api-database',
  '@molecule/api-resource-user',
  '@molecule/api-resource-comment',
  '@molecule/api-realtime-ws',
  '@molecule/api-password-bcrypt',
]
const supported = new Set([...defaults, ...Object.values(providers).flat()])
const schema = z.object({
  name: z.string(),
  runtime: z.literal(runtime),
  packages: z.array(z.string()),
  cache: z.string(),
  database: z.string(),
})

function selections(names: string[]): Partial<Record<Category, string>> {
  for (const name of names) {
    if (!supported.has(name)) throw new Error('Unsupported Elixir API package: ' + name)
  }
  const result: Partial<Record<Category, string>> = {}
  for (const category of categories) {
    const matches = providers[category].filter((item) => names.includes(item))
    if (matches.length > 1) throw new Error('Select one ' + category + ' provider at a time.')
    if (matches[0]) result[category] = matches[0]
  }
  return result
}

/** Replace the selected provider atomically. Mix reads the manifest on startup. */
export async function changeElixirProject(
  root: string,
  names: string[],
  mode: 'add' | 'inject' | 'swap',
  replace?: string,
): Promise<void> {
  await withProjectLock(root, async () => {
    const file = join(root, manifest)
    const project = schema.parse(JSON.parse(await readFile(file, 'utf8')))
    const requested = selections(names)
    const selected = new Set([...project.packages, ...names])
    if (mode === 'swap' && Object.keys(requested).length !== 1)
      throw new Error('Select one Elixir provider to swap in.')
    for (const category of categories) {
      const next = requested[category]
      if (!next || mode === 'add') continue
      const previous = project[category]
      if (replace && previous !== replace)
        throw new Error('The active ' + category + ' is ' + previous)
      if (next !== previous) selected.delete(previous)
      project[category] = next
    }
    project.packages = [...selected].sort()
    const tmp = file + '.' + process.pid + '.tmp'
    await writeFile(tmp, JSON.stringify(project, null, 2) + '\n', { flag: 'wx' })
    await rename(tmp, file)
  })
}

/** Find a generated standalone API or the API member of a workspace. */
export function detectElixirProject(root: string): string | undefined {
  return [root, join(root, 'api')].find((path) =>
    [manifest, 'mix.exs'].every((file) => existsSync(join(path, file))),
  )
}

/** Write the Phoenix entry point without embedding any machine-specific credentials. */
export async function createElixirProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
): Promise<string[]> {
  const choices = {
    cache: '@molecule/api-cache-memory',
    database: '@molecule/api-database-sqlite',
    ...selections(requested),
  }
  const packages = [...new Set([...defaults, ...Object.values(choices), ...requested])].sort()
  const files: Record<string, string> = {
    [manifest]: JSON.stringify({ name, runtime, packages, ...choices }, null, 2) + '\n',
    '.gitignore': '/deps/\n/_build/\n.env\n*.sqlite3*\nerl_crash.dump\n',
    '.formatter.exs': '[inputs: ["mix.exs", "{config,lib,test}/**/*.{ex,exs}"]]\n',
    'mix.exs': `defmodule Api.MixProject do
  use Mix.Project

  def project do
    [app: :api, version: "0.1.0", elixir: "~> 1.17", deps: deps()]
  end

  defp deps do
    Enum.map([:molecule_core, :molecule_web], fn app ->
      {app,
       git: "https://github.com/molecule-dev/molecule.git",
       ref: "${runtime}",
       sparse: "elixir/apps/#{app}",
       depth: 1,
       override: true}
    end)
  end
end
`,
    'config/config.exs': `import Config

config :phoenix, :filter_parameters, ["password", "Password", "token", "Token", "secret"]

config :molecule_web, MoleculeWeb.Endpoint,
  adapter: Bandit.PhoenixAdapter,
  pubsub_server: MoleculeWeb.PubSub,
  render_errors: [formats: [json: MoleculeWeb.ErrorJSON], layout: false]
`,
    'config/runtime.exs': `import Config

manifest = Path.expand("../molecule.elixir.json", __DIR__) |> File.read!() |> :json.decode()

cache =
  case manifest["cache"] do
    "@molecule/api-cache-memory" ->
      {Molecule.Cache.Memory, [name: Api.Cache]}

    "@molecule/api-cache-redis" ->
      url = System.get_env("REDIS_URL", "redis://127.0.0.1:6379")
      {Molecule.Cache.Redis, [name: Api.Cache, url: url]}

    "@molecule/api-cache-memcached" ->
      host = System.get_env("MEMCACHED_HOST", "127.0.0.1")
      port = String.to_integer(System.get_env("MEMCACHED_PORT", "11211"))
      {Molecule.Cache.Memcached, [name: Api.Cache, host: host, port: port]}
  end

{module, opts} = cache
config :molecule_core, providers: [{"cache", module, opts}]

database =
  case manifest["database"] do
    "@molecule/api-database-sqlite" ->
      filename =
        if config_env() == :test,
          do: Path.join(System.tmp_dir!(), "molecule-#{System.pid()}.sqlite3"),
          else: "molecule.sqlite3"

      {Molecule.Database.SQLite,
       [database: filename, pool_size: 2, journal_mode: :delete, busy_timeout: 5000, log: false]}

    "@molecule/api-database-postgresql" ->
      {Molecule.Database.PostgreSQL, [url: System.fetch_env!("DATABASE_URL"), log: false]}
  end

config :molecule_core, database: database

algorithm = System.get_env("JWT_ALGORITHM", "RS256")

private =
  if config_env() == :prod,
    do: System.fetch_env!("JWT_PRIVATE_KEY"),
    else: System.get_env("JWT_PRIVATE_KEY")

config :molecule_core,
  jwt: [algorithm, private, System.get_env("JWT_PUBLIC_KEY")],
  lifetime: String.to_integer(System.get_env("JWT_EXPIRES_TIME", "604800"))

config :molecule_web, secure_cookies: config_env() == :prod

secret =
  if config_env() == :prod do
    System.fetch_env!("SECRET_KEY_BASE")
  else
    System.get_env("SECRET_KEY_BASE") || Base.encode64(:crypto.strong_rand_bytes(64))
  end

config :molecule_web, MoleculeWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: String.to_integer(System.get_env("PORT", "4000"))],
  secret_key_base: secret
`,
    'test/test_helper.exs': 'ExUnit.start()\n',
    'test/api_test.exs': `defmodule ApiTest do
  use ExUnit.Case, async: true

  test "the registered cache round trips application data" do
    key = "test-" <> Base.url_encode64(:crypto.strong_rand_bytes(16))
    assert :ok = Molecule.Cache.set(key, "value", ttl: 30)
    assert {:ok, "value"} = Molecule.Cache.get(key)
    assert Molecule.Cache.delete(key)
  end

  test "account persistence uses the selected database" do
    credentials = %{
      "email" => Ecto.UUID.generate() <> "@example.test",
      "password" => Ecto.UUID.generate()
    }

    assert {:ok, {user, token}} = Molecule.Accounts.register(credentials)
    assert {:ok, account, device, _} = Molecule.Accounts.authenticate(token)
    assert account.id == user.id
    Molecule.Accounts.logout(device)
    assert :error = Molecule.Accounts.authenticate(token)
  end

  test "the application serves health through Phoenix" do
    response = Plug.Test.conn(:get, "/health") |> MoleculeWeb.Endpoint.call([])
    assert response.status == 200
    assert Jason.decode!(response.resp_body) == %{"status" => "ok"}
  end
end
`,
  }
  for (const file of Object.keys(files)) {
    if (existsSync(join(root, file))) throw new Error('Refusing to overwrite ' + file)
  }
  for (const [file, text] of Object.entries(files)) {
    const path = join(root, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, text, { flag: 'wx' })
  }
  if (install) await execa('mix', ['deps.get'], { cwd: root })
  return packages
}
