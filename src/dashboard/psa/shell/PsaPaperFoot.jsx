import React from 'react'

/** Paper foot (T075): save status (announced) and the main action. */
export default function PsaPaperFoot({ statusText, actionLabel, onAction, busy = false, disabled = false }) {
  return (
    <div className="paperfoot" style={{ justifyContent: 'flex-end' }}>
      <div className="actioncluster">
        <span className="inline-note" role="status" aria-live="polite">
          {statusText}
        </span>
        {actionLabel ? (
          <button type="button" className="primary" onClick={onAction} disabled={busy || disabled}>
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  )
}
