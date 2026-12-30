import React, { useCallback, useEffect, useRef, useState } from 'react'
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

const STATUS_LABEL = {
  draft: 'Draft',
  validated: 'Validated',
  active: 'Live',
  rolled_back: 'Rolled back',
}
const label = (s) => String(s).replace(/_/g, ' ')

/** Pass/fail shown as a word and a symbol, never colour alone (FR-073). */
function Check({ ok }) {
  return <span className={ok ? 'psa-gov-ok' : 'psa-gov-bad'}>{ok ? '✓ Met' : '✗ Short'}</span>
}

function CoverageReport({ report }) {
  if (!report) return null
  return (
    <div className="psa-gov-report">
      <p role="status">
        <strong>{report.passed ? 'Every Appendix D rule is met.' : `${report.gaps?.length ?? 0} gap(s) to fix before launch.`}</strong>{' '}
        {report.totals.items} items · {report.totals.marks} marks (needs exactly 300 and 1,000). Checked {when(report.checked_at)}.
      </p>
      <div className="psa-gov-cols">
        <table className="psa-ed-table">
          <caption>Sections</caption>
          <thead>
            <tr>
              <th scope="col">Section</th>
              <th scope="col">Items</th>
              <th scope="col">Target</th>
              <th scope="col">Marks</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.sections.map((s) => (
              <tr key={s.code}>
                <th scope="row">{s.code}</th>
                <td>{s.count}</td>
                <td>{s.target}</td>
                <td>{s.marks}</td>
                <td>
                  <Check ok={s.ok} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="psa-ed-table">
          <caption>Setting floors</caption>
          <thead>
            <tr>
              <th scope="col">Setting</th>
              <th scope="col">Items</th>
              <th scope="col">Floor</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.settings.map((s) => (
              <tr key={s.setting}>
                <th scope="row">{label(s.setting)}</th>
                <td>{s.count}</td>
                <td>≥ {s.floor}</td>
                <td>
                  <Check ok={s.ok} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="psa-ed-table">
          <caption>High-risk groups (substantive only)</caption>
          <thead>
            <tr>
              <th scope="col">Group</th>
              <th scope="col">Items</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.high_risk.map((h) => (
              <tr key={h.group}>
                <th scope="row">{label(h.group)}</th>
                <td>
                  {h.count} / ≥ {h.min}
                </td>
                <td>
                  <Check ok={h.ok} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="psa-gov-facts">
        <li>
          ADR subtypes: {report.adr_subtypes.map((a) => `${a.subtype} ${a.count}/${a.target}`).join(' · ')}{' '}
          <Check ok={report.adr_subtypes.every((a) => a.ok)} />
        </li>
        <li>
          Prescription forms: {report.pws_forms.map((f) => `${label(f.form)} ${f.count}`).join(' · ')}{' '}
          <Check ok={report.pws_forms.every((f) => f.ok)} />
        </li>
        <li>
          Calculation families: {report.cal_families.map((f) => `${label(f.family)} ${f.count}`).join(' · ')}{' '}
          <Check ok={report.cal_families.every((f) => f.ok)} />
        </li>
        <li>
          REV chart rows: {report.rev_rows.total} / ≥ {report.rev_rows.min} <Check ok={report.rev_rows.ok} />
        </li>
        <li>
          References, feedback and textbook links on every item <Check ok={report.completeness.ok} />
        </li>
        <li>
          Every item flagged as original content <Check ok={report.original_content.ok} />
        </li>
        {report.version_problems?.length ? (
          <li>
            Versions that changed since the batch was made:{' '}
            {report.version_problems.map((p) => `${p.external_id ?? p.item_version_id} (${label(p.problem)})`).join(', ')}{' '}
            <Check ok={false} />
          </li>
        ) : null}
      </ul>
      {report.gaps?.length ? (
        <>
          <h4>Gap list</h4>
          <table className="psa-ed-table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Where</th>
                <th scope="col">Have</th>
                <th scope="col">Need</th>
              </tr>
            </thead>
            <tbody>
              {report.gaps.map((g, i) => (
                <tr key={`${g.rule}-${g.key}-${i}`}>
                  <th scope="row">{label(g.rule)}</th>
                  <td>{g.key}</td>
                  <td>{g.have}</td>
                  <td>{g.need}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </div>
  )
}

const NONE = { unchecked: [], reported: [] }

/** Questions nobody has checked, or with open reports, each linked to the editor. */
function ReviewLists({ lists }) {
  return [
    ['unchecked', 'not checked by a reviewer'],
    ['reported', 'with open reports'],
  ].map(([k, words]) =>
    lists[k].length ? (
      <details key={k}>
        <summary>
          {lists[k].length} question(s) {words}
        </summary>
        <ul className="psa-gov-facts">
          {lists[k].map((x) => (
            <li key={x.item_version_id}>
              <Link to={`/dashboard/admin/psa/items/${x.item_id}?v=${x.item_version_id}`}>{x.external_id}</Link>
              {x.open_reports ? ` · ${x.open_reports} report(s)` : ''}
            </li>
          ))}
        </ul>
      </details>
    ) : null
  )
}

/**
 * Launch (T173): make a batch from an import (or from Items → "Add to launch batch"), Validate it
 * against Appendix D (gaps are a warning, not a block), then Activate or roll back. Unchecked and
 * reported questions are listed first, and activating them needs a second click (spec 002).
 */
export default function PsaLaunch() {
  const [data, setData] = useState(null)
  const [imports, setImports] = useState([])
  const [selected, setSelected] = useState(null)
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [name, setName] = useState('')
  const [fromImport, setFromImport] = useState('')
  const [liveCoverage, setLiveCoverage] = useState(null)
  const [warning, setWarning] = useState(null)
  const warningRef = useRef(null)

  const load = useCallback(async () => {
    try {
      setData(await api.listLaunchBatches())
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    load()
    api
      .listImports({ page: 1 })
      .then((r) => setImports(r.batches || []))
      .catch(() => setImports([]))
  }, [load])

  useEffect(() => {
    if (warning) warningRef.current?.focus()
  }, [warning])

  const open = async (id) => {
    setError('')
    setWarning(null)
    try {
      const b = await api.getLaunchBatch(id)
      setSelected(b)
      setReport(b.coverage_report)
    } catch (e) {
      setError(e.message)
    }
  }

  const act = async (kind, fn) => {
    setBusy(kind)
    setError('')
    try {
      await fn()
    } catch (e) {
      const offenders = e.details?.offenders || e.details?.problems
      setError(
        offenders
          ? `${e.message} ${offenders.map((o) => `${o.external_id ?? o.item_version_id}: ${label(o.problem)}`).join('; ')}`
          : e.message
      )
    } finally {
      setBusy('')
    }
  }

  const create = () =>
    act('create', async () => {
      const b = await api.createLaunchBatch({
        name: name.trim(),
        fromImportBatchId: fromImport,
      })
      setName('')
      setFromImport('')
      await load()
      await open(b.id)
    })

  const validate = () =>
    act('validate', async () => {
      const out = await api.validateLaunchBatch(selected.id)
      setReport(out.coverage_report)
      await load()
      await open(selected.id)
    })

  const pending = selected?.status === 'draft' || selected?.status === 'validated'
  const lists = pending ? { ...NONE, ...selected.review_summary } : NONE

  // `shown` is what the admin was warned about. The server refuses if anything else has come up since.
  const goLive = (shown) =>
    act('activate', async () => {
      const ids = (list) => list.map((x) => x.item_version_id)
      try {
        await api.activateLaunchBatch(selected.id, { unchecked: ids(shown.unchecked), reported: ids(shown.reported) })
      } catch (e) {
        if (e.code !== 'REVIEW_WARNING') throw e
        const now = { ...NONE, ...e.details }
        setSelected((s) => ({ ...s, review_summary: now }))
        setWarning(now)
        return
      }
      await load()
      await open(selected.id)
    })

  const activate = () => {
    if (lists.unchecked.length || lists.reported.length) {
      setWarning(lists)
      return
    }
    const n = selected.item_version_ids.length
    const gaps = selected.coverage_passed ? '' : ' Coverage has not passed, so some exam areas may be thin.'
    if (!window.confirm(`Make ${n} question(s) in "${selected.name}" live for learners now?${gaps}`)) return
    goLive(NONE)
  }

  const rollback = () => {
    if (!window.confirm(`Take every question in "${selected.name}" out of the bank? Learners' past attempts are kept.`)) return
    act('rollback', async () => {
      await api.rollbackLaunchBatch(selected.id)
      await load()
      await open(selected.id)
    })
  }

  return (
    <div className="admin-card psa-ed-section">
      <div className="psa-ed-header">
        <h2 className="admin-issue-list__title">Launch batches</h2>
        <button
          type="button"
          className="admin-btn-issue admin-btn-issue--ghost"
          disabled={busy === 'coverage'}
          onClick={() =>
            act('coverage', async () => {
              setLiveCoverage((await api.getCoverage('current')).coverage_report)
            })
          }
        >
          {busy === 'coverage' ? 'Checking…' : 'Live bank coverage'}
        </button>
      </div>
      <p className="admin__muted">
        A batch is a fixed list of passing drafts. Validate checks the Appendix D rules; Activate makes every version live at once, or none.
        Rolling back takes them out of the bank and keeps every attempt.
      </p>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}

      {liveCoverage ? (
        <section aria-label="Live bank coverage" className="psa-gov-panel">
          <h3>Live bank coverage</h3>
          <CoverageReport report={liveCoverage} />
        </section>
      ) : null}

      <section className="psa-gov-panel" aria-label="New batch">
        <h3>New batch from an import</h3>
        <div className="psa-ed-grid">
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder="Launch 2027-01" />
          </label>
          <label>
            Import
            <select value={fromImport} onChange={(e) => setFromImport(e.target.value)}>
              <option value="">Choose an import…</option>
              {imports.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.filename || b.run_id || b.id.slice(0, 8)} · {b.created_count ?? 0} created · {when(b.created_at)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="admin__muted">To pick individual drafts, select them in Items and choose “Add to launch batch”.</p>
        <button type="button" className="admin-btn-issue" disabled={!name.trim() || !fromImport || busy === 'create'} onClick={create}>
          {busy === 'create' ? 'Creating…' : 'Create batch'}
        </button>
      </section>

      <div className="psa-ed-tablewrap">
        <table className="psa-ed-table">
          <caption className="psa-sr-only">Launch batches</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Status</th>
              <th scope="col">Items</th>
              <th scope="col">Coverage</th>
              <th scope="col">Unchecked / reported at launch</th>
              <th scope="col">Created</th>
              <th scope="col">Activated</th>
              <th scope="col">
                <span className="psa-sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(data?.batches || []).map((b) => (
              <tr key={b.id} aria-current={selected?.id === b.id ? 'true' : undefined}>
                <th scope="row">{b.name}</th>
                <td>{STATUS_LABEL[b.status] ?? b.status}</td>
                <td>{b.item_count}</td>
                <td>{b.coverage_passed ? '✓ Passed' : b.gap_count === null ? 'Not validated' : `✗ ${b.gap_count} gap(s)`}</td>
                <td>{b.review_counts ? `${b.review_counts.unchecked} / ${b.review_counts.reported}` : '—'}</td>
                <td>{when(b.created_at)}</td>
                <td>{when(b.activated_at)}</td>
                <td>
                  <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => open(b.id)}>
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {data && !data.batches?.length ? (
              <tr>
                <td colSpan={8} className="admin__muted">
                  No launch batches yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selected ? (
        <section className="psa-gov-panel" aria-labelledby="psa-launch-selected">
          <h3 id="psa-launch-selected">
            {selected.name} — {STATUS_LABEL[selected.status] ?? selected.status}
          </h3>
          <p className="admin__muted">
            {selected.item_version_ids.length} versions.
            {selected.allow_partial ? ' Activated before coverage passed.' : ''}
          </p>
          {selected.status === 'draft' || selected.status === 'validated' ? (
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={busy === 'validate'} onClick={validate}>
              {busy === 'validate' ? 'Checking…' : 'Check coverage'}
            </button>
          ) : null}
          <CoverageReport report={report} />

          <h4>Review</h4>
          {pending ? (
            lists.unchecked.length || lists.reported.length ? (
              <ReviewLists lists={lists} />
            ) : (
              <p>Every question has been checked and none has an open report.</p>
            )
          ) : selected.review_summary ? (
            <p>
              When this went live: {selected.review_summary.unchecked_count} unchecked, {selected.review_summary.reported_count} with open
              reports.
            </p>
          ) : (
            <p className="admin__muted">No review record.</p>
          )}
          {warning ? (
            <div className="admin-alert" role="alertdialog" aria-labelledby="psa-launch-warning" tabIndex={-1} ref={warningRef}>
              <p id="psa-launch-warning">
                {warning.unchecked.length} question(s) have not been checked and {warning.reported.length} have open reports. They will go
                live for learners with the rest.
                {selected.coverage_passed ? '' : ' Coverage has not passed, so some exam areas may be thin.'}
              </p>
              <div className="psa-ed-rowactions">
                <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => setWarning(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="admin-btn-issue admin-btn-issue--danger"
                  disabled={busy === 'activate'}
                  onClick={() => goLive(warning)}
                >
                  {busy === 'activate' ? 'Activating…' : 'Activate anyway'}
                </button>
              </div>
            </div>
          ) : null}

          <div className="psa-ed-rowactions">
            {pending && !warning ? (
              <button type="button" className="admin-btn-issue" disabled={busy === 'activate'} onClick={activate}>
                {busy === 'activate' ? 'Activating…' : 'Activate'}
              </button>
            ) : null}
            {selected.status === 'active' ? (
              <button type="button" className="admin-btn-issue admin-btn-issue--danger" disabled={busy === 'rollback'} onClick={rollback}>
                {busy === 'rollback' ? 'Rolling back…' : 'Roll back batch'}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  )
}
