import React from 'react'

/**
 * The paper (T075): head, two-column body (case and tasks left, answer right; stacked at ≤ 700 px),
 * the review region (only when a review payload exists), the foot and the validation alert.
 * `preview` renders the same layout without a session (admin preview, US12): no foot, no autosave.
 */
export default function PsaPaper({ head, left, right, review, foot, validation, preview = false, reviewRef }) {
  return (
    <section className="paper" aria-label="Practice question">
      {head}
      <div className="paperbody">
        <div className="column">{left}</div>
        <div className="column">{right}</div>
      </div>
      {review ? (
        <div className="reviewbox" tabIndex={-1} role="region" aria-label="Question review" ref={reviewRef}>
          {review}
        </div>
      ) : null}
      {preview ? null : foot}
      {preview ? null : (
        <p className="validation" role="alert" hidden={!validation}>
          {validation || ''}
        </p>
      )}
    </section>
  )
}
