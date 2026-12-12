/** Generate a Mix consumer of the versioned Molecule OTP applications. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'

const runtime = 'f3bb1bbbcf03c648dd0b9706e4cec708119ee89a'
const manifest = 'molecule.elixir.json'

const cacheProviders = [
  '@molecule/api-cache-memory',
  '@molecule/api-cache-redis',
  '@molecule/api-cache-memcached',
]
const supported = new Set(['@molecule/api-bond', '@molecule/api-cache', ...cacheProviders])
const schema = z.object({
  name: z.string(),
  runtime: z.literal(runtime),
  packages: z.array(z.string()),
  cache: z.string(),
})

function selectCache(names: string[]): string | undefined {
  for (const name of names) {
    if (!supported.has(name)) throw new Error('Unsupported Elixir API package: ' + name)
  }
  const matches = cacheProviders.filter((item) => names.includes(item))
  if (matches.length > 1) throw new Error('Select one cache provider at a time.')
  return matches[0]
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
    const cache = selectCache(names)
    if (mode === 'swap') {
      if (!cache) throw new Error('Name an Elixir cache provider to swap in.')
      if (replace && replace !== project.cache)
        throw new Error('The active cache is ' + project.cache)
    }
    const selected = new Set([...project.packages, ...names])
    if (cache && mode !== 'add') {
      if (cache !== project.cache) selected.delete(project.cache)
      project.cache = cache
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
  const cache = selectCache(requested) ?? '@molecule/api-cache-memory'
  const packages = [
    ...new Set(['@molecule/api-bond', '@molecule/api-cache', cache, ...requested]),
  ].sort()
  const files: Record<string, string> = {
    [manifest]: JSON.stringify({ name, runtime, packages, cache }, null, 2) + '\n',
    '.gitignore': '/deps/\n/_build/\n.env\nerl_crash.dump\n',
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
