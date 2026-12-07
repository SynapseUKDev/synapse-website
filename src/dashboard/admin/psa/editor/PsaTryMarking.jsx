import React, { useState } from 'react'
import * as api from '../psaAdminApi'
import { formToRecord } from './psaItemFormModel'

const STATUS = (s) =>
  s.state === 'pending_review'
    ? 'Awaiting marking'
    : s.outcome === 'correct'
      ? `Correct · ${s.awarded} / ${s.maximum}`
      : s.outcome === 'partial'
        ? `Partially correct · ${s.awarded} / ${s.maximum}`
        : `Incorrect · ${s.awarded} / ${s.maximum}`

/** "Mark this answer" (T157): the real server scorer on the current (unsaved) form; no attempt rows. */
export default function PsaTryMarking({ versionId, form, response }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    setError('')
    try {
      setResult(await api.scorePreview(versionId, response || {}, formToRecord(form)))
    } catch (e) {
      setResult(null)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="psa-ed-trymark">
      <button type="button" className="admin-btn-issue" onClick={run} disabled={busy}>
        {busy ? 'Marking…' : 'Mark this answer'}
      </button>
      {error ? <p className="admin-alert" role="alert">{error}</p> : null}
      {result ? (
        <div role="status">
          <p>
            <strong>{STATUS(result)}</strong>
          </p>
          <ul>
            {(result.components || [])
              .filter((c) => typeof c.maximumMarks === 'number' || String(c.key).startsWith('field:'))
              .map((c, i) => (
                <li key={i}>
                  {c.key}: {typeof c.maximumMarks === 'number' ? `${c.awardedMarks} / ${c.maximumMarks}` : c.outcome}
                  {c.capped ? ' (capped at drug marks)' : ''}
                </li>
              ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
