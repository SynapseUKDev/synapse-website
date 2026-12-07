import React, { useCallback, useEffect, useState } from 'react'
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

const FIELDS = ['product', 'dose', 'route', 'frequency', 'duration', 'volume', 'rate']
const OUTCOMES = ['correct', 'acceptable', 'incorrect', 'dangerous', 'ineffective']
const TUPLE_LABEL = {
  product_id: 'Product',
  dose_choice_id: 'Dose',
  route_id: 'Route',
  frequency_id: 'Frequency',
  duration_choice_id: 'Duration',
  volume: 'Volume',
  rate: 'Rate',
}

const blank = () => ({
  drug_marks: 0,
  raw_dosage_marks: 0,
  dangerous: false,
  field_outcomes: {},
  explanation: '',
  scope_note: '',
})

/** Marks preview, the same rule as pws_v1: dosage = min(raw, drug), dangerous → raw 0. */
function total(r) {
  const raw = r.dangerous ? 0 : r.raw_dosage_marks
  return r.drug_marks + Math.min(raw, r.drug_marks)
}

/**
 * Adjudication (T175): unassessed prescriptions, one case per version and answer, with how many
 * attempts are waiting. A ruling scores every matching attempt at once and records who ruled.
 */
export default function PsaAdjudication() {
  const [status, setStatus] = useState('open')
  const [rows, setRows] = useState(null)
  const [selected, setSelected] = useState(null)
  const [ruling, setRuling] = useState(blank)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setRows((await api.listAdjudications(status)).adjudications || [])
    } catch (e) {
      setError(e.message)
    }
  }, [status])

  useEffect(() => {
    load()
  }, [load])

  const set = (k, v) => setRuling((r) => ({ ...r, [k]: v }))
  const setField = (field, outcome) =>
    setRuling((r) => {
      const next = { ...r.field_outcomes }
      if (outcome) next[field] = outcome
      else delete next[field]
      return { ...r, field_outcomes: next }
    })

  const submit = async () => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const body = {
        ...ruling,
        explanation: ruling.explanation.trim(),
        scope_note: ruling.scope_note.trim() || undefined,
      }
      const out = await api.ruleAdjudication(selected.id, body)
      setMessage(`Ruling recorded: ${out.affected ?? 0} attempt(s) now score ${out.awarded ?? total(ruling)}/10.`)
      setSelected(null)
      setRuling(blank())
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-card psa-ed-section">
      <h2 className="admin-issue-list__title">Prescription adjudication</h2>
      <p className="admin__muted">
        A complete prescription the mark scheme does not cover is held as “awaiting marking”. Rule once and every matching attempt is
        marked; the ruling is recorded with your name and the time.
      </p>
      <label className="psa-gov-inline">
        Show{' '}
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="open">Open</option>
          <option value="ruled">Ruled</option>
          <option value="all">All</option>
        </select>
      </label>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}

      <div className="psa-ed-tablewrap">
        <table className="psa-ed-table">
          <caption className="psa-sr-only">Adjudication cases</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Prescription written</th>
              <th scope="col">Attempts</th>
              <th scope="col">Opened</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="psa-sr-only">Rule</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((a) => (
              <tr key={a.id} aria-current={selected?.id === a.id ? 'true' : undefined}>
                <th scope="row">{a.external_id ?? a.item_version_id.slice(0, 8)}</th>
                <td>
                  {Object.entries(a.canonical_tuple || {})
                    .filter(([, v]) => v !== null && v !== '')
                    .map(([k, v]) => `${TUPLE_LABEL[k] ?? k}: ${v}`)
                    .join(' · ')}
                </td>
                <td>{a.affected_count}</td>
                <td>{when(a.created_at)}</td>
                <td>{a.status === 'ruled' ? `Ruled ${when(a.ruled_at)}` : 'Open'}</td>
                <td>
                  {a.status === 'open' ? (
                    <button
                      type="button"
                      className="admin-btn-issue admin-btn-issue--ghost"
                      onClick={() => {
                        setSelected(a)
                        setRuling(blank())
                      }}
                    >
                      Rule
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
            {rows && !rows.length ? (
              <tr>
                <td colSpan={6} className="admin__muted">
                  Nothing waiting.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selected ? (
        <section className="psa-gov-panel" aria-labelledby="psa-adj-form">
          <h3 id="psa-adj-form">Rule on {selected.external_id}</h3>
          <div className="psa-ed-grid">
            <label>
              Drug marks (0–5)
              <input
                type="number"
                min={0}
                max={5}
                value={ruling.drug_marks}
                onChange={(e) => set('drug_marks', Math.max(0, Math.min(5, Number(e.target.value) || 0)))}
              />
            </label>
            <label>
              Raw dosage marks (0–5)
              <input
                type="number"
                min={0}
                max={5}
                value={ruling.raw_dosage_marks}
                onChange={(e) => set('raw_dosage_marks', Math.max(0, Math.min(5, Number(e.target.value) || 0)))}
              />
            </label>
          </div>
          <label className="psa-ed-check">
            <input type="checkbox" checked={ruling.dangerous} onChange={(e) => set('dangerous', e.target.checked)} />
            Dangerous or ineffective (dosage marks become 0)
          </label>
          <fieldset className="psa-ed-fieldset">
            <legend>Field outcomes (optional)</legend>
            <div className="psa-ed-grid">
              {FIELDS.map((f) => (
                <label key={f}>
                  {f}
                  <select value={ruling.field_outcomes[f] || ''} onChange={(e) => setField(f, e.target.value)}>
                    <option value="">—</option>
                    {OUTCOMES.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="psa-adj-expl">Explanation shown in feedback (optional)</label>
          <textarea id="psa-adj-expl" rows={3} value={ruling.explanation} onChange={(e) => set('explanation', e.target.value)} />
          <label htmlFor="psa-adj-scope">Scope note (optional)</label>
          <input id="psa-adj-scope" value={ruling.scope_note} onChange={(e) => set('scope_note', e.target.value)} />
          <p role="status">
            Marks awarded: <strong>{total(ruling)} / 10</strong> to {selected.affected_count} attempt(s).
          </p>
          <div className="psa-ed-rowactions">
            <button type="button" className="admin-btn-issue" disabled={busy} onClick={submit}>
              {busy ? 'Saving…' : 'Record ruling'}
            </button>
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => setSelected(null)}>
              Cancel
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
