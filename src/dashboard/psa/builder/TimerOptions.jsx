import React from 'react'
import { standardTimerSeconds } from '../psaText'

export default function TimerOptions({ length, timed, allowance, onTimed, onAllowance }) {
  const minutes = Math.round(standardTimerSeconds(length) / 60)
  const withAllowance = Math.round((minutes * allowance) / 100)
  return (
    <fieldset className="psa-cards">
      <legend>Timer</legend>
      <div className="chipline">
        <label className={`psa-chip ${!timed ? 'is-on' : ''}`.trim()}>
          <input type="radio" name="psa-timer" checked={!timed} onChange={() => onTimed(false)} />
          <span>Untimed</span>
        </label>
        <label className={`psa-chip ${timed ? 'is-on' : ''}`.trim()}>
          <input type="radio" name="psa-timer" checked={timed} onChange={() => onTimed(true)} />
          <span>Timed · {minutes} min</span>
        </label>
        {timed ? (
          <label className="psa-inlineselect">
            Extra time
            <select value={allowance} onChange={(e) => onAllowance(Number(e.target.value))}>
              {[100, 110, 125, 150, 200].map((p) => (
                <option key={p} value={p}>
                  {p === 100 ? 'None' : `${p}%`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {timed ? <p className="hint">{withAllowance} minutes in total.</p> : null}
    </fieldset>
  )
}
