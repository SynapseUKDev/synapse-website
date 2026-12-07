import React from 'react'
import { STRATEGIES } from '../psaText'

export function OptionCards({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="psa-cards">
      <legend>{legend}</legend>
      <div className="psa-cardgrid">
        {options.map((o) => (
          <label key={o.value} className={`psa-card ${value === o.value ? 'is-on' : ''}`.trim()}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <strong>{o.title}</strong>
            <span>{o.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function StrategyCards({ value, onChange }) {
  return <OptionCards legend="Set type" name="psa-strategy" options={STRATEGIES} value={value} onChange={onChange} />
}
