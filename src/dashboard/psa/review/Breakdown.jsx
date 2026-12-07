import React from 'react'

/**
 * Mark breakdown (T080, T108). For PWS: drug marks and regimen marks, with the cap explained in
 * words. A pending item reads "Awaiting marking", never 0.
 */
export default function Breakdown({ items = [], pending = false }) {
  if (!items.length && !pending) return null
  return (
    <>
      <h3>Mark breakdown</h3>
      <ul className="breakdown">
        {items.map((b) => (
          <li key={b.key}>
            <span>
              {b.label}
              {b.note ? <span className="small breakdown-note">{b.note}</span> : null}
            </span>
            <b>{pending && b.key === 'dosage' ? 'Awaiting marking' : `${b.awarded} / ${b.max}`}</b>
          </li>
        ))}
        {pending && !items.some((b) => b.key === 'dosage') ? (
          <li>
            <span>Dose, route and frequency</span>
            <b>Awaiting marking</b>
          </li>
        ) : null}
      </ul>
    </>
  )
}
