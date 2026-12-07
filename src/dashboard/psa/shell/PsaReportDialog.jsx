import React, { useEffect, useState } from 'react'
import PsaDialog from './PsaDialog'
import * as psaApi from '../psaApi'
import { REPORT_REASONS } from '../psaText'

/**
 * Report a problem (T128): six reasons and optional details. Allowed before results are released;
 * the response never reveals the answer, and the note says so.
 */
export default function PsaReportDialog({ open, onClose, itemVersionId, sessionId, position, released, api = psaApi }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setReason('')
      setDetails('')
      setState('idle')
      setError('')
    }
  }, [open])

  const send = async (e) => {
    e.preventDefault()
    if (!reason) {
      setError('Choose a reason.')
      return
    }
    setState('sending')
    setError('')
    try {
      await api.reportProblem(itemVersionId, { reason, details: details.trim() || undefined, sessionId, position })
      setState('sent')
    } catch (err) {
      setState('idle')
      setError(err?.message || 'Could not send the report.')
    }
  }

  return (
    <PsaDialog open={open} title="Report a problem" onClose={onClose}>
      {state === 'sent' ? (
        <>
          <p>Thanks. Your report has been sent to the EduSynapse team.</p>
          <div className="dialogactions">
            <button type="button" className="primary" onClick={onClose}>
              Return to question
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={send}>
          {released ? null : <p className="inset">Reporting won't reveal the answer.</p>}
          <fieldset className="psa-cards">
            <legend>What's wrong?</legend>
            <div className="psa-reasonlist">
              {REPORT_REASONS.map((r) => (
                <label key={r.value} className="optrow">
                  <input type="radio" name="psa-report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field" htmlFor="psa-report-details">
            Details (optional)
          </label>
          <textarea
            id="psa-report-details"
            className="searchbox"
            rows={4}
            maxLength={2000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          {error ? (
            <p className="validation" role="alert">
              {error}
            </p>
          ) : null}
          <div className="dialogactions">
            <button type="submit" className="primary" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending…' : 'Send report'}
            </button>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </PsaDialog>
  )
}
