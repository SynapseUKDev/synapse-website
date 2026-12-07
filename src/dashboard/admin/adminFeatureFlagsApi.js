import { authenticatedFetch } from '../../auth/token'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

async function parse(res) {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(
      body?.unknown_emails?.length
        ? `No account found for: ${body.unknown_emails.join(', ')}`
        : body?.error || `Request failed (${res.status})`
    )
    err.status = res.status
    err.body = body
    throw err
  }
  return body
}

/** GET /admin/feature-flags → { flags: [...] } (global admins only). */
export async function listFeatureFlags() {
  return parse(await authenticatedFetch(`${API_BASE}/admin/feature-flags`, { cache: 'no-store' }))
}

/** PUT /admin/feature-flags/:key. Omit allowlistEmails to keep the stored test accounts. */
export async function updateFeatureFlag(key, { state, allowlistEmails }) {
  const body = { state }
  if (allowlistEmails) body.allowlist_emails = allowlistEmails
  return parse(
    await authenticatedFetch(`${API_BASE}/admin/feature-flags/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  )
}
