/**
 * The security skill is where a scaffolded project is taught to treat user HTML
 * as an XSS vector. An audit found scaffolded apps shipping with no
 * sanitization guidance at all, so this guard fails when the skill (a) stops
 * teaching the two layers, or (b) ships a sanitizer that real payloads get
 * through. It caught a backslash-escaping bug in the skill's regex literals
 * while that block was being written.
 *
 * It reads the skill file itself, not a scaffold: the skill and this guard then
 * commit together, so a reworded skill cannot leave a stale guard behind. That
 * is what happened on 2026-11-29 — molecule-dev's copy of this guard kept
 * looking for the block's old opening line and failed before running a single
 * case, and nothing ran the payloads for a week.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const SKILL_PATH = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'templates',
  'project-skills',
  'security',
  'SKILL.md',
)
const SKILL = readFileSync(SKILL_PATH, 'utf-8')

describe('the security skill — content teaches the two-layer XSS defense', () => {
  it('frontmatter names the skill `security`', () => {
    expect(SKILL).toMatch(/^---\nname: security\n/)
  })

  it('teaches layer 1: sanitize untrusted HTML on persist (server-side)', () => {
    expect(SKILL).toMatch(/api\/src\/lib\/sanitize-html\.ts/)
    expect(SKILL).toMatch(/export function sanitizeHtml/)
    // The two writes an HTML field has, each shown at its call site: a weak
    // executor copies the example, so it has to be the real one.
    expect(SKILL).toMatch(/sanitizeHtml\(parsed\.data\.body_html/)
    expect(SKILL).toMatch(/sanitizeHtml\(updates\.body_html\)/)
  })

  it('teaches layer 2: one shared SafeHtml primitive is the only permitted sink', () => {
    expect(SKILL).toMatch(/app\/src\/components\/SafeHtml\.tsx/)
    expect(SKILL).toMatch(/DOMPurify\.sanitize\(html/)
    expect(SKILL).toMatch(/ONLY permitted `dangerouslySetInnerHTML` sink/)
  })

  it('warns that a zod .max() length cap is NOT sanitization', () => {
    expect(SKILL).toMatch(/\.max\(\)` cap[^\n]*NOT sufficient/)
  })

  it('mentions the Content-Security-Policy backstop', () => {
    expect(SKILL).toMatch(/Content-Security-Policy/)
  })
})

/**
 * The `sanitizeHtml` the skill tells the executor to copy into
 * `api/src/lib/sanitize-html.ts`: taken from the skill text, compiled and
 * returned, so the payloads below run the exact source that ships.
 *
 * @returns The sanitizer the skill ships.
 */
function extractSanitizeHtml(): (html: string) => string {
  // The first fenced block under the persist heading is the sanitizer's.
  const section = SKILL.split('### 1. Sanitize on persist')[1]
  const block = section?.match(/```[a-z]*\n([\s\S]*?)\n```/)
  if (!block || !block[1].includes('export function sanitizeHtml')) {
    throw new Error('the sanitizer block was not found under "### 1. Sanitize on persist"')
  }
  const tsSource = block[1].replace(
    'export function sanitizeHtml(html: string): string {',
    'function sanitizeHtml(html) {',
  )
  return new Function(`${tsSource}\n;return sanitizeHtml;`)() as (html: string) => string
}

describe('the security skill — the shipped sanitizer neutralizes real XSS payloads', () => {
  const sanitizeHtml = extractSanitizeHtml()

  it.each<[string, string]>([
    ['<script> blocks', '<p>hi</p><script>alert(1)</script>'],
    ['inline onerror handlers', '<img src=x onerror=alert(1)>'],
    ['uppercase ONCLICK handlers', '<div ONCLICK="x()">y</div>'],
    ['single-quoted onmouseover handlers', "<b onmouseover='x'>z</b>"],
    ['javascript: URLs', '<a href="javascript:alert(1)">x</a>'],
    ['vbscript: URLs', '<a href="vbscript:msgbox(1)">x</a>'],
    ['<iframe> embeds', '<iframe src="evil"></iframe>'],
    ['<svg onload> payloads', '<svg onload=alert(1)></svg>'],
    ['data:text/html URLs', '<a href="data:text/html,xxx">x</a>'],
  ])('strips %s', (_label, input) => {
    const out = sanitizeHtml(input)
    expect(out).not.toMatch(/<script/i)
    expect(out).not.toMatch(/on[a-z]+\s*=/i)
    expect(out).not.toMatch(/javascript:|vbscript:/i)
    expect(out).not.toMatch(/<iframe|<svg/i)
    expect(out).not.toMatch(/data:text\/html/i)
  })

  it('preserves benign formatting and raster data: image URLs', () => {
    expect(sanitizeHtml('<p><strong>safe</strong> <em>markup</em></p>')).toContain('<strong>')
    expect(sanitizeHtml('<a href="https://ok.example/path">link</a>')).toContain(
      'https://ok.example',
    )
    expect(sanitizeHtml('<img src="data:image/png;base64,AAAA">')).toContain('data:image/png')
  })

  it('returns empty string for empty/missing input (fail safe)', () => {
    expect(sanitizeHtml('')).toBe('')
  })
})
