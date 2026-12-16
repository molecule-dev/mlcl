import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { getTemplatesDir } from '../scaffold.js'

describe('api/runtime/react app overlay sync', () => {
  const SHARED_COMPONENTS = [
    'components/Header.tsx.tpl',
    'components/Header.test.tsx.tpl',
    'features/auth/components/UserMenu.tsx.tpl',
  ] as const

  it('keeps api/runtime/react components in sync with app/react so Hono/Fastify/NestJS match navigation tests', () => {
    const templatesDir = getTemplatesDir()
    for (const file of SHARED_COMPONENTS) {
      const canonical = readFileSync(join(templatesDir, 'app/react', file), 'utf8')
      const overlay = readFileSync(join(templatesDir, 'api/runtime/react', file), 'utf8')
      expect(overlay, `templates/api/runtime/react/${file} drifted from app/react`).toBe(canonical)
    }
  })
})
