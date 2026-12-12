/** Generate a Mix consumer of the versioned Molecule OTP applications. */
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'

const runtime = '86f52b8239e95f5a75ecda420c7275b07e3d5998'
const manifest = 'molecule.elixir.json'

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
  const packages = ['@molecule/api-bond']
  for (const item of requested) {
    if (!packages.includes(item)) throw new Error('Unsupported Elixir API package: ' + item)
  }
  const files: Record<string, string> = {
    [manifest]: JSON.stringify({ name, runtime, packages }, null, 2) + '\n',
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
