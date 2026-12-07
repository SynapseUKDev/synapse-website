import React, { useState } from 'react'
import PsaDialog from './PsaDialog'
import { CALC_KEYS, CALC_LABELS, calcInput, initialCalc, keyFromEvent } from '../calculator'

/** Calculator dialog (T115): the demo keypad, keyboard input, entry-order evaluation. */
export default function PsaCalculator({ open, onClose }) {
  const [calc, setCalc] = useState(initialCalc)
  const press = (k) => setCalc((c) => calcInput(c, k))
  return (
    <PsaDialog open={open} title="Calculator" onClose={onClose}>
      <div
        onKeyDown={(e) => {
          const k = keyFromEvent(e)
          if (!k || (k === 'AC' && e.key === 'Escape')) return
          e.preventDefault()
          press(k)
        }}
      >
        <p className="small">Use the keypad or keyboard. Enter calculates; Backspace deletes. Operations run in entry order.</p>
        <output className="calcdisp" aria-live="polite" data-testid="calc-display">
          {calc.v}
        </output>
        <div className="calcgrid">
          {CALC_KEYS.map((k) => (
            <button
              type="button"
              key={k}
              className={`calkey ${'÷×−+=±'.includes(k) ? 'op' : ''}`.trim()}
              aria-label={CALC_LABELS[k] || k}
              onClick={() => press(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
    </PsaDialog>
  )
}
