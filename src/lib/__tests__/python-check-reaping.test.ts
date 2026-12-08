import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import { expect, it } from 'vitest'

const reaper = fileURLToPath(new URL('../../../scripts/reap-python-check.py', import.meta.url))
const hasReaper = process.platform === 'linux' && spawnSync('python3', ['--version']).status === 0

it.runIf(hasReaper).each([0, 23])(
  'reaps an orphaned check worker after exit %s',
  async (status) => {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-python-check-reaping-'))
    try {
      const nursery = join(dir, 'check.cjs')
      const daemon = join(dir, 'worker.cjs')
      writeFileSync(
        nursery,
        `const { fork } = require('node:child_process')
const worker = fork(${JSON.stringify(daemon)}, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] })
worker.on('message', () => process.exit(${status}))`,
      )
      writeFileSync(
        daemon,
        `const fs = require('node:fs')
fs.writeFileSync('worker.pid', String(process.pid))
process.on('SIGTERM', () => {
  fs.writeFileSync('worker-stopped', '')
  process.exit(0)
})
setTimeout(() => process.exit(0), 20_000)
process.send('ready')`,
      )

      const result = await execa('python3', [reaper, process.execPath, nursery], {
        cwd: dir,
        reject: false,
      })
      expect(result.exitCode, result.stderr).toBe(status)
      expect(existsSync(join(dir, 'worker-stopped'))).toBe(true)
      const worker = readFileSync(join(dir, 'worker.pid'), 'utf8')
      expect(existsSync(`/proc/${worker}`), 'worker PID should be gone').toBe(false)
    } finally {
      rmSync(dir, { force: true, recursive: true })
    }
  },
)
