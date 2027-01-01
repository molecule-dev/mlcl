import { execFileSync } from 'node:child_process'

import { defineConfig, devices } from '@playwright/test'

import { e2eRunnerDefaults, resolveE2EProviderName } from '@molecule/app-e2e'

import { resolveSiteConfig } from './src/site.js'

const site = resolveSiteConfig()
const preview = resolveE2EProviderName() === 'preview'
const externalBase =
  process.env.APP_BASE?.trim() ||
  process.env.PLAYWRIGHT_BASE_URL?.trim() ||
  process.env.BASE_URL?.trim() ||
  undefined

function resolveIsolatedPort(preferredPort: number): string {
  const probeScript =
    'const net=require("node:net");const p=Number(process.argv[1]);' +
    'const listen=(port)=>new Promise((res,rej)=>{const s=net.createServer();s.unref();' +
    's.once("error",rej);s.listen(port,"127.0.0.1",()=>{const a=s.address();' +
    'const bound=typeof a==="object"&&a?a.port:port;s.close(()=>res(bound));});});' +
    'listen(p).catch(()=>listen(0)).then((b)=>process.stdout.write(String(b)));'
  try {
    const out = execFileSync(process.execPath, ['-e', probeScript, String(preferredPort)], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5_000,
    }).trim()
    if (/^\d+$/.test(out) && Number(out) > 0) return out
  } catch (_error) {
    // Fall back to preferred port when child probing is unavailable.
  }
  return String(preferredPort)
}

const preferredPort = Number(process.env.PORT?.trim()) || 4173
const PORT =
  externalBase || preview
    ? String(preferredPort)
    : process.env.PLAYWRIGHT_STATIC_PORT?.trim() || resolveIsolatedPort(preferredPort)

if (!externalBase && !preview && !process.env.PLAYWRIGHT_STATIC_PORT?.trim()) {
  process.env.PLAYWRIGHT_STATIC_PORT = PORT
}

const serverUrl = `http://127.0.0.1:${PORT}${site.basePath}`

function buildWebServerEnv(port: string): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value
  }
  env.PORT = port
  env.HOST = '127.0.0.1'
  return env
}

function resolveBaseURL(
  targetBase: string | undefined,
  fallbackUrl: string,
  basePath: string,
): string {
  const trimmed = targetBase?.trim()
  if (!trimmed) return fallbackUrl
  try {
    const parsed = new URL(trimmed)
    if (parsed.pathname === '/' && basePath !== '/') {
      return `${parsed.origin}${basePath}`
    }
    if (parsed.pathname !== '/' && !parsed.pathname.endsWith('/')) {
      const withSlash = `${parsed.pathname}/`
      const matchesBasePath =
        basePath !== '/' && (withSlash === basePath || withSlash.endsWith(basePath))
      const lastSegment = parsed.pathname.split('/').pop() ?? ''
      const looksLikeFile =
        /\.(?:html?|xhtml|php|aspx?|jsp|xml|json|txt|svg|png|jpe?g|webp|gif|ico|css|m?js|pdf)$/i.test(
          lastSegment,
        )
      if (matchesBasePath || !looksLikeFile) {
        return `${parsed.origin}${withSlash}${parsed.search}${parsed.hash}`
      }
    }
  } catch (_error) {
    // Keep non-URL external base overrides as provided.
  }
  return trimmed
}

export default defineConfig({
  ...e2eRunnerDefaults(),
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  testMatch: /.*\.spec\.ts$/,
  reporter: [['list']],
  expect: { timeout: 10_000 },
  use: {
    baseURL: resolveBaseURL(externalBase, serverUrl, site.basePath),
    screenshot: preview ? 'off' : 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  ...(externalBase || preview
    ? {}
    : {
        webServer: {
          command:
            process.env.MLCL_CHECK_BUILT === '1'
              ? 'npx tsx src/dev.ts --no-watch'
              : 'npm run build && npx tsx src/dev.ts --no-watch',
          url: serverUrl,
          env: buildWebServerEnv(PORT),
          reuseExistingServer: false,
          timeout: 60_000,
        },
      }),
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
