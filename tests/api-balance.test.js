import { describe, expect, it, vi } from 'vitest'
import { BALANCE_URL, MAX_RESPONSE_BYTES, readApiBalance } from '../api-balance.js'

const key = 'sk-test-only'
const body = {
  is_available: true,
  balance_infos: [{ currency: 'CNY', total_balance: '110.00', topped_up_balance: '100.00', granted_balance: '10.00' }],
}
const success = value => new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } })

describe('API-key balance transport', () => {
  it('uses the saved API key against the official endpoint, without account login', async () => {
    const request = vi.fn(async () => success(body))
    const result = await readApiBalance(async () => key, request)
    expect(request.mock.calls[0][0]).toBe(BALANCE_URL)
    expect(request.mock.calls[0][1]).toMatchObject({ headers: { Authorization: `Bearer ${key}` }, redirect: 'error' })
    expect(result).toEqual({ status: 'ready', value: [{ currency: 'CNY', balance: '100.00' }], bonusWallets: [{ currency: 'CNY', balance: '10.00' }] })
    expect(JSON.stringify(result)).not.toContain(key)
  })
  it('makes no request when no API key is configured', async () => {
    const request = vi.fn()
    expect(await readApiBalance(async () => undefined, request)).toBe(null)
    expect(request).not.toHaveBeenCalled()
  })
  it.each([401, 403])('reports invalid credentials for HTTP %s without returning the body', async status => {
    const result = await readApiBalance(async () => key, async () => ({ status, ok: false, json: async () => ({ error: key }) }))
    expect(result).toEqual({ status: 'failed', error: 'invalid-key' })
  })
  it('treats zero balance as a valid result', async () => {
    const zero = { is_available: false, balance_infos: [{ currency: 'CNY', total_balance: '0', topped_up_balance: '0', granted_balance: '0' }] }
    expect(await readApiBalance(async () => key, async () => success(zero))).toMatchObject({ status: 'ready', value: [{ balance: '0' }] })
  })
  it('preserves a negative balance returned by DeepSeek', async () => {
    const negative = { is_available: false, balance_infos: [{ currency: 'CNY', total_balance: '-0.02', topped_up_balance: '-0.02', granted_balance: '0.00' }] }
    expect(await readApiBalance(async () => key, async () => success(negative))).toMatchObject({ status: 'ready', value: [{ balance: '-0.02' }] })
  })
  it('rejects malformed API money values', async () => {
    expect(await readApiBalance(async () => key, async () => success({ is_available: true, balance_infos: [{ ...body.balance_infos[0], granted_balance: 'NaN' }] }))).toEqual({ status: 'failed', error: 'invalid-response' })
  })
  it('does not expose keys in network or credential-store errors', async () => {
    const result = await readApiBalance(async () => key, async () => { throw new Error(`network ${key}`) })
    expect(result).toEqual({ status: 'failed', error: 'network-failed' })
  })
  it('discards the previous account balance when credentials change during the request', async () => {
    let n = 0
    expect(await readApiBalance(async () => n++ === 0 ? key : 'different-key', async () => success(body))).toEqual({ status: 'failed', error: 'key-changed' })
  })
  it('contains credential-store errors without sending any request', async () => {
    const request = vi.fn()
    expect(await readApiBalance(async () => { throw new Error(key) }, request)).toEqual({ status: 'failed', error: 'credential-read-failed' })
    expect(request).not.toHaveBeenCalled()
  })
  it.each([429, 503])('contains HTTP %s failures without exposing the response', async status => {
    const result = await readApiBalance(async () => key, async () => new Response(key, { status }))
    expect(result).toEqual({ status: 'failed', error: status === 429 ? 'rate-limited' : 'service-unavailable' })
  })
  it('rejects mismatched totals and duplicate currencies', async () => {
    const mismatch = { ...body, balance_infos: [{ ...body.balance_infos[0], total_balance: '1.00' }] }
    const duplicates = { ...body, balance_infos: [body.balance_infos[0], body.balance_infos[0]] }
    for (const invalid of [mismatch, duplicates]) expect(await readApiBalance(async () => key, async () => success(invalid))).toEqual({ status: 'failed', error: 'invalid-response' })
  })
  it('bounds decimal length and rejects malformed JSON', async () => {
    const invalid = { ...body, balance_infos: [{ ...body.balance_infos[0], total_balance: '1'.repeat(1000) }] }
    expect(await readApiBalance(async () => key, async () => success(invalid))).toEqual({ status: 'failed', error: 'invalid-response' })
    expect(await readApiBalance(async () => key, async () => new Response('{'))).toEqual({ status: 'failed', error: 'invalid-response' })
  })
  it('bounds both declared and chunked response sizes', async () => {
    for (const headers of [{ 'content-length': String(MAX_RESPONSE_BYTES + 1) }, {}]) {
      expect(await readApiBalance(async () => key, async () => new Response(' '.repeat(MAX_RESPONSE_BYTES + 1), { headers }))).toEqual({ status: 'failed', error: 'invalid-response' })
    }
  })
})
