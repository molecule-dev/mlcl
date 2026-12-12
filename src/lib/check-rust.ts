import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type { CheckPackage } from './check.js'
import { isTauriDesktopRustDir } from './desktop-tauri.js'
import { isRustProject } from './rust-project.js'

/** Read a Cargo backend or Tauri desktop shell for the project check planner. */
export function readRustCheckPackage(dir: string, rel: string): CheckPackage | null {
  const isApi = isRustProject(dir)
  const isTauri = !isApi && isTauriDesktopRustDir(dir)
  if (isApi || isTauri) {
    return {
      dir,
      rel,
      scripts: {},
      workspaces: false,
      hasTsconfig: false,
      tsconfigReferences: false,
      playwrightConfig: null,
      runtime: 'rust',
      cargoLocked: isApi || existsSync(join(dir, 'Cargo.lock')),
      ...(isTauri ? { tauri: true } : {}),
    }
  }
  return null
}
