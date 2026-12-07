import React, { useState } from 'react'

/**
 * Publish a correction (T158): release note (≥ 20 characters), regrade choice, the affected-attempt
 * count and the typed confirmation PUBLISH. Regrading affected attempts arrives with report
 * handling (US10), so only "No regrade" can be chosen for now.
 */
export default function PsaPublishDialog({ open, versionNumber, affectedAttempts, busy, error, onPublish, onClose }) {
  const [note, setNote] = useState('')
  const [regrade, setRegrade] = useState('none')
  const [confirm, setConfirm] = useState('')
  if (!open) return null
  const ready = note.trim().length >= 20 && confirm === 'PUBLISH'
  return (
    <div className="psa-ed-modal" role="dialog" aria-modal="true" aria-labelledby="psa-publish-title">
      <div className="admin-card psa-ed-modalcard">
        <h2 id="psa-publish-title">Publish v{versionNumber}</h2>
        <p>
          Students see this version from now on.{' '}
          {typeof affectedAttempts === 'number' ? `${affectedAttempts} answered attempt${affectedAttempts === 1 ? '' : 's'} used earlier versions.` : ''}
        </p>
        <label htmlFor="psa-publish-note">Release note (at least 20 characters)</label>
        <textarea id="psa-publish-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        <span className="admin__muted">{note.trim().length} / 20</span>
        <fieldset className="psa-ed-fieldset">
          <legend>Earlier attempts</legend>
          <label className="psa-ed-check">
            <input type="radio" name="psa-regrade" checked={regrade === 'none'} onChange={() => setRegrade('none')} />
            No regrade — earlier attempts keep their marks
          </label>
          <label className="psa-ed-check psa-ed-disabled">
            <input type="radio" name="psa-regrade" disabled checked={regrade === 'rescore'} onChange={() => setRegrade('rescore')} />
            Rescore affected attempts (arrives with report handling)
          </label>
          <label className="psa-ed-check psa-ed-disabled">
            <input type="radio" name="psa-regrade" disabled checked={regrade === 'exclude'} onChange={() => setRegrade('exclude')} />
            Exclude from totals (arrives with report handling)
          </label>
        </fieldset>
        <label htmlFor="psa-publish-confirm">Type PUBLISH to confirm</label>
        <input id="psa-publish-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        {error ? <div className="admin-alert" role="alert">{error}</div> : null}
        <div className="psa-ed-rowactions">
          <button type="button" className="admin-btn-issue" disabled={!ready || busy} onClick={() => onPublish({ releaseNote: note.trim(), regrade })}>
            {busy ? 'Publishing…' : 'Publish'}
          </button>
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
