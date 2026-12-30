/**
 * The MCP package's package-doc modules are generated copies of mlcl's (`src/lib/package-doc-*.ts`):
 * `mcp/` builds and deploys alone, so it cannot import the CLI. A committed copy that differs from
 * the generator's output means a change reached `mlcl docs` and not the MCP tools, or the reverse.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')

describe('MCP copies of shared CLI modules', () => {
  it('match their owners in src/lib', async () => {
    const { SHARED_MODULES, docModulePaths, renderGeneratedDocModule } = (await import(
      join(MLCL_ROOT, 'scripts', 'generate-mcp-package-docs.mjs')
    )) as {
      SHARED_MODULES: string[]
      docModulePaths: (file: string) => { owner: string; generated: string }
      renderGeneratedDocModule: (file: string, source: string) => string
    }
    expect(SHARED_MODULES).toEqual([
      'browser-readiness.ts',
      'package-contract.ts',
      'package-contract-resolver.ts',
      'package-contract-renderer.ts',
      'package-wiring-plan.ts',
      'package-doc-files.ts',
      'package-doc-search.ts',
      'package-doc-view.ts',
      'platform-session.ts',
    ])
    for (const file of SHARED_MODULES) {
      const { owner, generated } = docModulePaths(file)
      expect(
        readFileSync(generated, 'utf8'),
        `run node scripts/generate-mcp-package-docs.mjs (${file})`,
      ).toBe(renderGeneratedDocModule(file, readFileSync(owner, 'utf8')))
    }
  })
})
