#!/usr/bin/env node
/**
 * Regenerate icons, splash screens, OG image, and HTML meta tags
 * from {{PUBLIC_DIR}}/logo.svg + branding.ts.
 *
 * Usage:
 *   npm run generate-icons            (updates untouched generated assets, preserves customized artwork)
 *   npm run generate-icons -- --force (overwrites all generated assets, including customized files)
 *   node scripts/generate-icons.mjs --sync (quiet build-time sync for untouched generated assets)
 *
 * Edit {{PUBLIC_DIR}}/logo.svg with your custom logo (32x32 viewBox recommended),
 * then run this script. It reads APP_NAME, APP_DESCRIPTION, and BRAND_COLOR
 * from branding.ts to regenerate untouched brand assets and HTML meta tags.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const args = new Set(process.argv.slice(2))
const force = args.has('--force')
const syncOnly = args.has('--sync')
const manifestPath = join(__dirname, '.branding-assets.json')

/** LF-normalized SHA-256 hex digest for generated-asset ownership tracking. */
function sha256(content) {
  return createHash('sha256').update(String(content).replace(/\r\n/g, '\n'), 'utf8').digest('hex')
}

function readManifest() {
  if (!existsSync(manifestPath)) return null
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf-8'))
    if (!parsed || typeof parsed !== 'object') return null
    return {
      version: 1,
      branding: parsed.branding && typeof parsed.branding === 'object' ? parsed.branding : null,
      htmlDefaults:
        parsed.htmlDefaults && typeof parsed.htmlDefaults === 'object' ? parsed.htmlDefaults : null,
      files: parsed.files && typeof parsed.files === 'object' ? { ...parsed.files } : {},
    }
  } catch {
    return null
  }
}

const logoPath = join(root, '{{PUBLIC_DIR}}', 'logo.svg')
const brandingFilePath = join(root, '{{BRANDING_PATH}}')
if (syncOnly && (!existsSync(logoPath) || !existsSync(brandingFilePath))) {
  process.exit(0)
}

// --- Read source logo and extract inner SVG content ---
const logoSvg = readFileSync(logoPath, 'utf-8')
const innerMatch = logoSvg.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i)
if (!innerMatch) {
  console.error('Error: Could not parse {{PUBLIC_DIR}}/logo.svg: expected a valid SVG file.')
  process.exit(1)
}
const logoContent = innerMatch[1]

// Extract viewBox from source logo (supports custom logos with single or double quotes)
const viewBoxMatch = logoSvg.match(/\bviewBox=(['"])([^'"]*)\1/i)
const viewBox = viewBoxMatch ? viewBoxMatch[2] : '0 0 32 32'

/** Escape XML/HTML text and attribute values safely. */
function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// --- Read branding values (plain text parser, no TS runtime needed) ---
const brandingText = readFileSync(brandingFilePath, 'utf-8')
function readConst(name, fallback) {
  const m = brandingText.match(
    new RegExp(
      `export const ${name}(?:\\s*:\\s*[^=]+)?\\s*=\\s*(['"\`])((?:\\\\.|(?!\\1)[\\s\\S])*)\\1`,
    ),
  )
  if (!m) return fallback
  return m[2].replace(/\\(n|r|t|['"`\\])/g, (_, ch) =>
    ch === 'n' ? '\n' : ch === 'r' ? '\r' : ch === 't' ? '\t' : ch,
  )
}
const appName = readConst('APP_NAME', 'App')
const appDescription = readConst('APP_DESCRIPTION', '')
const brandColor = readConst('BRAND_COLOR', '#4070e0')

const previousManifest = readManifest()
const nextManifestFiles = { ...(previousManifest?.files ?? {}) }

// --- Ensure output directories exist ---
mkdirSync(join(root, '{{PUBLIC_DIR}}', 'icons'), { recursive: true })

const written = []
const preserved = []

/**
 * Write a derived branding asset unless a manifest tracks a prior generated hash and
 * the file on disk was manually customized by the user (unless --force is passed).
 */
function writeDerivedAsset(relPath, nextContent) {
  const targetPath = join(root, relPath)
  const nextHash = sha256(nextContent)
  if (existsSync(targetPath)) {
    const currentHash = sha256(readFileSync(targetPath, 'utf-8'))
    if (currentHash === nextHash) {
      nextManifestFiles[relPath] = nextHash
      return
    }
    const recordedHash = previousManifest?.files?.[relPath]
    const isCustomized = !force && previousManifest !== null && (!recordedHash || currentHash !== recordedHash)
    if (isCustomized) {
      preserved.push(relPath)
      return
    }
  }
  writeFileSync(targetPath, nextContent)
  nextManifestFiles[relPath] = nextHash
  written.push(relPath)
}

// --- Favicon (copy of logo.svg) ---
writeDerivedAsset('{{PUBLIC_DIR}}/favicon.svg', logoSvg)

// --- PWA icons (white background, rounded corners, padded logo) ---
for (const size of [192, 512]) {
  const padding = Math.round(size * 0.15)
  const logoSize = size - padding * 2
  writeDerivedAsset(
    `{{PUBLIC_DIR}}/icons/icon-${size}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${padding}" fill="#ffffff"/>
  <svg x="${padding}" y="${padding}" width="${logoSize}" height="${logoSize}" viewBox="${viewBox}">
${logoContent}
  </svg>
</svg>
`,
  )
}

// --- Apple splash screens (white background, centered logo) ---
const splashSizes = [
  [2048, 2732],
  [1668, 2224],
  [1536, 2048],
  [1125, 2436],
  [1242, 2208],
  [750, 1334],
  [640, 1136],
]
for (const [w, h] of splashSizes) {
  const logoSize = Math.round(Math.min(w, h) * 0.25)
  const x = Math.round((w - logoSize) / 2)
  const y = Math.round((h - logoSize) / 2)
  writeDerivedAsset(
    `{{PUBLIC_DIR}}/icons/splash-${w}x${h}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#ffffff"/>
  <svg x="${x}" y="${y}" width="${logoSize}" height="${logoSize}" viewBox="${viewBox}">
${logoContent}
  </svg>
</svg>
`,
  )
}

// --- OG image (social preview: logo + app name on light background) ---
writeDerivedAsset(
  '{{PUBLIC_DIR}}/og-image.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f8f8f8"/>
  <svg x="500" y="115" width="200" height="200" viewBox="${viewBox}">
${logoContent}
  </svg>
  <text x="600" y="395" dominant-baseline="middle" text-anchor="middle"
    font-family="system-ui,sans-serif" font-weight="600" font-size="48" fill="#333333">${escapeXml(appName)}</text>
  <text x="600" y="455" dominant-baseline="middle" text-anchor="middle"
    font-family="system-ui,sans-serif" font-weight="400" font-size="24" fill="#888888">${escapeXml(appDescription)}</text>
</svg>
`,
)

// --- Update index.html meta tags (callback replacer avoids $1/$& backreference corruption) ---
const htmlPath = join(root, '{{HTML_PATH}}')
let htmlUpdated = false
if (existsSync(htmlPath)) {
  const originalHtml = readFileSync(htmlPath, 'utf-8')
  let html = originalHtml
  const prevBranding = previousManifest?.branding ?? null
  const prevHtmlDefaults = previousManifest?.htmlDefaults ?? null
  const shouldReplaceHtmlValue = (currentRaw, previousValues) => {
    if (force || (!prevBranding && !prevHtmlDefaults)) return true
    const candidates = previousValues.filter((v) => typeof v === 'string')
    if (candidates.length === 0) return true
    return candidates.some((prev) => currentRaw === prev || currentRaw === escapeXml(prev))
  }
  const replaceAttr = (source, regex, value, previousValues) => {
    const m = source.match(regex)
    if (
      m &&
      !shouldReplaceHtmlValue(
        m[0].slice(m[1].length, m[0].length - m[2].length),
        previousValues,
      )
    ) {
      return source
    }
    return source.replace(regex, (_, before, after) => `${before}${escapeXml(value)}${after}`)
  }
  html = replaceAttr(
    html,
    /(<meta\s+name="theme-color"\s+content=")[^"]*(")/,
    brandColor,
    [prevBranding?.brandColor, prevHtmlDefaults?.themeColor],
  )
  html = replaceAttr(
    html,
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    appDescription,
    [prevBranding?.appDescription, prevHtmlDefaults?.description],
  )
  html = replaceAttr(
    html,
    /(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]*(")/,
    appName,
    [prevBranding?.appName, prevHtmlDefaults?.appleTitle, prevHtmlDefaults?.title],
  )
  html = replaceAttr(
    html,
    /(<meta\s+property="og:title"\s+content=")[^"]*(")/,
    appName,
    [prevBranding?.appName, prevHtmlDefaults?.ogTitle, prevHtmlDefaults?.title],
  )
  html = replaceAttr(
    html,
    /(<meta\s+property="og:description"\s+content=")[^"]*(")/,
    appDescription,
    [prevBranding?.appDescription, prevHtmlDefaults?.ogDescription, prevHtmlDefaults?.description],
  )
  html = replaceAttr(
    html,
    /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,
    appName,
    [prevBranding?.appName, prevHtmlDefaults?.twitterTitle, prevHtmlDefaults?.title],
  )
  html = replaceAttr(
    html,
    /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,
    appDescription,
    [
      prevBranding?.appDescription,
      prevHtmlDefaults?.twitterDescription,
      prevHtmlDefaults?.description,
    ],
  )
  html = replaceAttr(html, /(<title>)[^<]*(<\/title>)/, appName, [
    prevBranding?.appName,
    prevHtmlDefaults?.title,
  ])
  if (html !== originalHtml) {
    writeFileSync(htmlPath, html)
    htmlUpdated = true
  }
}

const nextManifest = {
  version: 1,
  branding: { appName, appDescription, brandColor },
  htmlDefaults: {
    title: appName,
    description: appDescription,
    themeColor: brandColor,
    appleTitle: appName,
    ogTitle: appName,
    ogDescription: appDescription,
    twitterTitle: appName,
    twitterDescription: appDescription,
  },
  files: nextManifestFiles,
}
const nextManifestText = JSON.stringify(nextManifest, null, 2) + '\n'
const currentManifestText = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf-8') : ''
if (nextManifestText !== currentManifestText) {
  writeFileSync(manifestPath, nextManifestText)
}

if (!syncOnly || written.length > 0 || htmlUpdated) {
  console.log(
    `Updated ${written.length} branding asset(s) from {{PUBLIC_DIR}}/logo.svg + branding.ts${htmlUpdated ? ' and {{HTML_PATH}} meta tags' : ''}:`,
  )
  for (const rel of written) console.log(`  ${rel}`)
  if (htmlUpdated) console.log('  {{HTML_PATH}} (meta tags)')
  if (preserved.length > 0) {
    console.log(
      `Preserved ${preserved.length} manually customized asset(s) (pass --force to overwrite):`,
    )
    for (const rel of preserved) console.log(`  ${rel}`)
  }
}
