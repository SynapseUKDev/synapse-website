import React from 'react'
import { fieldId, getIn } from './psaItemFormModel'

/**
 * Bound form controls for the PSA editor. Each control's id is fieldId(path), so a validation
 * issue can focus it. `form` + `path` read the value; `onSet(path, value)` writes it.
 */

export function TextField({ form, path, label, onSet, readOnly, placeholder, type = 'text', hint }) {
  const id = fieldId(path)
  return (
    <div className="admin-form__row psa-ed-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={getIn(form, path) ?? ''}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onSet(path, e.target.value)}
      />
      {hint ? <span className="admin__muted psa-ed-hint">{hint}</span> : null}
    </div>
  )
}

export function TextArea({ form, path, label, onSet, readOnly, rows = 3, hint }) {
  const id = fieldId(path)
  return (
    <div className="admin-form__row psa-ed-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={getIn(form, path) ?? ''} readOnly={readOnly} onChange={(e) => onSet(path, e.target.value)} />
      {hint ? <span className="admin__muted psa-ed-hint">{hint}</span> : null}
    </div>
  )
}

export function NumberField({ form, path, label, onSet, readOnly, min, max, emptyAsUndefined = true }) {
  const id = fieldId(path)
  const value = getIn(form, path)
  return (
    <div className="admin-form__row psa-ed-field psa-ed-field--narrow">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value ?? ''}
        readOnly={readOnly}
        onChange={(e) => onSet(path, e.target.value === '' && emptyAsUndefined ? undefined : Number(e.target.value))}
      />
    </div>
  )
}

export function SelectField({ form, path, label, onSet, options, readOnly, allowEmpty = false, emptyLabel = '—' }) {
  const id = fieldId(path)
  return (
    <div className="admin-form__row psa-ed-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={getIn(form, path) ?? ''}
        disabled={readOnly}
        onChange={(e) => onSet(path, e.target.value === '' ? undefined : e.target.value)}
      >
        {allowEmpty ? <option value="">{emptyLabel}</option> : null}
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

export function CheckboxField({ form, path, label, onSet, readOnly }) {
  const id = fieldId(path)
  return (
    <label className="psa-ed-check" htmlFor={id}>
      <input id={id} type="checkbox" checked={!!getIn(form, path)} disabled={readOnly} onChange={(e) => onSet(path, e.target.checked)} />
      {label}
    </label>
  )
}

/** Comma-separated list of short strings (tags). */
export function ListField({ form, path, label, onSet, readOnly, hint }) {
  const id = fieldId(path)
  const list = getIn(form, path) || []
  return (
    <div className="admin-form__row psa-ed-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        defaultValue={list.join(', ')}
        key={list.join('|')}
        readOnly={readOnly}
        onBlur={(e) =>
          onSet(
            path,
            e.target.value
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        }
      />
      <span className="admin__muted psa-ed-hint">{hint || 'Separate with commas.'}</span>
    </div>
  )
}

/** Move up / Move down / Remove buttons for one list entry (keyboard alternative to drag). */
export function RowActions({ index, length, onMove, onRemove, readOnly, label }) {
  if (readOnly) return null
  return (
    <span className="psa-ed-rowactions">
      <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${label} up`}>
        ↑
      </button>
      <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={index === length - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${label} down`}>
        ↓
      </button>
      {onRemove ? (
        <button type="button" className="admin-btn-issue admin-btn-issue--danger" onClick={() => onRemove(index)} aria-label={`Remove ${label}`}>
          Remove
        </button>
      ) : null}
    </span>
  )
}
