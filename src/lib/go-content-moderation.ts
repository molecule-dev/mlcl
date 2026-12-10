import type { GoApiRegistry } from './schema.js'

type Classifier = NonNullable<GoApiRegistry['packages'][string]['moderationClassifier']>

export function goClassifierPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter(
    (name) => registry.packages[name]?.moderationClassifier,
  )
  if (others.length) throw new Error('Select one Go moderation classifier.')
  return selected
}

export async function goClassifierWiring(
  module: string,
  classifier: Classifier | undefined,
  template: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string }> {
  if (!classifier) return { imports: '', setup: '' }
  return {
    imports: `\tclassifierBackend "${module}/${classifier.path}"\n`,
    setup: await template(`classifier_${classifier.kind}.go`),
  }
}

export function goClassifierEnvironment(classifier?: Classifier): string[] {
  switch (classifier?.kind) {
    case 'molecule':
      return ['', 'MOLECULE_API_KEY=', 'MOLECULE_SERVICES_URL=']
    case 'openai':
      return ['', 'OPENAI_API_KEY=', 'OPENAI_MODERATION_BASE_URL=', 'OPENAI_MODERATION_MODEL=']
    default:
      return []
  }
}
