/** Host-only API transport. Credentials never leave the Host except to DeepSeek. */
export const BALANCE_URL = 'https://api.deepseek.com/user/balance'
const money = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/
export const MAX_RESPONSE_BYTES = 65536
const MAX_MONEY_LENGTH = 64

export async function readApiBalance(resolveKey, request = globalThis.fetch) {
  let stage = 'credential-read-failed'
  try {
    const key = await resolveKey()
    if (!key) return null
    if (typeof request !== 'function') return { status: 'failed', error: 'transport-unavailable' }
    stage = 'network-failed'
    const response = await request(BALANCE_URL, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(6500),
    })
    // Never return response bodies or transport errors: they may contain credentials.
    if (response.status === 401 || response.status === 403) return { status: 'failed', error: 'invalid-key' }
    if (response.status === 429) return { status: 'failed', error: 'rate-limited' }
    if (!response.ok) return { status: 'failed', error: 'service-unavailable' }
    stage = 'invalid-response'
    const body = await readBoundedJson(response)
    if (typeof body?.is_available !== 'boolean' || !Array.isArray(body.balance_infos)) {
      return { status: 'failed', error: 'invalid-response' }
    }
    if (body.balance_infos.length > 2) return { status: 'failed', error: 'invalid-response' }
    const currencies = new Set()
    const value = [], bonusWallets = []
    for (const wallet of body.balance_infos) {
      if (!wallet || !['CNY', 'USD'].includes(wallet.currency)
        || !['total_balance', 'topped_up_balance', 'granted_balance'].every(
          field => typeof wallet[field] === 'string' && wallet[field].length <= MAX_MONEY_LENGTH && money.test(wallet[field]))) {
        return { status: 'failed', error: 'invalid-response' }
      }
      if (currencies.has(wallet.currency) || !totalsAgree(wallet)) return { status: 'failed', error: 'invalid-response' }
      currencies.add(wallet.currency)
      value.push({ currency: wallet.currency, balance: wallet.topped_up_balance })
      bonusWallets.push({ currency: wallet.currency, balance: wallet.granted_balance })
    }
    // A key changed during the request: discard the previous account's result.
    stage = 'credential-read-failed'
    if (await resolveKey() !== key) return { status: 'failed', error: 'key-changed' }
    return { status: 'ready', value, bonusWallets }
  } catch (error) {
    const code = error?.cause?.code ?? error?.code
    const known = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE']
    const detail = known.includes(code) ? code : error?.name === 'TimeoutError' ? 'TIMEOUT' : ''
    return { status: 'failed', error: stage, ...(detail ? { detail } : {}) }
  }
}

/** Bound untrusted response bodies before parsing, including chunked responses. */
async function readBoundedJson(response) {
  const declared = Number(response.headers.get('content-length'))
  if (declared > MAX_RESPONSE_BYTES || !response.body) {
    await response.body?.cancel()
    throw new Error('invalid-response')
  }
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel()
        throw new Error('invalid-response')
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

/** Keep totals exact without converting financial strings to floating point. */
function totalsAgree(wallet) {
  const fields = [wallet.total_balance, wallet.topped_up_balance, wallet.granted_balance]
  const scale = Math.max(...fields.map(text => (text.split('.')[1] ?? '').length))
  const values = fields.map(text => {
    const [whole, fraction = ''] = text.replace('-', '').split('.')
    const scaled = BigInt(whole + fraction.padEnd(scale, '0'))
    return text.startsWith('-') ? -scaled : scaled
  })
  return values[0] === values[1] + values[2]
}
