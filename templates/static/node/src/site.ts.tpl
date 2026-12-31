import { resolveMountedDir, resolveSiteConfig as resolveEngineSiteConfig, type SiteConfig, type SiteConfigOverrides } from '@molecule/api-static-site'

export { absoluteUrl, loadEnvFile, normalizeBasePath, normalizeSiteUrl, resolveMountedDir, type SiteConfig, type SiteConfigOverrides, withBase } from '@molecule/api-static-site'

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
export const describeHostingLayout = (s: Pick<SiteConfig, 'outDir' | 'basePath' | 'mountBasePath'>): HostingLayout => ({
  mode: s.mountBasePath && s.basePath !== '/' ? 'mounted-subpath' : 'root',
  basePath: s.basePath,
  emitDir: resolveMountedDir(s.outDir, s.basePath, s.mountBasePath),
})

export const resolveSiteConfig = (o: SiteConfigOverrides = {}): SiteConfig =>
  resolveEngineSiteConfig({ ...SITE_DEFAULTS, ...o })
