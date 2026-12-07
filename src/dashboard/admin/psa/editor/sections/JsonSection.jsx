import React, { useState } from 'react'
import { formToRecord } from '../psaItemFormModel'

/**
 * Raw psa-item-1.1 record (T156). For drafts, "Apply JSON" parses and validates the text before
 * it replaces the form; nothing is saved until Save draft.
 */
export default function JsonSection({ form, readOnly, onApply }) {
  const [text, setText] = useState(() => JSON.stringify(formToRecord(form), null, 2))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const apply = async () => {
    setError('')
    let record
    try {
      record = JSON.parse(text)
    } catch (e) {
      setError(`This is not valid JSON: ${e.message}`)
      return
    }
    setBusy(true)
    try {
      await onApply(record)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="psa-ed-section">
      <label htmlFor="psa-ed-json">Record JSON</label>
      <textarea id="psa-ed-json" className="psa-ed-json" rows={24} value={text} readOnly={readOnly} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      {error ? <div className="admin-alert" role="alert">{error}</div> : null}
      <div className="psa-ed-rowactions">
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => setText(JSON.stringify(formToRecord(form), null, 2))}>
          Reload from form
        </button>
        {readOnly ? null : (
          <button type="button" className="admin-btn-issue" disabled={busy} onClick={apply}>
            {busy ? 'Checking…' : 'Apply JSON'}
          </button>
        )}
      </div>
    </div>
  )
}
