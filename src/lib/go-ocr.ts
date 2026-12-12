import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type OCR = NonNullable<GoApiRegistry['packages'][string]['ocr']>

export function goOCRPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.ocr)
  if (others.length) {
    throw new Error(`Select one Go OCR provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goOCRWiring(
  registry: GoApiRegistry,
  packages: string[],
  provider: OCR | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; bond: string }> {
  if (!provider) return { imports: '', setup: '', bond: '' }
  if (provider.kind === 'llm' && !packages.some((name) => registry.packages[name]?.chat)) {
    throw new Error('Select a Go chat provider with image inputs before enabling LLM OCR.')
  }
  const imports =
    `\tocrbackend "${registry.module}/${provider.path}"\n` + `\t"${registry.module}/core/ocr"\n`
  const setup = await template(`ocr_${provider.kind}.go`)
  const register = await template('ocr_bond.go')
  return provider.kind === 'llm' || provider.kind === 'teleocr'
    ? { imports, setup: '', bond: setup + register }
    : { imports, setup, bond: register }
}

export function goOCREnvironment(provider?: OCR): string[] {
  switch (provider?.kind) {
    case 'tesseract':
      return [
        '',
        '# Install the native Tesseract executable and matching language data.',
        'TESSERACT_LANGUAGE=eng',
        'TESSERACT_DATA_DIR=',
        '# Optional trusted model source. Set an absolute application-owned cache directory.',
        'TESSERACT_MODEL_SOURCE=',
        'TESSERACT_MODEL_CACHE=',
        'TESSERACT_MODEL_COMPRESSED=',
      ]
    case 'textract':
      return [
        '',
        '# Textract uses the API process AWS credential chain.',
        'AWS_TEXTRACT_REGION=us-east-1',
      ]
    case 'molecule':
      return ['', '# Connect hosted OCR to your Molecule project.', 'MOLECULE_API_KEY=']
    case 'llm':
      return [
        '',
        '# Select a vision model available from the app’s default chat provider.',
        'OCR_MODEL=',
      ]
    case 'teleocr':
      return ['', '# Serve TeleOCR at the configured local AI endpoint.', 'TELEOCR_MODEL=']
    default:
      return []
  }
}
