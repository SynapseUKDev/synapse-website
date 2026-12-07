import React from 'react'

export default function LengthPresets({ presets = [5, 10, 20, 30, 60], cap = 60, value, onChange }) {
  const custom = !presets.includes(value)
  return (
    <fieldset className="psa-cards">
      <legend>Number of questions</legend>
      <div className="chipline">
        {presets.map((n) => (
          <label key={n} className={`psa-chip ${value === n ? 'is-on' : ''}`.trim()}>
            <input type="radio" name="psa-length" checked={value === n} onChange={() => onChange(n)} />
            <span>{n}</span>
          </label>
        ))}
        <label className={`psa-chip ${custom ? 'is-on' : ''}`.trim()}>
          <span>Custom</span>
          <input
            type="number"
            className="psa-lengthinput"
            min={1}
            max={cap}
            value={value}
            aria-label="Custom number of questions"
            onChange={(e) => onChange(Math.min(cap, Math.max(1, Number(e.target.value) || 1)))}
          />
        </label>
      </div>
    </fieldset>
  )
}
