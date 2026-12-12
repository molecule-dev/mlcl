import type { CheckPackage } from './check.js'
import { isRustProject } from './rust-project.js'

/** Read a Cargo backend for the project check planner. */
export function readRustCheckPackage(dir: string, rel: string): CheckPackage | null {
  if (isRustProject(dir)) {
    return {
      dir,
      rel,
      scripts: {},
      workspaces: false,
      hasTsconfig: false,
      tsconfigReferences: false,
      playwrightConfig: null,
      runtime: 'rust',
    }
  }
  return null
}
