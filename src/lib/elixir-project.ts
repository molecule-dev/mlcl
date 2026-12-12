/** Generate a Mix consumer of the versioned Molecule OTP applications. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { elixirModules } from './elixir-catalog.js'
import { withProjectLock } from './project-lock.js'

const runtime = '0f9f271e4191101c73b7188dda4253750a3b4e5a'
const manifest = 'molecule.elixir.json'

const namedProviders = {
  ai: new Set(
    ['openai', 'anthropic', 'deepseek', 'moonshot', 'xai', 'alibaba', 'zhipu'].map(
      (name) => '@molecule/api-ai-' + name,
    ),
  ),
  'git-provider': new Set(
    ['github', 'gitlab', 'gitea', 'smolforge'].map((name) => '@molecule/api-git-provider-' + name),
  ),
}
const namedCategories = ['ai', 'git-provider'] as const
const optionalCategories = [
  'permissions',
  'weather',
  'two-factor',
  'search',
  'encryption',
  'monitoring',
  'ai-vector-store',
  'sms',
  'channel',
  'push-notifications',
]
const providers = {
  encryption: ['@molecule/api-encryption-aes', '@molecule/api-encryption-webcrypto'],
  monitoring: ['@molecule/api-monitoring-default'],
  'ai-vector-store': [
    '@molecule/api-ai-vector-store-memory',
    '@molecule/api-ai-vector-store-chroma',
  ],
  sms: ['@molecule/api-sms-capture'],
  channel: ['@molecule/api-channel-capture'],
  'push-notifications': ['@molecule/api-push-capture'],
  'two-factor': ['@molecule/api-two-factor-otplib'],
  password: ['@molecule/api-password-bcrypt', '@molecule/api-password-scrypt'],
  search: ['@molecule/api-search-meilisearch', '@molecule/api-search-typesense'],
  weather: ['@molecule/api-weather-open-meteo', '@molecule/api-weather-openweather'],
  permissions: ['@molecule/api-permissions-custom'],
  queue: ['@molecule/api-queue-memory', '@molecule/api-queue-rabbitmq'],
  secrets: ['@molecule/api-secrets-env', '@molecule/api-secrets-doppler'],
  analytics: [
    '@molecule/api-analytics-http',
    '@molecule/api-analytics-mixpanel',
    '@molecule/api-analytics-posthog',
  ],
  email: [
    '@molecule/api-emails-capture',
    '@molecule/api-emails-mailgun',
    '@molecule/api-emails-sendgrid',
  ],
  cache: [
    '@molecule/api-cache-memory',
    '@molecule/api-cache-redis',
    '@molecule/api-cache-memcached',
  ],
  database: [
    '@molecule/api-database-sqlite',
    '@molecule/api-database-postgresql',
    '@molecule/api-database-mysql',
  ],
}
type Category = keyof typeof providers
const categories = Object.keys(providers) as Category[]
const defaults = [
  '@molecule/api-queue',
  '@molecule/api-secrets',
  '@molecule/api-analytics',
  '@molecule/api-emails',
  '@molecule/api-bond',
  '@molecule/api-cache',
  '@molecule/api-database',
  '@molecule/api-resource-user',
  '@molecule/api-resource-comment',
  '@molecule/api-realtime-ws',
  '@molecule/api-password',
]
const supported = new Set([
  ...Object.values(namedProviders).flatMap((values) => [...values]),
  ...elixirModules,
  ...defaults,
  ...Object.values(providers).flat(),
])
const schema = z.object({
  name: z.string(),
  runtime: z.literal(runtime),
  packages: z.array(z.string()),
  email: z.string(),
  analytics: z.string(),
  secrets: z.string(),
  queue: z.string(),
  cache: z.string(),
  database: z.string(),
  'two-factor': z.string().optional(),
  permissions: z.string().optional(),
  password: z.string(),
  ai: z.array(z.string()),
  'git-provider': z.array(z.string()),
  search: z.string().optional(),
  monitoring: z.string().optional(),
  encryption: z.string().optional(),
  'ai-vector-store': z.string().optional(),
  sms: z.string().optional(),
  channel: z.string().optional(),
  'push-notifications': z.string().optional(),
  weather: z.string().optional(),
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
    const named = names.filter((name) =>
      namedCategories.some((key) => namedProviders[key].has(name)),
    )
    if (mode === 'swap' && Object.keys(requested).length + named.length !== 1)
      throw new Error('Select one Elixir provider to swap in.')
    for (const category of namedCategories) {
      const incoming = named.filter((name) => namedProviders[category].has(name))
      if (!incoming.length || mode === 'add') continue
      const active = project[category]
      if (mode === 'swap') {
        const old = replace ?? (active.length === 1 ? active[0] : undefined)
        if (!old || !active.includes(old))
          throw new Error('Select an active ' + category + ' provider with --replace.')
        project[category] = active.filter((name) => name !== old)
        if (!incoming.includes(old)) selected.delete(old)
      }
      selected.add('@molecule/api-' + category)
      project[category] = [...new Set([...project[category], ...incoming])].sort()
    }
    for (const category of categories) {
      const next = requested[category]
      if (!next || mode === 'add') continue
      const previous = project[category]
      if (replace && previous !== replace)
        throw new Error('The active ' + category + ' is ' + previous)
      if (previous && next !== previous) selected.delete(previous)
      if (optionalCategories.includes(category)) selected.add('@molecule/api-' + category)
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
  const named = Object.fromEntries(
    namedCategories.map((category) => [
      category,
      [...new Set(requested.filter((name) => namedProviders[category].has(name)))].sort(),
    ]),
  )
  const choices = {
    password: '@molecule/api-password-bcrypt',
    queue: '@molecule/api-queue-memory',
    secrets: '@molecule/api-secrets-env',
    analytics: '@molecule/api-analytics-mixpanel',
    email: '@molecule/api-emails-mailgun',
    cache: '@molecule/api-cache-memory',
    database: '@molecule/api-database-sqlite',
    ...selections(requested),
  }
  const cores = optionalCategories
    .filter((name) => name in choices)
    .map((name) => '@molecule/api-' + name)
  for (const key of namedCategories) if (named[key]?.length) cores.push('@molecule/api-' + key)
  const packages = [
    ...new Set([...defaults, ...cores, ...Object.values(choices), ...requested]),
  ].sort()
  const files: Record<string, string> = {
    [manifest]: JSON.stringify({ name, runtime, packages, ...named, ...choices }, null, 2) + '\n',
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

queue =
  case manifest["queue"] do
    "@molecule/api-queue-memory" ->
      {"queue", Molecule.Queue.Memory, [name: Api.Queue]}

    "@molecule/api-queue-rabbitmq" ->
      url = System.get_env("RABBITMQ_URL", "amqp://guest:guest@127.0.0.1:5672")
      {"queue", Molecule.Queue.RabbitMQ, [name: Api.Queue, url: url]}
  end

transports = %{
  "@molecule/api-sms-capture" => Molecule.Sms.Capture,
  "@molecule/api-channel-capture" => Molecule.Channel.Capture,
  "@molecule/api-push-capture" => Molecule.Push.Capture,
  "@molecule/api-emails-capture" => Molecule.Email.Capture,
  "@molecule/api-analytics-http" => Molecule.Analytics.HTTP,
  "@molecule/api-two-factor-otplib" => Molecule.TwoFactor.TOTP,
  "@molecule/api-secrets-env" => Molecule.Secrets.Env,
  "@molecule/api-secrets-doppler" => Molecule.Secrets.Doppler,
  "@molecule/api-emails-mailgun" => Molecule.Email.Mailgun,
  "@molecule/api-emails-sendgrid" => Molecule.Email.SendGrid,
  "@molecule/api-analytics-posthog" => Molecule.Analytics.PostHog,
  "@molecule/api-analytics-mixpanel" => Molecule.Analytics.Mixpanel,
  "@molecule/api-weather-open-meteo" => Molecule.Weather.OpenMeteo,
  "@molecule/api-weather-openweather" => Molecule.Weather.OpenWeather
}

bonds =
  for category <- ~w(email analytics secrets weather two-factor sms channel push-notifications),
      manifest[category] do
    {category, {Map.fetch!(transports, Map.fetch!(manifest, category)), []}}
  end

bonds =
  case manifest["search"] do
    nil -> bonds
    "@molecule/api-search-meilisearch" -> [{"search", Molecule.Search.Meilisearch.new()} | bonds]
    "@molecule/api-search-typesense" -> [{"search", Molecule.Search.Typesense.new()} | bonds]
  end

{module, opts} = cache
providers = [{"cache", module, opts}, queue]

providers =
  case manifest["permissions"] do
    nil ->
      providers

    "@molecule/api-permissions-custom" ->
      [{"permissions", Molecule.Permissions.Custom, [name: Api.Permissions]} | providers]
  end

providers =
  if manifest["monitoring"],
    do: [{"monitoring", Molecule.Monitoring.Default, [name: Api.Monitoring]} | providers],
    else: providers

providers =
  if package = manifest["encryption"] do
    module =
      case package do
        "@molecule/api-encryption-aes" -> Molecule.Encryption.AES
        "@molecule/api-encryption-webcrypto" -> Molecule.Encryption.WebCrypto
      end

    key =
      System.get_env("ENCRYPTION_KEY") ||
        if(config_env() == :test,
          do: Base.encode16(:crypto.strong_rand_bytes(32)),
          else: System.fetch_env!("ENCRYPTION_KEY")
        )

    [{"encryption", module, [name: Api.Encryption, key: key]} | providers]
  else
    providers
  end

{providers, bonds} =
  case manifest["ai-vector-store"] do
    nil ->
      {providers, bonds}

    "@molecule/api-ai-vector-store-memory" ->
      {[{"ai-vector-store", Molecule.Vector.Memory, [name: Api.Vector]} | providers], bonds}

    "@molecule/api-ai-vector-store-chroma" ->
      url = System.get_env("CHROMA_URL", "http://127.0.0.1:8000")

      {providers,
       [
         {"ai-vector-store",
          {Molecule.Vector.Chroma, [url: url, api_key: System.get_env("CHROMA_API_KEY")]}}
         | bonds
       ]}
  end

named =
  for package <- manifest["ai"] do
    name = String.replace_prefix(package, "@molecule/api-ai-", "")

    case name do
      "anthropic" -> {"ai", name, {Molecule.AI.Anthropic, []}}
      _ -> {"ai", name, {Molecule.AI.Compatible, [provider: name]}}
    end
  end

git_modules = %{
  "github" => Molecule.GitProvider.GitHub,
  "gitlab" => Molecule.GitProvider.GitLab,
  "gitea" => Molecule.GitProvider.Gitea,
  "smolforge" => Molecule.GitProvider.SmolForge
}

git =
  for package <- manifest["git-provider"] do
    id = String.replace_prefix(package, "@molecule/api-git-provider-", "")
    module = Map.fetch!(git_modules, id)
    {"git-provider", id, Map.put(module.descriptor(), :module, module)}
  end

password =
  case manifest["password"] do
    "@molecule/api-password-bcrypt" -> Molecule.Password.Bcrypt
    "@molecule/api-password-scrypt" -> Molecule.Password.Scrypt
  end

config :molecule_core,
  providers: providers,
  bonds: bonds,
  named: named ++ git,
  packages: manifest["packages"],
  password: password

database =
  case manifest["database"] do
    "@molecule/api-database-sqlite" ->
      filename =
        if config_env() == :test,
          do: Path.join(System.tmp_dir!(), "molecule-#{System.pid()}.sqlite3"),
          else: "molecule.sqlite3"

      {Molecule.Database.SQLite,
       [database: filename, pool_size: 2, journal_mode: :delete, busy_timeout: 5000, log: false]}

    "@molecule/api-database-mysql" ->
      {Molecule.Database.MySQL, [url: System.fetch_env!("MYSQL_URL"), log: false]}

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
    'test/transport_test.exs': `defmodule Api.TransportTest do
  use ExUnit.Case, async: true

  test "the selected transports load without external network calls" do
    for category <- ["email", "analytics", "secrets"] do
      {module, _} = Molecule.Bond.fetch!(category)
      assert Code.ensure_loaded?(module)
    end
  end

  test "encryption, monitoring and activity capture providers" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if manifest["encryption"] do
      alias Molecule.Encryption
      cipher = Encryption.encrypt("roundtrip", "test")
      assert Encryption.decrypt(cipher, "test") == "roundtrip"
      assert_raise ArgumentError, fn -> Encryption.decrypt(cipher, "wrong") end

      assert Encryption.stream_encryption?(Encryption.provider!()) ==
               (manifest["encryption"] == "@molecule/api-encryption-aes")
    end

    if manifest["monitoring"] do
      alias Molecule.Monitoring
      {mod, pid} = Monitoring.provider!()
      mod.register(pid, Monitoring.create_database_check())
      assert Monitoring.run_all().status == "operational"
    end

    if manifest["sms"], do: assert(match?({Molecule.Sms.Capture, []}, Molecule.Sms.provider!()))

    if manifest["channel"],
      do: assert(match?({Molecule.Channel.Capture, []}, Molecule.Channel.provider!()))

    if manifest["push-notifications"],
      do: assert(match?({Molecule.Push.Capture, []}, Molecule.Push.provider!()))
  end

  test "vector store round trip" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if package = manifest["ai-vector-store"] do
      {mod, config} = Molecule.AiVectorStore.provider!()
      assert package == "@molecule/api-ai-vector-store-" <> mod.name()

      if mod == Molecule.Vector.Memory or System.get_env("MOLECULE_TEST_VECTOR") == "1" do
        name = "scaffold-" <> Base.encode16(:crypto.strong_rand_bytes(10), case: :lower)
        assert :ok = mod.create_collection(config, %{name: name, dimension: 2})

        try do
          assert :ok =
                   mod.upsert(config, %{
                     collection: name,
                     records: [%{id: "one", embedding: [1, 0], content: "test"}]
                   })

          [row] = mod.query(config, %{collection: name, embedding: [1, 0], topK: 1})
          assert (row.record[:id] || row.record["id"]) == "one"
        after
          mod.delete_collection(config, name)
        end
      end
    end
  end

  test "the selected search provider can round trip a document" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if package = manifest["search"] do
      {module, _} = Molecule.Bond.fetch!("search")

      expected =
        case package do
          "@molecule/api-search-meilisearch" -> Molecule.Search.Meilisearch
          "@molecule/api-search-typesense" -> Molecule.Search.Typesense
        end

      assert module == expected

      if System.get_env("MOLECULE_TEST_SEARCH") == "1" do
        name = "scaffold-" <> Base.encode16(:crypto.strong_rand_bytes(12), case: :lower)
        alias Molecule.Search

        assert :ok =
                 Search.create_index(name, %{
                   "fields" => %{"title" => "text"},
                   "searchableFields" => ["title"]
                 })

        try do
          Search.index(name, "one", %{"title" => "umbrella"})
          assert %{"title" => "umbrella"} = Search.get_document(name, "one")
          assert %{hits: [_]} = Search.search(name, %{"text" => "umbrella"})
        after
          Search.delete_index(name)
        end
      end
    else
      refute Molecule.Bond.bonded?("search")
    end
  end

  test "configured chat providers, credential declarations and password bond" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()
    assert Molecule.AI.has_provider?() == (length(manifest["ai"]) == 1)

    for package <- manifest["git-provider"] do
      id = String.replace_prefix(package, "@molecule/api-git-provider-", "")
      descriptor = Molecule.GitProvider.require_provider(id)
      assert descriptor.id == id
      assert "https://" <> _ = descriptor.module.api_base_for_host(descriptor.defaultHost)
    end

    for package <- manifest["ai"] do
      name = String.replace_prefix(package, "@molecule/api-ai-", "")
      assert {module, _} = Molecule.AI.by_name(name)
      assert Code.ensure_loaded?(module)
      assert function_exported?(module, :chat, 2)

      for declaration <- Molecule.Secrets.declarations(package) do
        assert Enum.any?(Molecule.Secrets.definitions(), &(&1["key"] == declaration["key"]))
      end
    end

    case manifest["password"] do
      "@molecule/api-password-scrypt" ->
        assert Molecule.Password.provider!() == Molecule.Password.Scrypt

      "@molecule/api-password-bcrypt" ->
        assert Molecule.Password.provider!() == Molecule.Password.Bcrypt
    end
  end

  test "optional providers agree with the manifest" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()
    assert Molecule.Weather.has_provider?() == is_binary(manifest["weather"])
    assert Molecule.Permissions.has_provider?() == is_binary(manifest["permissions"])

    if manifest["two-factor"] do
      secret = Molecule.TwoFactor.generate_secret()
      assert byte_size(Base.decode32!(secret)) == 20

      assert %{valid: false, reason: "format"} =
               Molecule.TwoFactor.verify(%{secret: secret, token: ""})
    end

    for "@molecule/api-locales-" <> package <- manifest["packages"] do
      assert map_size(Molecule.Locales.messages!(package, "en")) > 0
    end

    if manifest["weather"] do
      expected =
        case manifest["weather"] do
          "@molecule/api-weather-openweather" -> Molecule.Weather.OpenWeather
          "@molecule/api-weather-open-meteo" -> Molecule.Weather.OpenMeteo
        end

      assert {^expected, _} = Molecule.Weather.provider!()
    end

    if manifest["permissions"] do
      role = Ecto.UUID.generate()
      permission = %{"action" => "read", "resource" => "note"}
      Molecule.Permissions.create_role(%{"name" => role, "permissions" => [permission]})
      Molecule.Permissions.assign("reader", role)
      assert Molecule.Permissions.can("reader", "read", "note")
      refute Molecule.Permissions.can("reader", "delete", "note")
    end
  end

  test "the queue accepts, delivers and acknowledges a message" do
    queue = "mlcl-" <> Ecto.UUID.generate()
    assert {:ok, _} = Molecule.Queue.send_message(queue, %{"value" => 1})
    assert {:ok, %{"value" => 1}, receipt} = Molecule.Queue.receive_message(queue)
    assert :ok = Molecule.Queue.ack(receipt)
    assert :empty = Molecule.Queue.receive_message(queue)
  end
end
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
