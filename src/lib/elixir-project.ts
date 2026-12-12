/** Generate a Mix consumer of the versioned Molecule OTP applications. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { elixirModules } from './elixir-catalog.js'
import { withProjectLock } from './project-lock.js'

const runtime = 'd4dcf65701b6e9c9d25c91e37499732311620471'
const manifest = 'molecule.elixir.json'

const namedProviders = {
  'ai-classification': new Set(['@molecule/api-ai-classification-llm']),
  'ai-rag': new Set(['@molecule/api-ai-rag-llm']),
  'ai-summarization': new Set([
    '@molecule/api-ai-summarization-molecule',
    '@molecule/api-ai-summarization-llm',
  ]),
  'ai-decisions': new Set(
    ['intern-decision', 'jeff', 'jev', 'kev', 'laya', 'liquid-d1', 'llm', 'molecule'].map(
      (name) => '@molecule/api-ai-decisions-' + name,
    ),
  ),
  ai: new Set(
    ['openai', 'anthropic', 'deepseek', 'moonshot', 'xai', 'alibaba', 'zhipu'].map(
      (name) => '@molecule/api-ai-' + name,
    ),
  ),
  oauth: new Set(
    ['github', 'gitlab', 'google', 'linkedin', 'discord', 'slack', 'twitter', 'facebook'].map(
      (name) => '@molecule/api-oauth-' + name,
    ),
  ),
  'git-provider': new Set(
    ['github', 'gitlab', 'gitea', 'smolforge'].map((name) => '@molecule/api-git-provider-' + name),
  ),
}
const namedCategories = [
  'ai',
  'git-provider',
  'oauth',
  'ai-decisions',
  'ai-summarization',
  'ai-rag',
  'ai-classification',
] as const
const optionalCategories = [
  'logger',
  'uploads',
  'equity-prices',
  'drug-database',
  'nutrition-database',
  'crypto-prices',
  'fx-rates',
  'image',
  'pdf',
  'content-moderation',
  'ai-translation',
  'ai-speech',
  'ai-image-generation',
  'ai-embeddings',
  'ocr',
  'screenshots',
  'document-text',
  'web-content',
  'web-search',
  'geolocation',
  'webhook',
  'uptime',
  'i18n',
  'feature-flags',
  'import-export',
  'notification-center',
  'audit',
  'sitemap',
  'text-provenance',
  'agent-transcript',
  'config',
  'http',
  'activity',
  'upstream-balancer',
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
  logger: [
    '@molecule/api-logger-pino',
    '@molecule/api-logger-winston',
    '@molecule/api-logger-axiom',
  ],
  uploads: [
    '@molecule/api-uploads-s3',
    '@molecule/api-uploads-filesystem',
    '@molecule/api-uploads-mirror',
    '@molecule/api-uploads-encrypted',
  ],
  'crypto-prices': [
    '@molecule/api-crypto-prices-coingecko',
    '@molecule/api-crypto-prices-coinmarketcap',
  ],
  'fx-rates': ['@molecule/api-fx-rates-ecb', '@molecule/api-fx-rates-openexchange'],
  image: ['@molecule/api-image-molecule'],
  pdf: ['@molecule/api-pdf-molecule'],
  'content-moderation': [
    '@molecule/api-content-moderation-molecule',
    '@molecule/api-content-moderation-openai',
  ],
  'ai-translation': [
    '@molecule/api-ai-translation-molecule',
    '@molecule/api-ai-translation-google',
    '@molecule/api-ai-translation-deepl',
    '@molecule/api-ai-translation-llm',
  ],
  'ai-speech': ['@molecule/api-ai-speech-molecule'],
  'ai-image-generation': ['@molecule/api-ai-image-generation-molecule'],
  'ai-embeddings': ['@molecule/api-ai-embeddings-molecule', '@molecule/api-ai-embeddings-openai'],
  ocr: ['@molecule/api-ocr-molecule'],
  screenshots: ['@molecule/api-screenshots-molecule'],
  'document-text': ['@molecule/api-document-text-molecule'],
  'web-content': ['@molecule/api-web-content-molecule'],
  'web-search': ['@molecule/api-web-search-molecule', '@molecule/api-web-search-brave'],
  geolocation: [
    '@molecule/api-geolocation-molecule',
    '@molecule/api-geolocation-nominatim',
    '@molecule/api-geolocation-photon',
    '@molecule/api-geolocation-google',
    '@molecule/api-geolocation-mapbox',
  ],
  'drug-database': ['@molecule/api-drug-database-rxnorm'],
  'nutrition-database': ['@molecule/api-nutrition-database-open-food-facts'],
  'equity-prices': [
    '@molecule/api-equity-prices-alpha-vantage',
    '@molecule/api-equity-prices-iex',
    '@molecule/api-equity-prices-polygon',
  ],
  webhook: [
    '@molecule/api-webhook-capture',
    '@molecule/api-webhook-http',
    '@molecule/api-webhook-queue',
  ],
  uptime: ['@molecule/api-uptime-fetch', '@molecule/api-uptime-molecule'],
  i18n: ['@molecule/api-i18n-simple'],
  'feature-flags': ['@molecule/api-feature-flags-database'],
  'import-export': ['@molecule/api-import-export-csv'],
  'notification-center': ['@molecule/api-notification-center-database'],
  audit: ['@molecule/api-audit-file', '@molecule/api-audit-database'],
  sitemap: ['@molecule/api-sitemap-xml'],
  'text-provenance': ['@molecule/api-text-provenance-overlap'],
  'agent-transcript': [
    '@molecule/api-agent-transcript-aider',
    '@molecule/api-agent-transcript-autodetect',
    '@molecule/api-agent-transcript-claude-code',
    '@molecule/api-agent-transcript-cline',
    '@molecule/api-agent-transcript-codex',
    '@molecule/api-agent-transcript-copilot-chat',
    '@molecule/api-agent-transcript-cursor',
    '@molecule/api-agent-transcript-gemini-cli',
    '@molecule/api-agent-transcript-markdown-chat',
    '@molecule/api-agent-transcript-molecule-ide',
    '@molecule/api-agent-transcript-opencode',
    '@molecule/api-agent-transcript-pi',
  ],
  config: ['@molecule/api-config-env'],
  'rate-limit': ['@molecule/api-rate-limit-memory', '@molecule/api-rate-limit-redis'],
  http: ['@molecule/api-http-axios', '@molecule/api-http-fetch'],
  'upstream-balancer': ['@molecule/api-upstream-balancer-default'],
  activity: ['@molecule/api-activity-http'],
  jwt: ['@molecule/api-jwt-jsonwebtoken', '@molecule/api-jwt-webcrypto'],
  encryption: ['@molecule/api-encryption-aes', '@molecule/api-encryption-webcrypto'],
  monitoring: ['@molecule/api-monitoring-default'],
  'ai-vector-store': [
    '@molecule/api-ai-vector-store-memory',
    '@molecule/api-ai-vector-store-chroma',
    '@molecule/api-ai-vector-store-pgvector',
  ],
  sms: ['@molecule/api-sms-capture', '@molecule/api-sms-twilio', '@molecule/api-sms-vonage'],
  channel: ['@molecule/api-channel-capture'],
  'push-notifications': ['@molecule/api-push-capture', '@molecule/api-push-notifications-molecule'],
  'two-factor': ['@molecule/api-two-factor-otplib'],
  password: ['@molecule/api-password-bcrypt', '@molecule/api-password-scrypt'],
  search: ['@molecule/api-search-meilisearch', '@molecule/api-search-typesense'],
  weather: ['@molecule/api-weather-open-meteo', '@molecule/api-weather-openweather'],
  permissions: ['@molecule/api-permissions-custom'],
  queue: ['@molecule/api-queue-memory', '@molecule/api-queue-rabbitmq'],
  secrets: [
    '@molecule/api-secrets-env',
    '@molecule/api-secrets-doppler',
    '@molecule/api-secrets-molecule',
  ],
  analytics: [
    '@molecule/api-analytics-axiom',
    '@molecule/api-analytics-http',
    '@molecule/api-analytics-mixpanel',
    '@molecule/api-analytics-posthog',
  ],
  email: [
    '@molecule/api-emails-capture',
    '@molecule/api-emails-mailgun',
    '@molecule/api-emails-sendgrid',
    '@molecule/api-emails-resend',
    '@molecule/api-emails-sendmail',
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
  '@molecule/api-jwt',
  '@molecule/api-rate-limit',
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
  // Keep the existing modules available while their new npm versions await publication.
  '@molecule/api-resource',
  '@molecule/api-utilities-validation',
  ...defaults,
  ...Object.values(providers).flat(),
])
const schema = z.object({
  name: z.string(),
  runtime: z.literal(runtime),
  packages: z.array(z.string()),
  email: z.string(),
  analytics: z.string(),
  logger: z.string().optional(),
  secrets: z.string(),
  queue: z.string(),
  jwt: z.string(),
  'rate-limit': z.string(),
  http: z.string().optional(),
  'upstream-balancer': z.string().optional(),
  activity: z.string().optional(),
  cache: z.string(),
  database: z.string(),
  'two-factor': z.string().optional(),
  permissions: z.string().optional(),
  password: z.string(),
  ai: z.array(z.string()),
  config: z.string().optional(),
  'ai-decisions': z.array(z.string()).default([]),
  'ai-summarization': z.array(z.string()).default([]),
  'ai-rag': z.array(z.string()).default([]),
  'ai-classification': z.array(z.string()).default([]),
  'agent-transcript': z.string().optional(),
  oauth: z.array(z.string()).default([]),
  'git-provider': z.array(z.string()),
  search: z.string().optional(),
  monitoring: z.string().optional(),
  encryption: z.string().optional(),
  'ai-vector-store': z.string().optional(),
  sms: z.string().optional(),
  channel: z.string().optional(),
  'push-notifications': z.string().optional(),
  audit: z.string().optional(),
  sitemap: z.string().optional(),
  'text-provenance': z.string().optional(),
  'notification-center': z.string().optional(),
  'import-export': z.string().optional(),
  'feature-flags': z.string().optional(),
  i18n: z.string().optional(),
  uptime: z.string().optional(),
  webhook: z.string().optional(),
  geolocation: z.string().optional(),
  'web-search': z.string().optional(),
  'web-content': z.string().optional(),
  'document-text': z.string().optional(),
  screenshots: z.string().optional(),
  ocr: z.string().optional(),
  'ai-embeddings': z.string().optional(),
  'ai-image-generation': z.string().optional(),
  'ai-speech': z.string().optional(),
  'ai-translation': z.string().optional(),
  'content-moderation': z.string().optional(),
  pdf: z.string().optional(),
  image: z.string().optional(),
  'fx-rates': z.string().optional(),
  'equity-prices': z.string().optional(),
  'drug-database': z.string().optional(),
  'nutrition-database': z.string().optional(),
  'crypto-prices': z.string().optional(),
  uploads: z.string().optional(),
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
    jwt: '@molecule/api-jwt-jsonwebtoken',
    'rate-limit': '@molecule/api-rate-limit-memory',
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
    '.gitignore': '/deps/\n/.keys/\n/audit-logs/\n/_build/\n.env\n*.sqlite3*\nerl_crash.dump\n',
    '.formatter.exs': '[inputs: ["mix.exs", "{config,lib,test}/**/*.{ex,exs}"]]\n',
    'README-elixir.md':
      '# Phoenix API\n\nUse Erlang/OTP 27, Elixir 1.18, Hex, Rebar, Make, a C++17 compiler, pkg-config and ICU 67+ development files. On Ubuntu install build-essential, pkg-config and libicu-dev. Install poppler-utils for local PDF metadata reads.\n\nRun `mix deps.get`, `mix test` and `mix phx.server` from this directory. Encrypted uploads need the AES provider and ENCRYPTION_KEY. S3 uploads use AWS_S3_BUCKET, AWS_S3_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY. For MinIO set AWS_S3_ENDPOINT and AWS_S3_FORCE_PATH_STYLE=true. File uploads use FILE_UPLOAD_PATH. The mirror also uses FILE_UPLOAD_MIRROR_PATH, defaulting to a sibling directory with a .backup suffix. The active runtime and providers are recorded in `molecule.elixir.json`.\n',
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

config :phoenix, :filter_parameters, [
  "password",
  "Password",
  "token",
  "Token",
  "secret",
  "code",
  "state",
  "verifier"
]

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
      {Molecule.Cache.Redis, [name: Api.Cache]}

    "@molecule/api-cache-memcached" ->
      {Molecule.Cache.Memcached, [name: Api.Cache]}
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
  "@molecule/api-emails-resend" => Molecule.Email.Resend,
  "@molecule/api-emails-sendmail" => Molecule.Email.Sendmail,
  "@molecule/api-geolocation-nominatim" => Molecule.Geolocation.Nominatim,
  "@molecule/api-geolocation-photon" => Molecule.Geolocation.Photon,
  "@molecule/api-geolocation-google" => Molecule.Geolocation.Google,
  "@molecule/api-geolocation-mapbox" => Molecule.Geolocation.Mapbox,
  "@molecule/api-equity-prices-alpha-vantage" => Molecule.EquityPrices.AlphaVantage,
  "@molecule/api-equity-prices-iex" => Molecule.EquityPrices.IEX,
  "@molecule/api-equity-prices-polygon" => Molecule.EquityPrices.Polygon,
  "@molecule/api-sms-twilio" => Molecule.Sms.Twilio,
  "@molecule/api-sms-vonage" => Molecule.Sms.Vonage,
  "@molecule/api-crypto-prices-coingecko" => Molecule.CryptoPrices.CoinGecko,
  "@molecule/api-crypto-prices-coinmarketcap" => Molecule.CryptoPrices.CoinMarketCap,
  "@molecule/api-fx-rates-ecb" => Molecule.FxRates.ECB,
  "@molecule/api-fx-rates-openexchange" => Molecule.FxRates.OpenExchange,
  "@molecule/api-image-molecule" => Molecule.Image.Hosted,
  "@molecule/api-pdf-molecule" => Molecule.Pdf.Hosted,
  "@molecule/api-ai-embeddings-openai" => Molecule.AiEmbeddings.OpenAI,
  "@molecule/api-content-moderation-molecule" => Molecule.Moderation.Hosted,
  "@molecule/api-content-moderation-openai" => Molecule.Moderation.OpenAI,
  "@molecule/api-web-search-brave" => Molecule.WebSearch.Brave,
  "@molecule/api-ai-speech-molecule" => Molecule.AiSpeech.Hosted,
  "@molecule/api-ai-image-generation-molecule" => Molecule.AiImageGeneration.Hosted,
  "@molecule/api-ai-embeddings-molecule" => Molecule.AiEmbeddings.Hosted,
  "@molecule/api-ocr-molecule" => Molecule.Ocr.Hosted,
  "@molecule/api-screenshots-molecule" => Molecule.Screenshots.Hosted,
  "@molecule/api-document-text-molecule" => Molecule.DocumentText.Hosted,
  "@molecule/api-web-content-molecule" => Molecule.WebContent.Hosted,
  "@molecule/api-web-search-molecule" => Molecule.WebSearch.Hosted,
  "@molecule/api-geolocation-molecule" => Molecule.Geolocation.Hosted,
  "@molecule/api-uptime-fetch" => Molecule.Uptime.Fetch,
  "@molecule/api-uptime-molecule" => Molecule.Uptime.Hosted,
  "@molecule/api-webhook-http" => Molecule.Webhook.HTTP,
  "@molecule/api-webhook-queue" => Molecule.Webhook.Queue,
  "@molecule/api-feature-flags-database" => Molecule.FeatureFlags.Database,
  "@molecule/api-notification-center-database" => Molecule.NotificationCenter.Database,
  "@molecule/api-text-provenance-overlap" => Molecule.TextProvenance.Overlap,
  "@molecule/api-agent-transcript-aider" => Molecule.AgentTranscript.Aider,
  "@molecule/api-agent-transcript-autodetect" => Molecule.AgentTranscript.Autodetect,
  "@molecule/api-agent-transcript-claude-code" => Molecule.AgentTranscript.ClaudeCode,
  "@molecule/api-agent-transcript-cline" => Molecule.AgentTranscript.Cline,
  "@molecule/api-agent-transcript-codex" => Molecule.AgentTranscript.Codex,
  "@molecule/api-agent-transcript-copilot-chat" => Molecule.AgentTranscript.CopilotChat,
  "@molecule/api-agent-transcript-cursor" => Molecule.AgentTranscript.Cursor,
  "@molecule/api-agent-transcript-gemini-cli" => Molecule.AgentTranscript.GeminiCLI,
  "@molecule/api-agent-transcript-markdown-chat" => Molecule.AgentTranscript.MarkdownChat,
  "@molecule/api-agent-transcript-molecule-ide" => Molecule.AgentTranscript.MoleculeIDE,
  "@molecule/api-agent-transcript-opencode" => Molecule.AgentTranscript.OpenCode,
  "@molecule/api-agent-transcript-pi" => Molecule.AgentTranscript.Pi,
  "@molecule/api-sms-capture" => Molecule.Sms.Capture,
  "@molecule/api-channel-capture" => Molecule.Channel.Capture,
  "@molecule/api-push-capture" => Molecule.Push.Capture,
  "@molecule/api-emails-capture" => Molecule.Email.Capture,
  "@molecule/api-analytics-http" => Molecule.Analytics.HTTP,
  "@molecule/api-two-factor-otplib" => Molecule.TwoFactor.TOTP,
  "@molecule/api-secrets-env" => Molecule.Secrets.Env,
  "@molecule/api-drug-database-rxnorm" => Molecule.DrugDatabase.RxNorm,
  "@molecule/api-nutrition-database-open-food-facts" => Molecule.NutritionDatabase.OpenFoodFacts,
  "@molecule/api-emails-mailgun" => Molecule.Email.Mailgun,
  "@molecule/api-emails-sendgrid" => Molecule.Email.SendGrid,
  "@molecule/api-analytics-mixpanel" => Molecule.Analytics.Mixpanel,
  "@molecule/api-weather-open-meteo" => Molecule.Weather.OpenMeteo,
  "@molecule/api-weather-openweather" => Molecule.Weather.OpenWeather
}

bonds =
  for category <-
        ~w(nutrition-database drug-database equity-prices crypto-prices image pdf geolocation web-search web-content document-text screenshots ocr ai-embeddings ai-image-generation ai-speech uptime feature-flags notification-center text-provenance agent-transcript email analytics secrets weather two-factor sms channel push-notifications),
      manifest[category],
      manifest[category] not in [
        "@molecule/api-analytics-axiom",
        "@molecule/api-secrets-doppler",
        "@molecule/api-analytics-posthog",
        "@molecule/api-secrets-molecule",
        "@molecule/api-push-notifications-molecule"
      ] do
    {category, {Map.fetch!(transports, Map.fetch!(manifest, category)), []}}
  end

bonds =
  if manifest["config"], do: [{"config", {Molecule.Config.Env, :system}} | bonds], else: bonds

bonds =
  case manifest["search"] do
    nil -> bonds
    "@molecule/api-search-meilisearch" -> [{"search", Molecule.Search.Meilisearch.new()} | bonds]
    "@molecule/api-search-typesense" -> [{"search", Molecule.Search.Typesense.new()} | bonds]
  end

{module, opts} = cache

limit =
  case manifest["rate-limit"] do
    "@molecule/api-rate-limit-memory" ->
      {"rate-limit", Molecule.RateLimit.Memory, [name: Api.Limiter]}

    "@molecule/api-rate-limit-redis" ->
      {"rate-limit", Molecule.RateLimit.Redis,
       [name: Api.Limiter, url: System.get_env("REDIS_URL", "redis://127.0.0.1:6379")]}
  end

providers = [{"cache", module, opts}, queue, limit]

axiom_options = if config_env() == :test, do: [token: "", dataset: ""], else: []

providers =
  if manifest["analytics"] == "@molecule/api-analytics-axiom",
    do: [
      {"analytics", Molecule.Analytics.Axiom, [name: Api.Analytics] ++ axiom_options} | providers
    ],
    else: providers

{bonds, providers} =
  case manifest["logger"] do
    nil ->
      {bonds, providers}

    "@molecule/api-logger-pino" ->
      {[{"logger", Molecule.Logger.Pino.create_logger()} | bonds], providers}

    "@molecule/api-logger-winston" ->
      {[{"logger", Molecule.Logger.Winston.create_logger()} | bonds], providers}

    "@molecule/api-logger-axiom" ->
      sink = fn level, args -> Molecule.Logger.Axiom.sink(Api.Log).(level, args) end

      {[{"logger", sink} | bonds],
       [
         {"logger-ingester", Molecule.Analytics.Axiom, [name: Api.Log] ++ axiom_options}
         | providers
       ]}
  end

providers =
  if manifest["analytics"] == "@molecule/api-analytics-posthog",
    do: [{"analytics", Molecule.Analytics.PostHog, [name: Api.Analytics]} | providers],
    else: providers

providers =
  if manifest["secrets"] == "@molecule/api-secrets-doppler",
    do: [{"secrets", Molecule.Secrets.Doppler, [name: Api.Doppler]} | providers],
    else: providers

providers =
  if manifest["secrets"] == "@molecule/api-secrets-molecule",
    do: [{"secrets", Molecule.Secrets.Vault, [name: Api.Vault]} | providers],
    else: providers

providers =
  if manifest["push-notifications"] == "@molecule/api-push-notifications-molecule",
    do: [{"push-notifications", Molecule.Push.Hosted, [name: Api.Push]} | providers],
    else: providers

providers =
  case manifest["ai-translation"] do
    nil ->
      providers

    "@molecule/api-ai-translation-llm" ->
      [{"ai-translation", Molecule.AiTranslation.LLM, [name: Api.Translation]} | providers]

    "@molecule/api-ai-translation-molecule" ->
      [{"ai-translation", Molecule.AiTranslation.Hosted, [name: Api.Translation]} | providers]

    package ->
      kind =
        Map.fetch!(
          %{
            "@molecule/api-ai-translation-google" => :google,
            "@molecule/api-ai-translation-deepl" => :deepl
          },
          package
        )

      [
        {"ai-translation", Molecule.AiTranslation.Remote, [name: Api.Translation, kind: kind]}
        | providers
      ]
  end

bonds =
  if package = manifest["content-moderation"],
    do: [{"content-classifier", {Map.fetch!(transports, package), []}} | bonds],
    else: bonds

{bonds, providers} =
  case manifest["webhook"] do
    nil ->
      {bonds, providers}

    "@molecule/api-webhook-capture" ->
      {[{"webhook", {Molecule.Webhook.Capture, []}} | bonds], providers}

    package ->
      {bonds, [{"webhook", Map.fetch!(transports, package), [name: Api.Webhook]} | providers]}
  end

providers =
  if manifest["i18n"] do
    catalogs =
      for "@molecule/api-locales-" <> package <- manifest["packages"],
          {code, %{"messages" => messages}} <- Molecule.Locales.catalog!(package),
          reduce: %{} do
        acc -> Map.update(acc, code, messages, &Map.merge(&1, messages))
      end

    locales =
      for {code, messages} <- catalogs do
        rtl = hd(String.split(code, "-")) in ~w(ar he fa ur ps sd yi)

        %{
          "code" => code,
          "name" => code,
          "translations" => messages,
          "direction" => if(rtl, do: "rtl", else: "ltr")
        }
      end

    [{"i18n", Molecule.I18n.Simple, [name: Api.I18n, locales: locales]} | providers]
  else
    providers
  end

providers =
  if manifest["import-export"],
    do: [{"import-export", Molecule.ImportExport.CSV, [name: Api.CSV]} | providers],
    else: providers

providers =
  if manifest["sitemap"],
    do: [{"sitemap", Molecule.Sitemap.XML, [name: Api.Sitemap]} | providers],
    else: providers

bonds =
  case manifest["audit"] do
    nil ->
      bonds

    "@molecule/api-audit-database" ->
      [{"audit", {Molecule.Audit.Database, []}} | bonds]

    "@molecule/api-audit-file" ->
      dir = System.get_env("AUDIT_LOG_DIR", Path.expand("../audit-logs", __DIR__))
      File.mkdir_p!(dir)
      [{"audit", {Molecule.Audit.File, [directory: dir]}} | bonds]
  end

providers =
  if manifest["upstream-balancer"],
    do: [
      {"upstream-balancer", Molecule.UpstreamBalancer.Default, [name: Api.Balancer]} | providers
    ],
    else: providers

bonds =
  if manifest["activity"],
    do: [{"activity-sink", {Molecule.Activity.HTTP, []}} | bonds],
    else: bonds

{providers, bonds} =
  case manifest["http"] do
    nil ->
      {providers, bonds}

    "@molecule/api-http-fetch" ->
      {providers, [{"http-client", {Molecule.HTTP.Client, :fetch}} | bonds]}

    "@molecule/api-http-axios" ->
      {[{"http-client", Molecule.HTTP.Axios, [name: Api.HTTP]} | providers], bonds}
  end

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

    "@molecule/api-ai-vector-store-pgvector" ->
      url = System.get_env("PGVECTOR_URL") || System.fetch_env!("DATABASE_URL")

      {[
         {"ai-vector-store", Molecule.Vector.Pgvector.Pool, [name: Api.Vector, url: url]}
         | providers
       ], bonds}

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

decision_modules = %{
  "intern-decision" => Molecule.AiDecisions.InternDecision,
  "jeff" => Molecule.AiDecisions.Jeff,
  "jev" => Molecule.AiDecisions.Jev,
  "kev" => Molecule.AiDecisions.Kev,
  "laya" => Molecule.AiDecisions.Laya,
  "liquid-d1" => Molecule.AiDecisions.LiquidD1,
  "llm" => Molecule.AiDecisions.LLM,
  "molecule" => Molecule.AiDecisions.Hosted
}

decisions =
  for package <- manifest["ai-decisions"] do
    id = String.replace_prefix(package, "@molecule/api-ai-decisions-", "")
    {"ai-decisions", id, {Map.fetch!(decision_modules, id), []}}
  end

oauth_modules = %{
  "github" => Molecule.OAuth.GitHub,
  "gitlab" => Molecule.OAuth.GitLab,
  "google" => Molecule.OAuth.Google,
  "linkedin" => Molecule.OAuth.LinkedIn,
  "facebook" => Molecule.OAuth.Facebook,
  "discord" => Molecule.OAuth.Discord,
  "slack" => Molecule.OAuth.Slack,
  "twitter" => Molecule.OAuth.Twitter
}

oauth =
  for package <- manifest["oauth"] do
    id = String.replace_prefix(package, "@molecule/api-oauth-", "")
    {"oauth", id, {Map.fetch!(oauth_modules, id), []}}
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

providers =
  if package = manifest["fx-rates"],
    do: [{"fx-rates", Map.fetch!(transports, package), [name: Api.Fx]} | providers],
    else: providers

bonds =
  if package = manifest["uploads"] do
    path =
      if config_env() == :test,
        do: Path.join(System.tmp_dir!(), "uploads-#{System.pid()}"),
        else: System.get_env("FILE_UPLOAD_PATH", "uploads")

    storage = {Molecule.Uploads.Filesystem, [path: path]}

    provider =
      case package do
        "@molecule/api-uploads-filesystem" ->
          storage

        "@molecule/api-uploads-s3" ->
          {MoleculeWeb.Upload.S3, MoleculeWeb.Upload.S3.config_from_env()}

        "@molecule/api-uploads-mirror" ->
          backup =
            if config_env() == :test,
              do: path <> ".backup",
              else: System.get_env("FILE_UPLOAD_MIRROR_PATH", path <> ".backup")

          {Molecule.Uploads.Mirror,
           Molecule.Uploads.Mirror.new(
             targets: [
               %{name: "primary", provider: storage},
               %{name: "secondary", provider: {Molecule.Uploads.Filesystem, [path: backup]}}
             ]
           )}

        "@molecule/api-uploads-encrypted" ->
          {Molecule.Uploads.Encrypted, [inner: storage]}
      end

    [{"uploads", provider} | bonds]
  else
    bonds
  end

config :molecule_core,
  providers: providers,
  bonds: bonds,
  named:
    named ++
      git ++
      oauth ++
      decisions ++
      for(
        "@molecule/api-ai-classification-llm" <- manifest["ai-classification"] || [],
        do: {"ai-classification", "llm", {Molecule.AiClassification.LLM, []}}
      ) ++
      for(
        "@molecule/api-ai-summarization-llm" <- manifest["ai-summarization"] || [],
        do: {"ai-summarization", "llm", {Molecule.AiSummarization.LLM, []}}
      ) ++
      for(
        "@molecule/api-ai-rag-llm" <- manifest["ai-rag"] || [],
        do: {"ai-rag", "llm", {Molecule.AiRag.LLM, []}}
      ) ++
      for(
        "@molecule/api-ai-summarization-molecule" <- manifest["ai-summarization"] || [],
        do: {"ai-summarization", "molecule", {Molecule.AiSummarization.Hosted, []}}
      ),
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

jwt_defaults = Molecule.JWT.defaults()

jwt =
  case manifest["jwt"] do
    "@molecule/api-jwt-webcrypto" ->
      secret =
        if config_env() == :test,
          do: :crypto.strong_rand_bytes(48),
          else: System.fetch_env!("JWT_SECRET")

      {Molecule.JWT.WebCrypto, Molecule.JWT.WebCrypto.new(secret, jwt_defaults.expiresIn)}

    "@molecule/api-jwt-jsonwebtoken" ->
      env =
        if config_env() == :prod,
          do: Map.put(System.get_env(), "NODE_ENV", "production"),
          else: System.get_env()

      case {jwt_defaults.algorithm, config_env()} do
        {"RS256", environment} when environment != :test ->
          pair = Molecule.JWT.Keys.load(env)
          ["RS256", pair.privateKey, pair.publicKey]

        {algorithm, _} ->
          [algorithm, env["JWT_PRIVATE_KEY"], env["JWT_PUBLIC_KEY"]]
      end
  end

config :molecule_core, jwt: jwt, lifetime: jwt_defaults.expiresIn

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

  test "audit storage, XML generation and text attribution follow the manifest" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if manifest["audit"] do
      actor = Base.url_encode64(:crypto.strong_rand_bytes(16))

      assert :ok =
               Molecule.Audit.log(%{
                 "actor" => actor,
                 "action" => "check",
                 "resource" => "project"
               })

      assert %{"total" => 1, "data" => [%{"action" => "check"}]} =
               Molecule.Audit.query(%{"actor" => actor})

      assert Molecule.Audit.audit_export(%{"actor" => actor}, "csv") =~ actor
    end

    if manifest["sitemap"] do
      Molecule.Sitemap.add_url(%{"loc" => "https://example.test/?x=1&y=2"})
      assert Molecule.Sitemap.generate() =~ "x=1&amp;y=2"
      refute Molecule.Sitemap.generate() =~ "<loc>"
    end

    if manifest["text-provenance"] do
      input = %{
        "sessions" => [
          %{"turns" => [%{"role" => "assistant", "text" => "one two three", "files" => []}]}
        ],
        "paragraphs" => ["one two three", "four"]
      }

      assert %{words: 4, aiWords: 3} = Molecule.TextProvenance.attribute_text(input)
    end

    if manifest["cache"] in ["@molecule/api-cache-memcached", "@molecule/api-cache-redis"] do
      assert Enum.any?(
               Molecule.Lifecycle.ready().checks,
               &match?(%{name: "cache", ok: true, critical: false}, &1)
             )
    end
  end

  test "database flags, inbox delivery and CSV jobs follow the manifest" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()
    id = Base.url_encode64(:crypto.strong_rand_bytes(16))

    if manifest["feature-flags"] do
      Molecule.FeatureFlags.set_flag(%{"name" => id, "enabled" => true})
      assert Molecule.FeatureFlags.is_enabled(id, %{})
      Molecule.FeatureFlags.delete_flag(id)
      refute Molecule.FeatureFlags.is_enabled(id, %{})
    end

    if manifest["notification-center"] do
      %{"id" => key} =
        Molecule.NotificationCenter.send(id, %{
          "title" => "Test",
          "type" => "system",
          "body" => "Hello"
        })

      assert Molecule.NotificationCenter.get_unread_count(id) == 1
      Molecule.NotificationCenter.mark_read(id, key)
      assert Molecule.NotificationCenter.get_unread_count(id) == 0
      Molecule.NotificationCenter.delete_notification(id, key)
    end

    if manifest["import-export"] do
      assert %{jobId: ^id, status: "pending"} = Molecule.ImportExport.get_job_status(id)
    end
  end

  test "hosted provider registration, validation and search replacement" do
    manifest = Jason.decode!(File.read!("molecule.elixir.json"))

    for {k, registry} <- [
          {"image", Molecule.Image},
          {"pdf", Molecule.Pdf},
          {"geolocation", Molecule.Geolocation},
          {"web-search", Molecule.WebSearch},
          {"web-content", Molecule.WebContent},
          {"document-text", Molecule.DocumentText},
          {"screenshots", Molecule.Screenshots},
          {"ocr", Molecule.Ocr},
          {"ai-embeddings", Molecule.AiEmbeddings},
          {"ai-image-generation", Molecule.AiImageGeneration},
          {"ai-speech", Molecule.AiSpeech}
        ] do
      assert registry.has_provider?() == is_binary(manifest[k])

      if package = manifest[k] do
        {module, []} = registry.provider!()
        assert package == "@molecule/api-" <> k <> "-" <> module.name()
      end
    end

    if package = manifest["content-moderation"] do
      {module, []} = Molecule.Moderation.classifier!()
      assert package == "@molecule/api-content-moderation-" <> module.name()
    end

    if manifest["ai-translation"] do
      {module, ref} = Molecule.AiTranslation.provider!()

      if manifest["ai-translation"] in [
           "@molecule/api-ai-translation-molecule",
           "@molecule/api-ai-translation-llm"
         ] do
        assert module ==
                 if(manifest["ai-translation"] == "@molecule/api-ai-translation-llm",
                   do: Molecule.AiTranslation.LLM,
                   else: Molecule.AiTranslation.Hosted
                 )

        assert %{"characterCount" => 0} = module.get_usage(ref)
        assert Enum.any?(module.get_supported_languages(ref, "target"), &(&1["language"] == "en"))
      else
        assert module == Molecule.AiTranslation.Remote

        assert manifest["ai-translation"] ==
                 "@molecule/api-ai-translation-" <> to_string(module.kind(ref))

        assert %{"translations" => []} =
                 module.translate(ref, %{"text" => [], "targetLang" => "fr"})
      end
    end

    if manifest["secrets"] == "@molecule/api-secrets-molecule" do
      assert {Molecule.Secrets.Vault, Api.Vault} = Molecule.Secrets.provider()
      assert Molecule.Secrets.get_many([]) == %{}
    end

    if manifest["geolocation"] do
      assert Molecule.Geolocation.distance(%{"lat" => 0, "lng" => 0}, %{"lat" => 0, "lng" => 0}) ==
               0
    end

    if manifest["ai-rag"] != [] do
      assert {Molecule.AiRag.LLM, []} = Molecule.AiRag.by_name("llm")
      assert %{indexed: 0, dimension: 0} = Molecule.AiRag.LLM.ingest([], %{documents: []})
    end

    if manifest["ai-classification"] != [] do
      assert {Molecule.AiClassification.LLM, []} = Molecule.AiClassification.by_name("llm")

      assert_raise ArgumentError, fn ->
        Molecule.AiClassification.LLM.classify([], %{"labels" => []})
      end
    end

    if "@molecule/api-ai-summarization-llm" in manifest["ai-summarization"] do
      assert {Molecule.AiSummarization.LLM, []} = Molecule.AiSummarization.by_name("llm")
      assert Molecule.AiSummarization.LLM.meets_cap("One sentence.", 2)
    end

    if "@molecule/api-ai-summarization-molecule" in manifest["ai-summarization"] do
      assert {Molecule.AiSummarization.Hosted, []} = Molecule.AiSummarization.by_name("molecule")

      assert_raise Molecule.Hosted.Error, fn ->
        Molecule.AiSummarization.Hosted.summarize([], %{"text" => ""})
      end
    end
  end

  test "uptime and webhook registrations follow the manifest" do
    manifest = Jason.decode!(File.read!("molecule.elixir.json"))
    assert Molecule.Uptime.has_provider?() == is_binary(manifest["uptime"])
    assert Molecule.Webhook.has_provider?() == is_binary(manifest["webhook"])
    url = "http://127.0.0.1:1/test"

    case manifest["uptime"] do
      nil ->
        :ok

      "@molecule/api-uptime-fetch" ->
        assert %{"status" => "down"} = Molecule.Uptime.probe(%{"url" => url})

      "@molecule/api-uptime-molecule" ->
        assert {Molecule.Uptime.Hosted, []} = Molecule.Uptime.provider!()
    end

    if manifest["webhook"] do
      {provider, _} = Molecule.Webhook.provider!()
      reg = Molecule.Webhook.register(url, ["change"], %{"retryCount" => 0})

      case manifest["webhook"] do
        "@molecule/api-webhook-capture" -> assert provider == Molecule.Webhook.Capture
        "@molecule/api-webhook-http" -> assert provider == Molecule.Webhook.HTTP
        "@molecule/api-webhook-queue" -> assert provider == Molecule.Webhook.Queue
      end

      unless provider == Molecule.Webhook.Capture,
        do: assert(Enum.any?(Molecule.Webhook.list(), &(&1.id == reg.id)))

      Molecule.Webhook.unregister(reg.id)
      assert Molecule.Webhook.list() == []
    end
  end

  test "the configuration and realtime transports follow the manifest" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if manifest["config"] do
      assert Molecule.Config.get_provider() == {Molecule.Config.Env, :system}
      assert Molecule.Config.get_string("PATH") == System.get_env("PATH")
    end

    assert {MoleculeWeb.WS, _} = Molecule.Realtime.get_provider()
    %{id: id} = Molecule.Realtime.create_room("check")
    :ok = Molecule.Realtime.join_room(id, "local")
    assert [%{clientId: "local"}] = Molecule.Realtime.get_presence(id)
    :ok = Molecule.Realtime.leave_room(id, "local")
  end

  test "the selected transports load without external network calls" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    if manifest["logger"] do
      assert Molecule.Logger.has_logger?()
      assert :ok = Molecule.Logger.info(["Local transport check", %{active: true}])
    end

    if manifest["analytics"] == "@molecule/api-analytics-axiom" do
      assert {Molecule.Analytics.Axiom, Api.Analytics} = Molecule.Analytics.get_provider()
      refute Molecule.Analytics.Axiom.enabled?(Api.Analytics)
      assert :ok = Molecule.Analytics.flush()
    end

    if manifest["analytics"] == "@molecule/api-analytics-posthog" do
      assert {Molecule.Analytics.PostHog, Api.Analytics} = Molecule.Analytics.get_provider()
      assert :ok = Molecule.Analytics.flush()
    end

    if manifest["secrets"] == "@molecule/api-secrets-doppler" do
      assert {Molecule.Secrets.Doppler, Api.Doppler} = Molecule.Secrets.provider()
      assert Process.whereis(Api.Doppler)
    end

    for category <- ["email", "analytics", "secrets"] do
      {module, _} = Molecule.Bond.fetch!(category)
      assert Code.ensure_loaded?(module)
    end
  end

  test "rate limiting, JWT, HTTP and upstream routing" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()
    alias Molecule.RateLimit
    key = "scaffold-" <> Base.encode16(:crypto.strong_rand_bytes(10))
    assert RateLimit.consume(key, 1, max: 1).allowed
    refute RateLimit.consume(key, 1, max: 1).allowed
    RateLimit.reset(key)
    token = Molecule.Session.issue("account", "device")
    assert {:ok, "account", "device", _} = Molecule.Session.verify(token)

    if manifest["jwt"] == "@molecule/api-jwt-webcrypto",
      do: assert(match?({Molecule.JWT.WebCrypto, _}, Molecule.JWT.provider!()))

    assert Molecule.HTTP.has_client?() == is_binary(manifest["http"])
    assert Molecule.Activity.has_sink?() == is_binary(manifest["activity"])

    if manifest["upstream-balancer"] do
      nodes = [%{host: "first", port: 80}, %{host: "second", port: 80}]
      assert hd(nodes) == Molecule.UpstreamBalancer.pick_upstream(key, nodes)
      assert List.last(nodes) == Molecule.UpstreamBalancer.pick_upstream(key, nodes)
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

    if package = manifest["sms"] do
      {sms, []} = Molecule.Sms.provider!()

      assert sms ==
               Map.fetch!(
                 %{
                   "@molecule/api-sms-capture" => Molecule.Sms.Capture,
                   "@molecule/api-sms-twilio" => Molecule.Sms.Twilio,
                   "@molecule/api-sms-vonage" => Molecule.Sms.Vonage
                 },
                 package
               )
    end

    if manifest["channel"],
      do: assert(match?({Molecule.Channel.Capture, []}, Molecule.Channel.provider!()))

    case manifest["push-notifications"] do
      nil ->
        :ok

      "@molecule/api-push-capture" ->
        assert {Molecule.Push.Capture, []} = Molecule.Push.provider!()

      "@molecule/api-push-notifications-molecule" ->
        assert {Molecule.Push.Hosted, Api.Push} = Molecule.Push.provider!()
    end
  end

  test "exchange data providers and uploaded objects follow the manifest" do
    manifest = File.read!("molecule.elixir.json") |> :json.decode()

    for {k, registry} <- [
          {"fx-rates", Molecule.FxRates},
          {"drug-database", Molecule.DrugDatabase},
          {"nutrition-database", Molecule.NutritionDatabase},
          {"equity-prices", Molecule.EquityPrices},
          {"crypto-prices", Molecule.CryptoPrices}
        ] do
      assert registry.has_provider?() == is_binary(manifest[k])

      if package = manifest[k] do
        {module, _} = registry.provider!()
        assert package == "@molecule/api-" <> k <> "-" <> module.name()
      end
    end

    if manifest["email"] in ["@molecule/api-emails-resend", "@molecule/api-emails-sendmail"] do
      {mod, []} = Molecule.Email.get_transport()
      assert manifest["email"] == "@molecule/api-emails-" <> mod.name()
    end

    if package = manifest["uploads"] do
      {mod, config} = Molecule.Uploads.get_provider()
      assert package == "@molecule/api-uploads-" <> mod.name()

      if mod != MoleculeWeb.Upload.S3 or System.get_env("MOLECULE_TEST_MINIO") == "1" do
        if mod == MoleculeWeb.Upload.S3 do
          assert config[:url] == "http://127.0.0.1:9010"
          assert String.starts_with?(config[:bucket], "mlcl-test-")
          assert {:ok, _} = Molecule.Uploads.S3.put(config, config[:bucket], "", "")
          on_exit(fn -> Molecule.Uploads.S3.delete(config, config[:bucket], "") end)
          assert :ok = mod.ping(config)
        end

        info = %{filename: "test.txt", encoding: "7bit", mime_type: "text/plain"}
        result = mod.store(config, "documents", ["abc", "def"], info)

        if mod == Molecule.Uploads.Encrypted and
             manifest["encryption"] != "@molecule/api-encryption-aes" do
          assert {:error, %{name: "EncryptionUnavailableError"}} = result
        else
          assert {:ok, file} = result
          assert Enum.join(Molecule.Uploads.get_file(file.id)) == "abcdef"
          assert :ok = mod.delete(config, file)
          assert is_nil(Molecule.Uploads.get_file(file.id))
        end
      end
    end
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

    for package <- manifest["ai-decisions"] do
      id = String.replace_prefix(package, "@molecule/api-ai-decisions-", "")
      assert {module, []} = Molecule.AiDecisions.by_name(id)
      assert module.name() == id

      if id in ["jeff", "kev", "liquid-d1"] do
        assert_raise ArgumentError, "ai-decisions: decide() requires at least one question", fn ->
          module.decide([], %{"state" => false})
        end
      end
    end

    if package = manifest["agent-transcript"] do
      {reader, []} = Molecule.AgentTranscript.provider!()
      assert package == "@molecule/api-agent-transcript-" <> reader.format()

      if reader.format() in ["autodetect", "markdown-chat"] do
        input = %{"text" => "User: hello\\nAssistant: hi"}
        assert Molecule.AgentTranscript.can_read_transcript(input)

        assert %{turns: [%{text: "hello"}, %{text: "hi"}]} =
                 Molecule.AgentTranscript.read_transcript(input)
      end
    end

    for package <- manifest["oauth"] do
      id = String.replace_prefix(package, "@molecule/api-oauth-", "")
      assert {module, []} = Molecule.Bond.fetch!("oauth", id)
      assert module.server_name() == id

      url =
        module.get_authorize_url([env: %{"CLIENT_ID" => "fixture"}], %{"state" => "browser-state"})

      assert URI.parse(url).scheme == "https"
      assert URI.decode_query(URI.parse(url).query)["state"] == "browser-state"
    end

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

      if manifest["i18n"] do
        assert Molecule.I18n.has_provider?()
        assert Molecule.I18n.format_number(1234.5) == "1,234.5"

        for {key, value} <- Molecule.Locales.messages!(package, "en") do
          assert Molecule.I18n.t(key) == value
        end
      end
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
