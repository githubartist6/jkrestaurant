import crypto from 'node:crypto'

export function randomToken(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex')
}
