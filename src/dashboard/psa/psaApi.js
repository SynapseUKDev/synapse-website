import { authenticatedFetch } from '../../auth/token'

/**
 * PSA learner API client (specs/001-psa-practice-interface, contracts/psa-learner-api.md).
 *
 * Every function returns parsed JSON or throws PsaApiError { code, status, details }.
 * The browser never sends correctness, marks or answer keys — the server scores everything.
 * No answer is ever copied into localStorage/sessionStorage by this module.
 */

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

export const PSA_ERROR = Object.freeze({
  NOT_FOUND: 'NOT_FOUND',
  SUBSCRIPTION_REQUIRED: 'SUBSCRIPTION_REQUIRED',
  INSUFFICIENT_ITEMS: 'INSUFFICIENT_ITEMS',
  BLUEPRINT_UNSATISFIABLE: 'BLUEPRINT_UNSATISFIABLE',
  STALE_REVISION: 'STALE_REVISION',
  SESSION_CLOSED: 'SESSION_CLOSED',
  POSITION_LOCKED: 'POSITION_LOCKED',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  INCOMPLETE_RESPONSE: 'INCOMPLETE_RESPONSE',
  WRONG_MODE: 'WRONG_MODE',
  RESULTS_NOT_RELEASED: 'RESULTS_NOT_RELEASED',
  WITHDRAWN: 'WITHDRAWN',
  DISCUSSION_LOCKED: 'DISCUSSION_LOCKED',
  VERSION_MISMATCH: 'VERSION_MISMATCH',
  NETWORK: 'NETWORK',
  UNKNOWN: 'UNKNOWN',
})

export class PsaApiError extends Error {
  constructor({ status, code, message, details = null }) {
    super(message || code || 'Request failed')
    this.name = 'PsaApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  /** Network failures and 5xx are worth retrying (autosave backoff); 4xx are not. */
  get retryable() {
    return this.code === PSA_ERROR.NETWORK || this.status >= 500
  }
}

export function psaUrl(path, query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query || {})) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const search = params.toString()
  return `${API_BASE}/psa${path.startsWith('/') ? path : `/${path}`}${search ? `?${search}` : ''}`
}

async function readJson(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function request(path, { method = 'GET', body, query, signal } = {}) {
  let response
  try {
    response = await authenticatedFetch(psaUrl(path, query), {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw new PsaApiError({ status: 0, code: PSA_ERROR.NETWORK, message: 'You appear to be offline.' })
  }
  const data = await readJson(response)
  if (!response.ok) {
    throw new PsaApiError({
      status: response.status,
      code: typeof data?.error === 'string' ? data.error : PSA_ERROR.UNKNOWN,
      message: typeof data?.message === 'string' ? data.message : undefined,
      details: data?.details ?? null,
    })
  }
  return data
}

/** A fresh idempotency key for one deliberate action (create, submit, finalise). */
export function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `psa-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

// ---------- Catalogue and setup ----------
export const getCatalogFilters = ({ signal } = {}) => request('/catalog/filters', { signal })
export const countAvailable = (filters, { signal } = {}) =>
  request('/catalog/count', { method: 'POST', body: { filters }, signal })

// ---------- Dashboard ----------
export const getDashboard = ({ signal } = {}) => request('/dashboard', { signal })
export const getPapers = ({ signal } = {}) => request('/dashboard/papers', { signal })

// ---------- Vocabulary ----------
export const searchProducts = ({ q, formType, version, page = 1 }, { signal } = {}) =>
  request('/vocabulary/products', { query: { q, form_type: formType, version, page }, signal })
export const getProductsByIds = ({ ids, version }, { signal } = {}) =>
  request('/vocabulary/products', { query: { ids: ids.join(','), version }, signal })
export const getChoices = ({ kind, version }, { signal } = {}) =>
  request('/vocabulary/choices', { query: { kind, version }, signal })

// ---------- Sessions ----------
export const createSession = (payload) =>
  request('/sessions', { method: 'POST', body: { idempotency_key: newIdempotencyKey(), ...payload } })
export const getActiveSession = ({ signal } = {}) => request('/sessions/active', { signal })
export const getSession = (sessionId, { signal } = {}) =>
  request(`/sessions/${encodeURIComponent(sessionId)}`, { signal })
export const getPosition = (sessionId, position, { signal } = {}) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/positions/${position}`, { signal })
export const saveDraft = (sessionId, position, { response, revision, activeTimeMs = 0, itemVersionId }) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/positions/${position}/draft`, {
    method: 'PUT',
    body: { response, revision, active_time_ms: activeTimeMs, item_version_id: itemVersionId },
  })
export const setFlag = (sessionId, position, flagged) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/positions/${position}/flag`, {
    method: 'PUT',
    body: { flagged },
  })
export const submitPosition = (sessionId, position, { response, activeTimeMs = 0, itemVersionId, idempotencyKey }) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/positions/${position}/submit`, {
    method: 'POST',
    body: {
      response,
      active_time_ms: activeTimeMs,
      item_version_id: itemVersionId,
      idempotency_key: idempotencyKey || newIdempotencyKey(),
    },
  })
export const finaliseSession = (sessionId, { idempotencyKey } = {}) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/finalise`, {
    method: 'POST',
    body: { idempotency_key: idempotencyKey || newIdempotencyKey() },
  })
export const getResults = (sessionId, { signal } = {}) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/results`, { signal })
export const getReview = (sessionId, position, { signal } = {}) =>
  request(`/sessions/${encodeURIComponent(sessionId)}/positions/${position}/review`, { signal })

// ---------- Review queue and analytics ----------
export const getReviewQueue = ({ signal } = {}) => request('/review-queue', { signal })
export const setManualReview = (sessionId, position, include) =>
  request('/review-queue/manual', { method: 'PUT', body: { session_id: sessionId, position, include } })
export const getMyAnalytics = ({ view = 'latest' } = {}, { signal } = {}) =>
  request('/analytics/me', { query: { view }, signal })

// ---------- Reports and discussion ----------
export const reportProblem = (itemVersionId, { reason, details, sessionId, position }) =>
  request(`/item-versions/${encodeURIComponent(itemVersionId)}/reports`, {
    method: 'POST',
    body: { reason, details, session_id: sessionId, position },
  })
export const getComments = (itemVersionId, { cursor } = {}, { signal } = {}) =>
  request(`/item-versions/${encodeURIComponent(itemVersionId)}/comments`, { query: { cursor }, signal })
export const postComment = (itemVersionId, { body, parentId }) =>
  request(`/item-versions/${encodeURIComponent(itemVersionId)}/comments`, {
    method: 'POST',
    body: { body, parent_id: parentId },
  })
