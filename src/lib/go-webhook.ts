import type { GoApiRegistry } from './schema.js'

export async function goWebhookWiring(
  registry: GoApiRegistry,
  packages: string[],
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  const [capture, ...others] = packages
    .map((name) => registry.packages[name]?.webhookCapture)
    .filter((config) => config !== undefined)
  if (others.length) throw new Error('Select one Go webhook capture provider.')
  if (!capture) return { imports: '', setup: '' }
  return {
    imports: `\tactivitysink "${registry.module}/${capture.sinkPath}"\n\twebhookcapture "${registry.module}/${capture.path}"\n`,
    setup: await readTemplate('webhook_capture.go'),
  }
}
