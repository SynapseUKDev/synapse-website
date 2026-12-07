import React from 'react'

/** A labelled group of toggle chips (checkboxes) with counts. Used by every filter family. */
export default function ChipGroup({ legend, options = [], selected = [], onChange, disabled = false }) {
  const toggle = (value, on) => onChange?.(on ? [...selected, value] : selected.filter((v) => v !== value))
  if (!options.length) return null
  return (
    <fieldset className="psa-chipgroup" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="chipline">
        {options.map((o) => (
          <label key={o.value} className={`psa-chip ${selected.includes(o.value) ? 'is-on' : ''}`.trim()}>
            <input type="checkbox" checked={selected.includes(o.value)} onChange={(e) => toggle(o.value, e.target.checked)} />
            <span>{o.label}</span>
            {typeof o.count === 'number' ? <span className="psa-chip-count">{o.count}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
