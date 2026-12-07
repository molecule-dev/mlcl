/**
 * Secure randomness for generated secrets (passwords, passphrases, PINs).
 *
 * Only `crypto.getRandomValues` is used. A password manager must never fall
 * back to a predictable generator such as `Math.random()`, so when the Web
 * Crypto API is unavailable these return `null` and no secret is produced.
 */

/** `count` random 32-bit values, or `null` without a secure generator. */
export function randomWords(count: number): Uint32Array | null {
  if (typeof globalThis.crypto?.getRandomValues !== 'function') return null
  return globalThis.crypto.getRandomValues(new Uint32Array(count))
}

/** A random index in `[0, max)`, or `null` without a secure generator. */
export function randomIndex(max: number): number | null {
  const words = randomWords(1)
  return words ? words[0] % max : null
}
