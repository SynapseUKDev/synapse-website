import { authenticatedFetch } from '../../../auth/token'

/** PSA admin API client (T147, contracts/psa-admin-api.md). Errors carry code, status and details. */

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

export class PsaAdminApiError extends Error {
  constructor({ status, code, message, details = null }) {
    super(message || code || 'Request failed')
    this.name = 'PsaAdminApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function adminPsaUrl(path, query) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const s = params.toString()
  return `${API_BASE}/admin/psa${path}${s ? `?${s}` : ''}`
}

async function request(path, { method = 'GET', body, query, form } = {}) {
  let res
  try {
    res = await authenticatedFetch(adminPsaUrl(path, query), {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
  } catch {
    throw new PsaAdminApiError({ status: 0, code: 'NETWORK', message: 'You appear to be offline. Nothing was saved.' })
  }
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    throw new PsaAdminApiError({
      status: res.status,
      code: typeof data?.error === 'string' ? data.error : 'UNKNOWN',
      message: typeof data?.message === 'string' ? data.message : res.status === 403 ? 'You need PSA admin access.' : 'Request failed',
      details: data?.details ?? null,
    })
  }
  return data
}

// Items
export const listItems = (filters) => request('/items', { query: filters })
export const getItem = (itemId) => request(`/items/${encodeURIComponent(itemId)}`)
export const nextExternalId = (type) => request('/items/next-external-id', { query: { type } })
export const createItem = (record) => request('/items', { method: 'POST', body: { record } })
export const openDraft = (itemId) => request(`/items/${encodeURIComponent(itemId)}/draft`, { method: 'POST', body: {} })
export const retireItem = (itemId) => request(`/items/${encodeURIComponent(itemId)}/retire`, { method: 'POST', body: {} })

// Versions
export const getVersion = (versionId) => request(`/item-versions/${encodeURIComponent(versionId)}`)
export const saveVersion = (versionId, expectedRevision, record) =>
  request(`/item-versions/${encodeURIComponent(versionId)}`, { method: 'PUT', body: { expected_revision: expectedRevision, record } })
export const validateVersion = (versionId, record) =>
  request(`/item-versions/${encodeURIComponent(versionId || 'new')}/validate`, { method: 'POST', body: record ? { record } : {} })
export const deleteVersion = (versionId) => request(`/item-versions/${encodeURIComponent(versionId)}`, { method: 'DELETE' })
export const previewVersion = (versionId, view = 'candidate') =>
  request(`/item-versions/${encodeURIComponent(versionId)}/preview`, { query: { view } })
export const scorePreview = (versionId, response, record) =>
  request(`/item-versions/${encodeURIComponent(versionId || 'new')}/score-preview`, { method: 'POST', body: { response, record } })
export const publishVersion = (versionId, { releaseNote, regrade = 'none' }) =>
  request(`/item-versions/${encodeURIComponent(versionId)}/publish`, { method: 'POST', body: { release_note: releaseNote, regrade } })

// Assets
export function uploadAsset(versionId, file, { altText, credit, assetType = 'image' }) {
  const form = new FormData()
  form.append('file', file)
  form.append('alt_text', altText)
  if (credit) form.append('credit', credit)
  form.append('asset_type', assetType)
  return request(`/item-versions/${encodeURIComponent(versionId)}/assets`, { method: 'POST', form })
}
export const updateAssets = (versionId, expectedRevision, assets) =>
  request(`/item-versions/${encodeURIComponent(versionId)}/assets`, { method: 'PATCH', body: { expected_revision: expectedRevision, assets } })

// Imports
export function uploadImport(itemsFile, manifestFile, { dryRun }) {
  const form = new FormData()
  form.append('items', itemsFile)
  if (manifestFile) form.append('manifest', manifestFile)
  return request('/imports', { method: 'POST', form, query: { dry_run: dryRun ? 'true' : undefined } })
}
export const listImports = (query) => request('/imports', { query })
export const getImport = (batchId) => request(`/imports/${encodeURIComponent(batchId)}`)
export const undoImport = (batchId, reason) => request(`/imports/${encodeURIComponent(batchId)}/undo`, { method: 'POST', body: { reason } })

// Pickers
export const searchVocab = ({ kind, q, version }) => request('/vocabulary/search', { query: { kind, q, version } })
export const searchAnchors = (q) => request('/textbook-anchors', { query: { q } })
