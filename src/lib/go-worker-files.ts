import { lstat, mkdir, open, readFile, rm, rmdir } from 'node:fs/promises'
import { join } from 'node:path'

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/** Write pinned worker files beside the API while respecting existing project files. */
export async function prepareGoWorkerFiles(
  root: string,
  worker: string,
  label: string,
  source: ReadonlyArray<readonly [string, string]>,
): Promise<() => Promise<void>> {
  const directory = join(root, worker)
  let madeDirectory = false
  const madeFiles: string[] = []
  const rollback = async (): Promise<void> => {
    await Promise.all(madeFiles.map((path) => rm(path, { force: true })))
    if (!madeDirectory) return
    try {
      await rmdir(directory)
    } catch (error) {
      if (!missing(error) && (error as NodeJS.ErrnoException).code !== 'ENOTEMPTY') throw error
    }
  }

  async function writeMissing(file: string, contents: string): Promise<void> {
    const path = join(directory, file)
    try {
      const existing = await lstat(path)
      if (!existing.isFile() || !(await readFile(path)).equals(Buffer.from(contents))) {
        throw new Error(`The Go scaffold would overwrite ${worker}/${file}.`)
      }
    } catch (error) {
      if (!missing(error)) throw error
      const handle = await open(path, 'wx')
      madeFiles.push(path)
      try {
        await handle.writeFile(contents)
      } finally {
        await handle.close()
      }
    }
  }

  try {
    try {
      await mkdir(directory)
      madeDirectory = true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (!(await lstat(directory)).isDirectory()) {
        throw new Error(`The Go ${label} requires a regular ${worker} directory.`, { cause: error })
      }
    }
    for (const [file, contents] of source) await writeMissing(file, contents)
  } catch (error) {
    await rollback()
    throw error
  }
  return rollback
}
