import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from './psaAdminApi'

function when(v) {
  if (!v) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(v))
  } catch {
    return ''
  }
}

const STATUSES = [
  ['open', 'Open'],
  ['reviewing', 'Reviewing'],
  ['resolved_valid', 'Resolved — valid'],
  ['resolved_invalid', 'Resolved — not valid'],
  ['duplicate', 'Duplicate'],
]
const REASONS = {
  wrong_marking: 'Wrong marking',
  unsafe: 'Unsafe',
  outdated: 'Outdated',
  ambiguous: 'Ambiguous',
  typo: 'Typo',
  technical: 'Technical',
}
const statusLabel = (s) => STATUSES.find(([k]) => k === s)?.[1] ?? s

/**
 * Reports (T174): the queue (filter by status and seriousness), the detail with the candidate and
 * private views, report history and usage, then resolve with a note, escalate, quarantine or restore.
 */
export default function PsaReports() {
  const [filters, setFilters] = useState({ status: 'open', serious: '' })
  const [data, setData] = useState(null)
  const [detail, setDetail] = useState(null)
  const [view, setView] = useState('candidate')
  const [preview, setPreview] = useState(null)
  const [status, setStatus] = useState('reviewing')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      setData(
        await api.listReports({
          status: filters.status || undefined,
          serious: filters.serious || undefined,
          page: 1,
        })
      )
    } catch (e) {
      setError(e.message)
    }
  }, [filters])

  useEffect(() => {
    load()
  }, [load])

  const loadPreview = useCallback(async (versionId, v) => {
    try {
      setPreview(await api.previewVersion(versionId, v))
    } catch (e) {
      setPreview({ error: e.message })
    }
  }, [])

  const open = async (id) => {
    setError('')
    setMessage('')
    try {
      const d = await api.getReport(id)
      setDetail(d)
      setStatus(d.report.status === 'open' ? 'reviewing' : d.report.status)
      setNote(d.report.resolution_note || '')
      setView('candidate')
      loadPreview(d.report.item_version_id, 'candidate')
    } catch (e) {
      setError(e.message)
    }
  }

  const act = async (kind, fn, done) => {
    setBusy(kind)
    setError('')
    setMessage('')
    try {
      await fn()
      setMessage(done)
      await load()
      if (detail) await open(detail.report.id)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const r = detail?.report
  return (
    <div className="admin-card psa-ed-section">
      <h2 className="admin-issue-list__title">Reports</h2>
      <div className="psa-ed-grid">
        <label>
          Status
          <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">All</option>
            {STATUSES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seriousness
          <select value={filters.serious} onChange={(e) => setFilters((f) => ({ ...f, serious: e.target.value }))}>
            <option value="">All</option>
            <option value="true">Serious only</option>
            <option value="false">Routine only</option>
          </select>
        </label>
      </div>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}

      <div className="psa-ed-tablewrap">
        <table className="psa-ed-table">
          <caption className="psa-sr-only">Report queue</caption>
          <thead>
            <tr>
              <th scope="col">Reported</th>
              <th scope="col">Item</th>
              <th scope="col">Reason</th>
              <th scope="col">Serious reporters</th>
              <th scope="col">Visibility</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="psa-sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(data?.reports || []).map((x) => (
              <tr key={x.id} aria-current={r?.id === x.id ? 'true' : undefined}>
                <td>{when(x.created_at)}</td>
                <th scope="row">{x.external_id ?? x.item_id}</th>
                <td>
                  {REASONS[x.reason] ?? x.reason}
                  {x.is_serious ? <span className="psa-gov-tag"> · serious</span> : null}
                  {x.pre_release ? <span className="psa-gov-tag"> · before results</span> : null}
                </td>
                <td>{x.serious_count}</td>
                <td>{x.held ? '⛔ Withdrawn' : 'Visible'}</td>
                <td>{statusLabel(x.status)}</td>
                <td>
                  <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => open(x.id)}>
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {data && !data.reports?.length ? (
              <tr>
                <td colSpan={7} className="admin__muted">
                  No reports match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {data ? <p className="admin__muted">{data.total} report(s).</p> : null}

      {r ? (
        <section className="psa-gov-panel" aria-labelledby="psa-report-detail">
          <h3 id="psa-report-detail">
            {r.external_id} — {REASONS[r.reason] ?? r.reason}
            {r.is_serious ? ' (serious)' : ''}
          </h3>
          <p>{r.details ? `“${r.details}”` : <span className="admin__muted">No details given.</span>}</p>
          <p className="admin__muted">
            {statusLabel(r.status)} · {r.serious_count} distinct serious reporter(s) · {r.held ? 'withdrawn for everyone' : 'visible'} ·{' '}
            {detail.usage.attempts} attempt(s) on this item · <Link to={`/dashboard/admin/psa/items/${r.item_id}`}>Open in editor</Link>
          </p>

          <div className="admin-subtabs" role="tablist" aria-label="Item view">
            {[
              ['candidate', 'What learners see'],
              ['private', 'Mark scheme and feedback'],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={view === k}
                className={view === k ? 'is-active' : ''}
                onClick={() => {
                  setView(k)
                  loadPreview(r.item_version_id, k)
                }}
              >
                {l}
              </button>
            ))}
          </div>
          {preview?.error ? <p className="admin-alert">{preview.error}</p> : null}
          {preview && !preview.error ? (
            <div className="psa-gov-preview">
              {preview.candidate_content?.lead_in ? <p>{preview.candidate_content.lead_in}</p> : null}
              {Array.isArray(preview.candidate_content?.options) ? (
                <ol type="A">
                  {preview.candidate_content.options.map((o) => (
                    <li key={o.option_id}>{o.text}</li>
                  ))}
                </ol>
              ) : null}
              {view === 'private' ? (
                <>
                  <h4>Mark scheme</h4>
                  <pre>{JSON.stringify(preview.mark_scheme, null, 2)}</pre>
                  <h4>Feedback</h4>
                  <pre>{JSON.stringify(preview.feedback, null, 2)}</pre>
                </>
              ) : null}
            </div>
          ) : null}

          <fieldset className="psa-ed-fieldset">
            <legend>Resolve</legend>
            <label htmlFor="psa-report-status">Status</label>
            <select id="psa-report-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.filter(([k]) => k !== 'open').map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <label htmlFor="psa-report-note">Note (optional)</label>
            <textarea id="psa-report-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="psa-ed-rowactions">
              <button
                type="button"
                className="admin-btn-issue"
                disabled={busy === 'save'}
                onClick={() =>
                  act(
                    'save',
                    () =>
                      api.updateReport(r.id, {
                        status,
                        resolution_note: note.trim(),
                      }),
                    'Report updated.'
                  )
                }
              >
                Save
              </button>
              {!r.is_serious ? (
                <button
                  type="button"
                  className="admin-btn-issue admin-btn-issue--ghost"
                  disabled={busy === 'escalate'}
                  onClick={() =>
                    act(
                      'escalate',
                      () =>
                        api.updateReport(r.id, {
                          status: 'reviewing',
                          escalate_serious: true,
                        }),
                      'Escalated to serious; the auto-hide count was re-run.'
                    )
                  }
                >
                  Escalate to serious
                </button>
              ) : null}
            </div>
          </fieldset>

          <div className="psa-ed-rowactions">
            {r.held ? (
              <button
                type="button"
                className="admin-btn-issue"
                disabled={busy === 'restore'}
                onClick={() => {
                  if (!window.confirm('Show this question to learners again?')) return
                  act('restore', () => api.restoreVersion(r.item_version_id), 'Question restored for learners.')
                }}
              >
                {busy === 'restore' ? 'Restoring…' : 'Restore question'}
              </button>
            ) : (
              <button
                type="button"
                className="admin-btn-issue admin-btn-issue--danger"
                disabled={busy === 'quarantine'}
                onClick={() => {
                  if (!window.confirm('Hide this question from all learners now?')) return
                  act('quarantine', () => api.quarantineVersion(r.item_version_id), 'Question hidden from learners.')
                }}
              >
                {busy === 'quarantine' ? 'Hiding…' : 'Hide from learners'}
              </button>
            )}
          </div>

          <h4>Report history for this item</h4>
          <ul className="psa-gov-history">
            {detail.history.map((h) => (
              <li key={h.id}>
                {when(h.created_at)} · {REASONS[h.reason] ?? h.reason}
                {h.is_serious ? ' (serious)' : ''} · {statusLabel(h.status)}
                {h.resolution_note ? ` — ${h.resolution_note}` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
