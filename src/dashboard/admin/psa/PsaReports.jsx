import React, { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import * as api from './psaAdminApi'
import { TYPE_LABELS } from './editor/psaItemFormModel'
import PsaQuestionView from './PsaQuestionView'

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
  ['unresolved', 'Unresolved (open or reviewing)'],
  ['open', 'Open'],
  ['reviewing', 'Reviewing'],
  ['resolved_valid', 'Resolved — valid'],
  ['resolved_invalid', 'Dismissed — not valid'],
  ['duplicate', 'Dismissed — duplicate'],
]
const REASONS = {
  wrong_marking: 'Wrong marking',
  unsafe: 'Unsafe',
  outdated: 'Outdated',
  ambiguous: 'Ambiguous',
  poor_feedback: 'Poor feedback',
  typo: 'Typo',
  technical: 'Technical',
}
const ROLES = { learner: 'Learner', reviewer: 'Reviewer' }
const statusLabel = (s) => STATUSES.find(([k]) => k === s)?.[1] ?? s
const isOpen = (s) => s === 'open' || s === 'reviewing'
const visibility = (r) => (r.held ? '⛔ Hidden' : r.live ? 'Live' : 'Not live')
const PAGE_SIZE = 25

function Select({ label, value, onChange, options, all = 'All' }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * Reports (T174, spec 002): the queue with filters, then one report with the whole question, and
 * resolve, dismiss, re-open, edit and (for live questions) hide or restore. The open report is in the
 * address, so the editor can link back to it.
 */
export default function PsaReports() {
  const [params, setParams] = useSearchParams()
  const reportId = params.get('report')
  const [filters, setFilters] = useState({ status: 'unresolved', serious: '', reporter_role: '', section: '', import_batch: '', q: '' })
  const [page, setPage] = useState(1)
  const [imports, setImports] = useState([])
  const [data, setData] = useState(null)
  const [detail, setDetail] = useState(null)
  const [question, setQuestion] = useState(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  const setFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }))
    setPage(1)
  }

  const load = useCallback(async () => {
    try {
      setData(await api.listReports({ ...filters, q: filters.q.trim(), page, page_size: PAGE_SIZE }))
    } catch (e) {
      setError(e.message)
    }
  }, [filters, page])

  useEffect(() => {
    // A short wait, so typing a question number doesn't send a request for every key.
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  useEffect(() => {
    api
      .listImports({ page: 1 })
      .then((r) => setImports(r.batches || []))
      .catch(() => setImports([]))
  }, [])

  const show = useCallback((d) => {
    setDetail(d)
    setNote(d.report.resolution_note || '')
  }, [])

  useEffect(() => {
    setDetail(null)
    setQuestion(null)
    setMessage('')
    if (!reportId) return undefined
    let current = true
    setError('')
    api
      .getReport(reportId)
      .then(async (d) => {
        if (!current) return
        show(d)
        const q = await api.previewVersion(d.report.item_version_id, 'private').catch((e) => ({ error: e.message }))
        if (current) setQuestion(q)
      })
      .catch((e) => current && setError(e.message))
    return () => {
      current = false
    }
  }, [reportId, show])

  const open = (id) => setParams({ tab: 'psa', psa: 'reports', ...(id ? { report: id } : {}) })

  const act = async (kind, fn, done) => {
    setBusy(kind)
    setError('')
    setMessage('')
    try {
      await fn()
      setMessage(done)
      const [fresh] = await Promise.all([api.getReport(reportId), load()])
      show(fresh)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }
  const setStatus = (status, done) => act(status, () => api.updateReport(reportId, { status, resolution_note: note.trim() }), done)

  const r = detail?.report
  const pages = Math.max(1, Math.ceil((data?.total || 0) / PAGE_SIZE))
  const button = (kind, text, onClick, style = '') => (
    <button type="button" className={`admin-btn-issue ${style}`.trim()} disabled={!!busy} onClick={onClick}>
      {busy === kind ? 'Saving…' : text}
    </button>
  )
  const GHOST = 'admin-btn-issue--ghost'

  return (
    <div className="admin-card psa-ed-section">
      <h2 className="admin-issue-list__title">Reports</h2>
      <div className="psa-ed-grid">
        <Select label="Status" value={filters.status} onChange={(v) => setFilter('status', v)} options={STATUSES} />
        <Select
          label="Seriousness"
          value={filters.serious}
          onChange={(v) => setFilter('serious', v)}
          options={[
            ['true', 'Serious only'],
            ['false', 'Routine only'],
          ]}
        />
        <Select
          label="Reported by"
          all="Anyone"
          value={filters.reporter_role}
          onChange={(v) => setFilter('reporter_role', v)}
          options={[
            ['reviewer', 'Reviewers'],
            ['learner', 'Learners'],
          ]}
        />
        <Select label="Section" value={filters.section} onChange={(v) => setFilter('section', v)} options={Object.entries(TYPE_LABELS)} />
        <Select
          label="Import"
          value={filters.import_batch}
          onChange={(v) => setFilter('import_batch', v)}
          options={imports.map((b) => [b.id, `${b.run_id || b.filename || b.id.slice(0, 8)} · ${when(b.created_at)}`])}
        />
        <label>
          Question number
          <input
            value={filters.q}
            maxLength={40}
            placeholder="CAL-0012"
            onChange={(e) => setFilter('q', e.target.value.replace(/[^A-Za-z0-9-]/g, ''))}
          />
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
              <th scope="col">Question</th>
              <th scope="col">Section</th>
              <th scope="col">Reason</th>
              <th scope="col">Reported by</th>
              <th scope="col">Status</th>
              <th scope="col">Changed since reported</th>
              <th scope="col">Visibility</th>
              <th scope="col">Reported</th>
              <th scope="col">
                <span className="psa-sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(data?.reports || []).map((x) => (
              <tr key={x.id} aria-current={reportId === x.id ? 'true' : undefined}>
                <th scope="row">{x.external_id ?? x.item_id}</th>
                <td>{TYPE_LABELS[x.item_type] ?? x.item_type}</td>
                <td>
                  {REASONS[x.reason] ?? x.reason}
                  {x.is_serious ? <span className="psa-gov-tag"> · serious</span> : null}
                  {x.pre_release ? <span className="psa-gov-tag"> · before results</span> : null}
                </td>
                <td>
                  {x.reporter.name} <span className="psa-gov-tag">· {ROLES[x.reporter.role]}</span>
                </td>
                <td>{statusLabel(x.status)}</td>
                <td>{x.changed_since_reported ? 'Yes' : 'No'}</td>
                <td>{visibility(x)}</td>
                <td>{when(x.created_at)}</td>
                <td>
                  <button
                    type="button"
                    className={`admin-btn-issue ${GHOST}`}
                    aria-label={`Open report on ${x.external_id ?? 'question'}`}
                    onClick={() => open(x.id)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {data && !data.reports?.length ? (
              <tr>
                <td colSpan={9} className="admin__muted">
                  No reports match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {data ? (
        <div className="psa-ed-rowactions">
          <span className="admin__muted">{data.total} report(s).</span>
          {pages > 1 ? (
            <>
              <button type="button" className={`admin-btn-issue ${GHOST}`} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous page
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button type="button" className={`admin-btn-issue ${GHOST}`} disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Next page
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {r ? (
        <section className="psa-gov-panel" aria-labelledby="psa-report-detail">
          <h3 id="psa-report-detail">
            {r.external_id} — {REASONS[r.reason] ?? r.reason}
            {r.is_serious ? ' (serious)' : ''}
          </h3>
          <p>{r.details ? `“${r.details}”` : <span className="admin__muted">No details given.</span>}</p>
          <p className="admin__muted">
            {statusLabel(r.status)}
            {r.resolved_by ? ` by ${r.resolved_by}, ${when(r.resolved_at)}` : ''} · reported by {r.reporter.name} (
            {ROLES[r.reporter.role]?.toLowerCase()}) · {visibility(r)} · {r.serious_count} person(s) reported it as serious ·{' '}
            {detail.usage.attempts} attempt(s)
          </p>
          {r.changed_since_reported ? (
            <p className="admin-alert">This question has changed since it was reported. Check whether the problem is still there.</p>
          ) : null}

          {!question ? <p className="admin__muted">Loading question…</p> : null}
          {question?.error ? <p className="admin-alert">{question.error}</p> : null}
          {question && !question.error ? <PsaQuestionView question={question} /> : null}

          <label htmlFor="psa-report-note">Note (optional)</label>
          <textarea id="psa-report-note" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="psa-ed-rowactions">
            <Link className="admin-btn-issue" to={`/dashboard/admin/psa/items/${r.item_id}?v=${r.latest_version_id}&report=${r.id}`}>
              Edit question
            </Link>
            {isOpen(r.status) ? (
              <>
                {r.status === 'open' ? button('reviewing', 'Start reviewing', () => setStatus('reviewing', 'Marked as being reviewed.'), GHOST) : null}
                {button('resolved_valid', 'Resolve as valid', () => setStatus('resolved_valid', 'Report resolved.'))}
                {button('resolved_invalid', 'Dismiss: not valid', () => setStatus('resolved_invalid', 'Report dismissed.'), GHOST)}
                {button('duplicate', 'Dismiss: duplicate', () => setStatus('duplicate', 'Report dismissed as a duplicate.'), GHOST)}
              </>
            ) : (
              button('open', 'Re-open', () => setStatus('open', 'Report re-opened.'))
            )}
            {button('note', 'Save note', () => act('note', () => api.updateReport(r.id, { resolution_note: note.trim() }), 'Note saved.'), GHOST)}
            {isOpen(r.status) && !r.is_serious
              ? button(
                  'escalate',
                  'Mark as serious',
                  () =>
                    act(
                      'escalate',
                      () => api.updateReport(r.id, { status: 'reviewing', escalate_serious: true }),
                      'Marked as serious.'
                    ),
                  GHOST
                )
              : null}
          </div>

          {r.live ? (
            <div className="psa-ed-rowactions">
              {r.held
                ? button('restore', 'Restore question', () => {
                    if (!window.confirm('Show this question to learners again?')) return
                    act('restore', () => api.restoreVersion(r.item_version_id), 'Question restored for learners.')
                  })
                : button(
                    'quarantine',
                    'Hide from learners',
                    () => {
                      if (!window.confirm('Hide this question from all learners now?')) return
                      act('quarantine', () => api.quarantineVersion(r.item_version_id), 'Question hidden from learners.')
                    },
                    'admin-btn-issue--danger'
                  )}
            </div>
          ) : null}

          <h4>Report history for this question</h4>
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
