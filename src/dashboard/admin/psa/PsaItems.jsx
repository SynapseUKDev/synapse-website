import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as api from './psaAdminApi'
import { HIGH_RISK, ITEM_TYPES, SETTINGS, TYPE_LABELS } from './editor/psaItemFormModel'

const STATUS_LABEL = { draft: 'Draft', live: 'Live', hidden_reported: 'Hidden (reports)', retired: 'Retired' }

function when(v) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(v))
  } catch {
    return ''
  }
}

/** Items list (T150): filters, status in words and colour, New item, bulk selection of drafts. */
export default function PsaItems({ onImport, onLaunch }) {
  const navigate = useNavigate()
  const [filters, setFilters] = useState({ status: '', type: '', setting: '', high_risk: '', validation: '', q: '' })
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const [selected, setSelected] = useState(new Set())
  const [bulkNote, setBulkNote] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await api.listItems({ ...filters, page: 1, page_size: 200 }))
    } catch (e) {
      setError(e.message)
      setData({ items: [], total: 0 })
    }
  }, [filters])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }))
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const addToLaunch = async () => {
    const rows = (data?.items || []).filter((r) => selected.has(r.item_id))
    const ok = rows.filter((r) => r.open_draft?.validation_passed)
    const bad = rows.filter((r) => !r.open_draft?.validation_passed)
    if (!ok.length) {
      setBulkNote(`None of the selected items has a passing draft${bad.length ? ` (${bad.map((r) => r.external_id).join(', ')})` : ''}.`)
      return
    }
    const name = window.prompt(`Name the launch batch (${ok.length} passing draft${ok.length === 1 ? '' : 's'}):`)
    if (!name || !name.trim()) return
    try {
      await api.createLaunchBatch({ name: name.trim(), itemVersionIds: ok.map((r) => r.open_draft.version_id) })
      setBulkNote(
        `Batch “${name.trim()}” created with ${ok.length} draft(s)${bad.length ? `; left out: ${bad.map((r) => r.external_id).join(', ')}` : ''}.`
      )
      setSelected(new Set())
      onLaunch?.()
    } catch (e) {
      const offenders = e.details?.offenders
      setBulkNote(offenders ? `${e.message} ${offenders.map((o) => `${o.external_id}: ${o.problem.replace(/_/g, ' ')}`).join('; ')}` : e.message)
    }
  }

  return (
    <div className="admin-card">
      <div className="psa-ed-header">
        <h2 className="admin-issue-list__title">PSA items</h2>
        <div className="psa-ed-rowactions">
          <button type="button" className="admin-btn-issue" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>
            New item
          </button>
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={onImport}>
            Upload file
          </button>
        </div>
      </div>
      {picking ? (
        <div className="psa-ed-typepicker" role="group" aria-label="Choose a section">
          {ITEM_TYPES.map((t) => (
            <button key={t} type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => navigate(`/dashboard/admin/psa/items/new?type=${t}`)}>
              {t} · {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      ) : null}
      <div className="psa-ed-filters">
        <label>
          Status
          <select value={filters.status} onChange={set('status')}>
            <option value="">Any</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select value={filters.type} onChange={set('type')}>
            <option value="">Any</option>
            {ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Setting
          <select value={filters.setting} onChange={set('setting')}>
            <option value="">Any</option>
            {SETTINGS.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          High-risk
          <select value={filters.high_risk} onChange={set('high_risk')}>
            <option value="">Any</option>
            {HIGH_RISK.map((g) => (
              <option key={g} value={g}>
                {g.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Validation
          <select value={filters.validation} onChange={set('validation')}>
            <option value="">Any</option>
            <option value="passing">Passing</option>
            <option value="failing">Has issues</option>
          </select>
        </label>
        <label>
          Search
          <input value={filters.q} onChange={set('q')} placeholder="ID or lead-in text" />
        </label>
      </div>
      {error ? <div className="admin-alert">{error}</div> : null}
      {selected.size ? (
        <div className="psa-ed-rowactions">
          <span>{selected.size} selected</span>
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={addToLaunch}>
            Add to launch batch
          </button>
        </div>
      ) : null}
      {bulkNote ? <p className="admin__muted" role="status">{bulkNote}</p> : null}
      {!data ? (
        <p className="admin__muted">Loading…</p>
      ) : data.items.length === 0 ? (
        <p className="admin__muted">No items match.</p>
      ) : (
        <div className="psa-ed-tablewrap">
          <table className="psa-ed-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Select</span>
                </th>
                <th scope="col">ID</th>
                <th scope="col">Type</th>
                <th scope="col">Lead-in</th>
                <th scope="col">Setting</th>
                <th scope="col">Status</th>
                <th scope="col">Version</th>
                <th scope="col">Open draft</th>
                <th scope="col">Reports</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.item_id}>
                  <td>
                    <input type="checkbox" aria-label={`Select ${r.external_id}`} checked={selected.has(r.item_id)} onChange={() => toggle(r.item_id)} disabled={!r.open_draft} />
                  </td>
                  <th scope="row">
                    <Link to={`/dashboard/admin/psa/items/${r.item_id}`}>{r.external_id}</Link>
                  </th>
                  <td>{r.item_type}</td>
                  <td className="psa-ed-leadin">{r.lead_in || '—'}</td>
                  <td>{SETTINGS.find(([k]) => k === r.primary_setting)?.[1] || '—'}</td>
                  <td>
                    <span className={`psa-ed-status psa-ed-status--${r.status}`}>{STATUS_LABEL[r.status] || r.status}</span>
                    {r.held ? <span className="psa-ed-status psa-ed-status--hidden_reported">Withdrawn</span> : null}
                  </td>
                  <td>{r.current_version ? `v${r.current_version}` : '—'}</td>
                  <td>{r.open_draft ? `v${r.open_draft.version_number} · ${r.open_draft.validation_passed ? 'passing' : 'issues'}` : 'No'}</td>
                  <td>{r.open_reports || 0}</td>
                  <td>{when(r.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
