import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const tokenTtlMs = Number(process.env.AUTH_TTL_HOURS ?? 8) * 60 * 60 * 1000
const secret = process.env.AUTH_SECRET || 'dev-only-change-this-secret'

function base64Url(input) {
  return Buffer.from(input).toString('base64url')
}

function sign(payload) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function isAuthConfigured() {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASSWORD && process.env.AUTH_SECRET)
}

export function verifyAdminCredentials(username, password) {
  return username === process.env.ADMIN_USER && password === process.env.ADMIN_PASSWORD
}

export function createSessionToken(username) {
  const payload = JSON.stringify({
    sub: username,
    exp: Date.now() + tokenTtlMs,
    nonce: randomBytes(12).toString('hex'),
  })
  const encodedPayload = base64Url(payload)
  return `${encodedPayload}.${sign(encodedPayload)}`
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return undefined
  }
  const [encodedPayload, signature] = token.split('.')
  const expected = sign(encodedPayload)
  const providedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return undefined
  }
  const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8'))
  if (!payload.exp || payload.exp < Date.now()) {
    return undefined
  }
  return payload
}

export function getBearerToken(request) {
  const header = request.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return undefined
  }
  return header.slice('Bearer '.length)
}
