// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/auth/token', () => ({ authenticatedFetch: vi.fn() }))

import { authenticatedFetch } from '../../src/auth/token'
import { PsaApiError, psaUrl, saveDraft, submitPosition } from '../../src/dashboard/psa/psaApi'

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) }
}

afterEach(() => vi.clearAllMocks())

describe('psaApi', () => {
  it('builds /psa URLs and drops empty query values', () => {
    expect(psaUrl('/vocabulary/products', { q: 'para', form_type: undefined, page: 1 })).toMatch(
      /\/psa\/vocabulary\/products\?q=para&page=1$/
    )
  })

  it('maps error bodies to PsaApiError with code and details', async () => {
    authenticatedFetch.mockResolvedValue(
      jsonResponse(409, { error: 'STALE_REVISION', message: 'newer', details: { current_revision: 9 } })
    )
    const err = await saveDraft('s1', 3, { response: {}, revision: 8 }).catch((e) => e)
    expect(err).toBeInstanceOf(PsaApiError)
    expect(err.code).toBe('STALE_REVISION')
    expect(err.details).toEqual({ current_revision: 9 })
    expect(err.retryable).toBe(false)
  })

  it('treats network failures as retryable', async () => {
    authenticatedFetch.mockRejectedValue(new TypeError('Failed to fetch'))
    const err = await saveDraft('s1', 1, { response: {}, revision: 1 }).catch((e) => e)
    expect(err.code).toBe('NETWORK')
    expect(err.retryable).toBe(true)
  })

  it('sends only the response, never correctness fields', async () => {
    authenticatedFetch.mockResolvedValue(jsonResponse(200, { state: 'scored' }))
    await submitPosition('s1', 2, { response: { option_id: 'opt_a' }, idempotencyKey: 'key-12345' })
    const [, init] = authenticatedFetch.mock.calls[0]
    const body = JSON.parse(init.body)
    expect(Object.keys(body).sort()).toEqual(['active_time_ms', 'idempotency_key', 'response'])
    expect(body.response).toEqual({ option_id: 'opt_a' })
  })
})
