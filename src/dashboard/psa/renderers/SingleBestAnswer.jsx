import React from 'react'
import PsaPanel from './PsaPanel'

/**
 * SBA renderer for MAN, COM, ADR, TDM and DAT (T076). Five options lettered A–E in STORED order
 * (never shuffled, never re-sorted). The value is the option_id. No correctness styling.
 */
export default function SingleBestAnswer({ name, options = [], value, onChange, locked = false, label = 'Answer options' }) {
  return (
    <PsaPanel title={label} icon="form" tag="Select one">
      <div className="choices choicelist" role="radiogroup" aria-label={label}>
        {options.map((o, i) => {
          const letter = String.fromCharCode(65 + i)
          return (
            <label className="optrow" key={o.option_id}>
              <span className="letter">{letter}</span>
              <span>{o.text}</span>
              <input
                type="radio"
                name={name}
                value={o.option_id}
                checked={value === o.option_id}
                disabled={locked}
                aria-label={`${letter}. ${o.text}`}
                onChange={() => onChange?.({ option_id: o.option_id })}
              />
            </label>
          )
        })}
      </div>
    </PsaPanel>
  )
}
