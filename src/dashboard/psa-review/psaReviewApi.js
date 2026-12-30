import { authenticatedFetch } from '../../auth/token'
import { PSA_ERROR, PsaApiError } from '../psa/psaApi'

/**
 * PSA reviewer API client (specs/002-psa-question-generation, contracts/reviewer-api.md). These
 * routes work whatever the psa feature switch says, and only for accounts with the reviewer role.
 */

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

async function request(path, { method = 'GET', body, query, signal, area = '/reviewer/psa' } = {}) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  const search = params.toString()
  let response
  try {
    response = await authenticatedFetch(`${API_BASE}${area}${path}${search ? `?${search}` : ''}`, {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw new PsaApiError({ status: 0, code: PSA_ERROR.NETWORK, message: 'You appear to be offline.' })
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new PsaApiError({
      status: response.status,
      code: typeof data?.error === 'string' ? data.error : PSA_ERROR.UNKNOWN,
      message: typeof data?.message === 'string' ? data.message : 'Something went wrong. Try again.',
      details: data?.details ?? null,
    })
  }
  return data
}

const version = (id) => `/item-versions/${encodeURIComponent(id)}`

export const listBatches = ({ signal } = {}) => request('/batches', { signal })
export const listItems = (query, { signal } = {}) => request('/items', { query, signal })
/** `filters` decide which questions count as the previous and next ones. */
export const getQuestion = (id, filters, { signal } = {}) => request(version(id), { query: filters, signal })
export const scoreAnswer = (id, { response, editRevision }) =>
  request(`${version(id)}/score`, { method: 'POST', body: { response, edit_revision: editRevision } })
export const markChecked = (id, editRevision) => request(`${version(id)}/check`, { method: 'PUT', body: { edit_revision: editRevision } })
export const undoCheck = (id) => request(`${version(id)}/check`, { method: 'DELETE' })
export const reportProblem = (id, { reason, details, editRevision }) =>
  request(`${version(id)}/reports`, { method: 'POST', body: { reason, details, edit_revision: editRevision } })

// Highlight comments use the routes shared with the other content types.
const COMMENTS = '/reviewer/comments'
export const listComments = (id, { signal } = {}) =>
  request('', { area: COMMENTS, query: { content_type: 'psa_question', content_id: id }, signal })
export const addComment = (id, comment) =>
  request('', { area: COMMENTS, method: 'POST', body: { ...comment, content_type: 'psa_question', content_id: id } })
export const deleteComment = (commentId) => request(`/${encodeURIComponent(commentId)}`, { area: COMMENTS, method: 'DELETE' })

export const vocabularyProducts = (query, { signal } = {}) => request('/vocabulary/products', { query, signal })
export const vocabularyChoices = (query, { signal } = {}) => request('/vocabulary/choices', { query, signal })
