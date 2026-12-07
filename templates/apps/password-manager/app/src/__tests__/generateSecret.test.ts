import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  generatePassphrase,
  generatePassword,
  generatePin,
  PASSPHRASE_WORDS,
  type PasswordOpts,
} from '../lib/generateSecret.js'
import { randomIndex, randomWords } from '../lib/secure-random.js'

const ALL: PasswordOpts = {
  length: 20,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: true,
  requireEach: true,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('secure randomness', () => {
  it('draws from crypto.getRandomValues, never Math.random', () => {
    const mathRandom = vi.spyOn(Math, 'random')
    const value = generatePassword(ALL)
    expect(value).toHaveLength(ALL.length)
    expect(mathRandom).not.toHaveBeenCalled()
    mathRandom.mockRestore()
  })

  it('produces no secret when the secure generator is missing', () => {
    // The generator used to fall back to Math.random() here, which would hand a
    // password manager's user a predictable password without any signal.
    vi.stubGlobal('crypto', undefined)
    expect(randomWords(4)).toBeNull()
    expect(randomIndex(10)).toBeNull()
    expect(generatePassword(ALL)).toBe('')
    expect(generatePassphrase(5)).toBe('')
    expect(generatePin(6)).toBe('')
  })

  it('never calls Math.random even when the secure generator is missing', () => {
    vi.stubGlobal('crypto', undefined)
    const mathRandom = vi.spyOn(Math, 'random')
    generatePassword(ALL)
    generatePassphrase(5)
    generatePin(6)
    expect(mathRandom).not.toHaveBeenCalled()
    mathRandom.mockRestore()
  })
})

describe('generated secrets', () => {
  it('password uses only the enabled charsets and honours avoid-ambiguous', () => {
    const value = generatePassword(ALL)
    const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+[]{}<>?'
    for (const char of value) expect(pool).toContain(char)
    expect(value).toMatch(/[A-Z]/)
    expect(value).toMatch(/[a-z]/)
    expect(value).toMatch(/[0-9]/)
  })

  it('passphrase joins known words', () => {
    const value = generatePassphrase(5)
    const words = value.split('-')
    expect(words).toHaveLength(5)
    for (const word of words) expect(PASSPHRASE_WORDS).toContain(word)
  })

  it('pin is numeric at the requested length', () => {
    expect(generatePin(6)).toMatch(/^\d{6}$/)
  })
})
