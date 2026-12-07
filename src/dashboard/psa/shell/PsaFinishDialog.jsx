import React from 'react'
import PsaDialog from './PsaDialog'
import { finishText } from '../psaText'

export default function PsaFinishDialog({ open, done, total, busy, onConfirm, onClose }) {
  return (
    <PsaDialog open={open} title="Finish this practice set?" onClose={onClose}>
      <p>{finishText(done, total)}</p>
      <div className="dialogactions">
        <button type="button" className="primary" onClick={onConfirm} disabled={busy}>
          {busy ? 'Finishing…' : 'Finish and view results'}
        </button>
        <button type="button" onClick={onClose} disabled={busy}>
          Keep practising
        </button>
      </div>
    </PsaDialog>
  )
}
