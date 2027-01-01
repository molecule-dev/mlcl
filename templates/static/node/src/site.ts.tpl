import {
  resolveMountedDir,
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

export const SITE_DEFAULTS: Pick<SiteConfigOverrides, 'defaultTitle' | 'defaultDescription'> = {
  defaultTitle: '{{PROJECT_TITLE}}',
  defaultDescription: 'Notes, guides, and updates built with Molecule.',
}

export interface HostingLayout {
  mode: 'root' | 'mounted-subpath'
  basePath: string
  emitDir: string
}

/** `mountBasePath: false` writes to `outDir`; `true` writes to `outDir/<basePath>/`. */
export function describeHostingLayout(
  site: Pick<SiteConfig, 'outDir' | 'basePath' | 'mountBasePath'>,
): HostingLayout {
  return {
    mode: site.mountBasePath && site.basePath !== '/' ? 'mounted-subpath' : 'root',
    basePath: site.basePath,
    emitDir: resolveMountedDir(site.outDir, site.basePath, site.mountBasePath),
  }
}

export function resolveSiteConfig(overrides: SiteConfigOverrides = {}): SiteConfig {
  return resolveEngineSiteConfig({ ...SITE_DEFAULTS, ...overrides })
}
