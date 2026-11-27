/** Only fixed, translated error codes cross into the UI; never remote messages. */
const KNOWN = new Set([
  'invalid-key', 'rate-limited', 'service-unavailable', 'invalid-response', 'key-changed',
  'request-failed', 'credential-read-failed', 'network-failed', 'plugin-unavailable',
  'transport-unavailable', 'unsupported-provider', 'access-denied', 'failed', 'timeout',
])

export function balanceError(value: unknown): string {
  return typeof value === 'string' && KNOWN.has(value) ? value : 'request-failed'
}

export function remoteBalanceError(error: { code?: string } | undefined): string {
  return error?.code === 'remote-access/denied' ? 'access-denied' : 'plugin-unavailable'
}
