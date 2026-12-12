/** Identify a generated Rails API without treating unrelated Gemfiles as Molecule apps. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** Whether this directory contains the Ruby manifest and its Bundler project. */
export function isRubyProject(dir: string): boolean {
  return existsSync(join(dir, 'molecule.ruby.json')) && existsSync(join(dir, 'Gemfile'))
}
