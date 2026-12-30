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

/** Default site title and description applied when overrides and env vars are unset. */
export const SITE_DEFAULTS: Pick<SiteConfigOverrides, 'defaultTitle' | 'defaultDescription'> = {
  defaultTitle: '{{PROJECT_TITLE}}',
  defaultDescription: 'Notes, guides, and updates built with Molecule.',
}

/** Resolve site config from overrides, `.env`, environment variables, and project defaults. */
export function resolveSiteConfig(overrides: SiteConfigOverrides = {}): SiteConfig {
  return resolveEngineSiteConfig({
    ...SITE_DEFAULTS,
    ...overrides,
  })
}
