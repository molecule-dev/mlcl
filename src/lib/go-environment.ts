const setting = /^[\t ]*(?:#[\t ]*)?(?:export[\t ]+)?([A-Za-z_][A-Za-z0-9_]*)[\t ]*=/

/** Append the selected scaffold's settings while preserving the user's example file. */
export function extendGoEnvironment(existing: Buffer, example: string): Buffer {
  const source = existing.toString('utf8')
  const documented = new Set(
    source.split(/\r?\n/).flatMap((line) => {
      const name = setting.exec(line)?.[1]
      return name ? [name] : []
    }),
  )
  const sections: string[] = []
  for (const section of example.trimEnd().split(/\n\n+/)) {
    let addsSetting = false
    const additions = section.split('\n').filter((line) => {
      const name = setting.exec(line)?.[1]
      if (!name) return true
      if (documented.has(name)) return false
      documented.add(name)
      addsSetting = true
      return true
    })
    if (addsSetting) sections.push(additions.join('\n'))
  }
  if (sections.length === 0) return existing
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const separator =
    source.length === 0 || source.endsWith(newline + newline)
      ? ''
      : source.endsWith(newline)
        ? newline
        : newline + newline
  return Buffer.concat([
    existing,
    Buffer.from(separator + (sections.join('\n\n') + '\n').replaceAll('\n', newline)),
  ])
}
