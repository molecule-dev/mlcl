import type { GoApiRegistry } from './schema.js'

const PROVIDERS = [
  ['webhookCapture', 'webhook'],
  ['channelCapture', 'channel'],
] as const

export async function goCaptureWiring(
  registry: GoApiRegistry,
  packages: string[],
  readTemplate: (name: string) => Promise<string>,
  emailSinkPath?: string,
): Promise<{ imports: string; setup: string }> {
  const imports: string[] = []
  const setup: string[] = []
  const sinkAliases = new Map<string, string>()
  for (const [metadata, kind] of PROVIDERS) {
    const [capture, ...others] = packages
      .map((name) => registry.packages[name]?.[metadata])
      .filter((config) => config !== undefined)
    if (others.length) throw new Error(`Select one Go ${kind} capture provider.`)
    if (!capture) continue
    let sink =
      capture.sinkPath === emailSinkPath ? 'emailactivity' : sinkAliases.get(capture.sinkPath)
    if (!sink) {
      sink = sinkAliases.size === 0 ? 'activitysink' : `activitysink${sinkAliases.size + 1}`
      sinkAliases.set(capture.sinkPath, sink)
      imports.push(`\t${sink} "${registry.module}/${capture.sinkPath}"\n`)
    }
    imports.push(`\t${kind}capture "${registry.module}/${capture.path}"\n`)
    setup.push((await readTemplate(`${kind}_capture.go`)).replace('{{CAPTURE_SINK}}', sink))
  }
  return { imports: imports.join(''), setup: setup.join('') }
}
