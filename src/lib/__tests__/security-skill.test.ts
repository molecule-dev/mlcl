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

  it('teaches layer 1: sanitize untrusted HTML on persist via @molecule/api-utilities-validation', () => {
    expect(SKILL).toMatch(/@molecule\/api-utilities-validation/)
    expect(SKILL).toMatch(/import \{ sanitizeHtml \} from '@molecule\/api-utilities-validation'/)
    expect(SKILL).toMatch(/never hand-write a regular-expression HTML sanitizer/i)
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
