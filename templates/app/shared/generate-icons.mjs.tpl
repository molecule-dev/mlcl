#!/usr/bin/env node
/**
 * Regenerate icons, splash screens, OG image, and HTML meta tags
 * from {{PUBLIC_DIR}}/logo.svg + branding.ts.
 *
 * Usage: npm run generate-icons
 *
 * Edit {{PUBLIC_DIR}}/logo.svg with your custom logo (32x32 viewBox recommended),
 * then run this script. It reads APP_NAME, APP_DESCRIPTION, and BRAND_COLOR
 * from branding.ts to regenerate all brand assets and HTML meta tags.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

// --- Read source logo and extract inner SVG content ---
const logoSvg = readFileSync(join(root, '{{PUBLIC_DIR}}', 'logo.svg'), 'utf-8')
const innerMatch = logoSvg.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i)
if (!innerMatch) {
  console.error('Error: Could not parse {{PUBLIC_DIR}}/logo.svg — expected a valid SVG file.')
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

// --- Read branding values (plain text parser — no TS runtime needed) ---
const brandingText = readFileSync(join(root, '{{BRANDING_PATH}}'), 'utf-8')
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

// --- Ensure output directories exist ---
mkdirSync(join(root, '{{PUBLIC_DIR}}', 'icons'), { recursive: true })

// --- Favicon (copy of logo.svg) ---
writeFileSync(join(root, '{{PUBLIC_DIR}}', 'favicon.svg'), logoSvg)

// --- PWA icons (white background, rounded corners, padded logo) ---
for (const size of [192, 512]) {
  const padding = Math.round(size * 0.15)
  const logoSize = size - padding * 2
  writeFileSync(
    join(root, '{{PUBLIC_DIR}}', 'icons', `icon-${size}.svg`),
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
  writeFileSync(
    join(root, '{{PUBLIC_DIR}}', 'icons', `splash-${w}x${h}.svg`),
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
writeFileSync(
  join(root, '{{PUBLIC_DIR}}', 'og-image.svg'),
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
let html = readFileSync(join(root, '{{HTML_PATH}}'), 'utf-8')
const replaceAttr = (source, regex, value) =>
  source.replace(regex, (_, before, after) => `${before}${escapeXml(value)}${after}`)
html = replaceAttr(html, /(<meta\s+name="theme-color"\s+content=")[^"]*(")/, brandColor)
html = replaceAttr(html, /(<meta\s+name="description"\s+content=")[^"]*(")/, appDescription)
html = replaceAttr(html, /(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]*(")/, appName)
html = replaceAttr(html, /(<meta\s+property="og:title"\s+content=")[^"]*(")/, appName)
html = replaceAttr(html, /(<meta\s+property="og:description"\s+content=")[^"]*(")/, appDescription)
html = replaceAttr(html, /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, appName)
html = replaceAttr(html, /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, appDescription)
html = replaceAttr(html, /(<title>)[^<]*(<\/title>)/, appName)
writeFileSync(join(root, '{{HTML_PATH}}'), html)

console.log('Generated 12 files from {{PUBLIC_DIR}}/logo.svg + branding.ts:')
console.log('  {{PUBLIC_DIR}}/favicon.svg')
console.log('  {{PUBLIC_DIR}}/icons/icon-192.svg')
console.log('  {{PUBLIC_DIR}}/icons/icon-512.svg')
for (const [w, h] of splashSizes) console.log(`  {{PUBLIC_DIR}}/icons/splash-${w}x${h}.svg`)
console.log('  {{PUBLIC_DIR}}/og-image.svg')
console.log('  {{HTML_PATH}} (meta tags)')
