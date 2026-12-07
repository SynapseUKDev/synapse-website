import React, { useEffect, useState } from 'react'
import * as api from '../../psaAdminApi'

/**
 * Admin vocab picker for the PWS rule editor (T145/T154). Searches the item's vocab version with
 * the learner ranking; stores the id. `onPick(item)` gets { id, label, dose_choices? }.
 */
export default function VocabPicker({ id, label, kind, version, value, onPick, readOnly, allowClear = true }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    if (!value || !version) {
      setCurrent(null)
      return
    }
    let live = true
    api
      .searchVocab({ kind, q: value, version })
      .then((r) => live && setCurrent((r.items || []).find((x) => x.id === value) || { id: value, label: value }))
      .catch(() => live && setCurrent({ id: value, label: value }))
    return () => {
      live = false
    }
  }, [value, version, kind])

  useEffect(() => {
    if (!open || !version) return undefined
    const t = setTimeout(() => {
      api
        .searchVocab({ kind, q, version })
        .then((r) => setItems(r.items || []))
        .catch(() => setItems([]))
    }, 200)
    return () => clearTimeout(t)
  }, [q, open, kind, version])

  return (
    <div className="admin-form__row psa-ed-field psa-ed-picker">
      <label htmlFor={id}>{label}</label>
      {readOnly ? (
        <span id={id}>{current ? `${current.label} (${current.id})` : '—'}</span>
      ) : (
        <>
          <input
            id={id}
            value={open ? q : current ? `${current.label} (${current.id})` : ''}
            placeholder={version ? `Search ${kind}` : 'Set the vocab version first'}
            disabled={!version}
            onFocus={() => {
              setOpen(true)
              setQ('')
            }}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(e) => setQ(e.target.value)}
          />
          {open && items.length ? (
            <ul className="psa-ed-suggest" role="listbox" aria-label={`${label} matches`}>
              {items.map((it) => (
                <li key={it.id} role="option" aria-selected={it.id === value} onMouseDown={(e) => e.preventDefault()} onClick={() => {
                  onPick(it)
                  setCurrent(it)
                  setOpen(false)
                }}>
                  {it.label} <span className="admin__muted">({it.id})</span>
                </li>
              ))}
            </ul>
          ) : null}
          {allowClear && value ? (
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onPick(null)} aria-label={`Clear ${label}`}>
              Clear
            </button>
          ) : null}
        </>
      )}
    </div>
  )
}
