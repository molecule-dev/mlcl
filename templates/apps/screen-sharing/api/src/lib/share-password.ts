import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** How a share password is written when it is stored: the scheme, its salt, and the hash. */
const HASHED = /^scrypt:([0-9a-f]{32}):([0-9a-f]{64})$/

/** The longest share password that is hashed, so a huge one cannot hold the process. */
export const SHARE_PASSWORD_MAX_LENGTH = 200

/**
 * A share password as it is stored.
 *
 * A password a person types to open a share is stored hashed, like every other
 * password: a database dump or a backup then holds nothing that opens a share.
 *
 * @param password - The password, as the owner typed it.
 * @returns `scrypt:<salt>:<hash>`, the value to store.
 */
export function hashSharePassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  return `scrypt:${salt}:${derive(password, salt)}`
}

/**
 * Whether `password` opens a share whose stored value is `stored`.
 *
 * Compared in constant time, so how fast it answers says nothing about the
 * password. A value stored before passwords were hashed is compared as it is,
 * so a share protected then still opens.
 *
 * @param password - The password a visitor sent.
 * @param stored - The share's stored value.
 * @returns Whether the password opens the share.
 */
export function verifySharePassword(password: string, stored: string): boolean {
  if (!password || !stored) return false
  const hashed = HASHED.exec(stored)
  // The scheme names both groups with fixed lengths, so each is there when it matched.
  const salt = hashed?.[1] ?? ''
  const expected = hashed ? derive(password, salt) : password
  return sameText(expected, hashed?.[2] ?? stored)
}

/**
 * The password a visitor sent: in the `x-share-password` header when the page
 * asks for it, or else in the link itself. The header is read first because a
 * password written in a link is kept in browser histories and access logs.
 *
 * @param req - The request that resolves a share.
 * @returns The password, or an empty string when none was sent.
 */
export function providedSharePassword(req: {
  query?: Record<string, unknown>
  headers: Record<string, string | string[] | undefined>
}): string {
  const header = req.headers['x-share-password']
  const sent = Array.isArray(header) ? header[0] : header
  if (sent) return sent
  const inLink = req.query?.password
  return typeof inLink === 'string' ? inLink : ''
}

/** The scrypt hash of a password under a salt, as hex. */
const derive = (password: string, salt: string): string =>
  scryptSync(password, salt, 32).toString('hex')

/** Whether two texts are equal, read in the same time whatever they are. */
const sameText = (left: string, right: string): boolean => {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}
