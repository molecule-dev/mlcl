import {
  resolveSiteConfig as resolveEngineSiteConfig,
  type SiteConfig,
  type SiteConfigOverrides,
} from '@molecule/api-static-site'

export {
  absoluteUrl,
  loadEnvFile,
  normalizeBasePath,
  normalizeSiteUrl,
  resolveMountedDir,
  type SiteConfig,
  type SiteConfigOverrides,
  withBase,
} from '@molecule/api-static-site'

/** Resolve site config from overrides, `.env`, environment variables, and project defaults. */
export function resolveSiteConfig(overrides: SiteConfigOverrides = {}): SiteConfig {
  return resolveEngineSiteConfig({
    defaultTitle: '{{PROJECT_TITLE}}',
    defaultDescription: 'Notes, guides, and updates built with Molecule.',
    ...overrides,
  })
}
