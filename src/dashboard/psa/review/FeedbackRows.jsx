import React from 'react'

/** Per-option, per-row or per-field feedback bubbles (T080). Words always accompany any mark. */
export default function FeedbackRows({ title, rows = [] }) {
  if (!rows.length) return null
  return (
    <>
      <h3>{title}</h3>
      {rows.map((r) => (
        <div className="feedbackrow" key={r.key}>
          <span className={`bubble ${r.good ? 'scoreGood' : ''}`.trim()} aria-hidden={r.bubbleHidden ? 'true' : undefined}>
            {r.bubble}
          </span>
          <span>
            {r.heading ? <b>{r.heading} </b> : null}
            {r.text}
          </span>
        </div>
      ))}
    </>
  )
}
