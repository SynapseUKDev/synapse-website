import React, { useId } from 'react'
import PsaPanel from './PsaPanel'
import { isValidNumeric, NUMERIC_MESSAGE } from '../psaText'

/**
 * CAL renderer (T077). A fixed unit badge linked by aria-describedby and the rounding instruction
 * above the input. Malformed values are kept (drafts may be saved) but flagged with the message;
 * the session page blocks a Tutor submit until the value is valid.
 */
export default function NumericCalculation({ unitDisplay, roundingInstruction, value = '', onChange, locked = false, onCalculator }) {
  const id = useId()
  const invalid = value !== '' && !isValidNumeric(value)
  return (
    <PsaPanel title="Your answer" icon="calc">
      <div className="pad">
        {roundingInstruction ? <p className="hint">{roundingInstruction}</p> : null}
        <label className="field" htmlFor={`${id}-num`}>
          Answer
        </label>
        <div className="numline">
          <input
            id={`${id}-num`}
            className="numericinput"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Enter a number"
            aria-describedby={`${id}-unit${invalid ? ` ${id}-err` : ''}`}
            aria-invalid={invalid || undefined}
            disabled={locked}
            value={value}
            maxLength={40}
            onChange={(e) => onChange?.({ value: e.target.value.trim() === '' ? '' : e.target.value.trim() })}
          />
          <span className="fixedunit" id={`${id}-unit`}>
            {unitDisplay}
          </span>
        </div>
        {invalid ? (
          <p className="validation" id={`${id}-err`}>
            {NUMERIC_MESSAGE}
          </p>
        ) : (
          <p className="hint">The unit is fixed. Enter the number only.</p>
        )}
        {onCalculator ? (
          <button type="button" className="quietbtn" onClick={onCalculator}>
            Calculator
          </button>
        ) : null}
      </div>
    </PsaPanel>
  )
}
