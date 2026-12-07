import { randomIndex, randomWords } from './secure-random.js'

export type GeneratorMode = 'password' | 'passphrase' | 'pin'

export const PWD_CHARSETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}<>?',
}

/** Characters stripped from the pool when "Avoid ambiguous chars" is on. */
export const AMBIGUOUS_CHARS = new Set(['l', '1', 'I', 'O', '0'])

export const PASSPHRASE_WORDS = [
  'shield',
  'crystal',
  'beacon',
  'orchid',
  'cipher',
  'storm',
  'velvet',
  'cobalt',
  'lantern',
  'vault',
  'meadow',
  'ember',
  'wraith',
  'lyric',
  'falcon',
  'glade',
  'silk',
  'brook',
  'horizon',
  'mosaic',
]

export interface PasswordOpts {
  length: number
  uppercase: boolean
  lowercase: boolean
  digits: boolean
  symbols: boolean
  avoidAmbiguous: boolean
  requireEach: boolean
}

/** Enabled charsets, each stripped of ambiguous chars when requested. */
export function activeCharsets(opts: PasswordOpts): string[] {
  const strip = (chars: string): string =>
    opts.avoidAmbiguous ? [...chars].filter((c) => !AMBIGUOUS_CHARS.has(c)).join('') : chars
  const sets: string[] = []
  if (opts.uppercase) sets.push(strip(PWD_CHARSETS.upper))
  if (opts.lowercase) sets.push(strip(PWD_CHARSETS.lower))
  if (opts.digits) sets.push(strip(PWD_CHARSETS.digits))
  if (opts.symbols) sets.push(strip(PWD_CHARSETS.symbols))
  return sets.filter(Boolean)
}

/** A random password for the charsets in `opts`; empty without a secure generator. */
export function generatePassword(opts: PasswordOpts): string {
  const sets = activeCharsets(opts)
  const pool = sets.join('')
  if (!pool) return ''
  const words = randomWords(opts.length)
  if (!words) return ''
  const chars: string[] = []
  for (let i = 0; i < opts.length; i++) chars.push(pool[words[i] % pool.length])
  if (opts.requireEach) {
    // Replace distinct random positions so every enabled charset appears.
    const usedPositions = new Set<number>()
    for (const set of sets) {
      if (chars.some((c) => set.includes(c))) continue
      const first = randomIndex(chars.length)
      if (first === null) return ''
      let pos = first
      while (usedPositions.has(pos)) pos = (pos + 1) % chars.length
      usedPositions.add(pos)
      const charIndex = randomIndex(set.length)
      if (charIndex === null) return ''
      chars[pos] = set[charIndex]
    }
  }
  return chars.join('')
}

/** A hyphen-joined passphrase; empty without a secure generator. */
export function generatePassphrase(words: number): string {
  const out: string[] = []
  for (let i = 0; i < words; i++) {
    const index = randomIndex(PASSPHRASE_WORDS.length)
    if (index === null) return ''
    out.push(PASSPHRASE_WORDS[index])
  }
  return out.join('-')
}

/** A numeric PIN; empty without a secure generator. */
export function generatePin(length: number): string {
  let out = ''
  for (let i = 0; i < length; i++) {
    const digit = randomIndex(10)
    if (digit === null) return ''
    out += digit
  }
  return out
}

export function strengthFor(value: string): 1 | 2 | 3 | 4 {
  if (value.length < 8) return 1
  if (value.length < 12) return 2
  if (value.length < 16) return 3
  return 4
}

/** Entropy in bits for the generated secret, from the real pool sizes. */
export function entropyBitsFor(mode: GeneratorMode, value: string, opts: PasswordOpts): number {
  if (mode === 'passphrase') {
    const wordCount = value ? value.split('-').length : 0
    return Math.round(wordCount * Math.log2(PASSPHRASE_WORDS.length))
  }
  if (mode === 'pin') return Math.round(value.length * Math.log2(10))
  const poolSize = activeCharsets(opts).join('').length
  return poolSize > 1 ? Math.round(value.length * Math.log2(poolSize)) : 0
}
