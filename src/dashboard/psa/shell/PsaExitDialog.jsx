import React from 'react'
import PsaDialog from './PsaDialog'
import { EXIT_TEXT } from '../psaText'

export default function PsaExitDialog({ open, mode, onLeave, onClose }) {
  return (
    <PsaDialog open={open} title="Leave this set?" onClose={onClose}>
      <p>{EXIT_TEXT[mode] || EXIT_TEXT.tutor}</p>
      <div className="dialogactions">
        <button type="button" className="primary" onClick={onLeave}>
          Leave set
        </button>
        <button type="button" onClick={onClose}>
          Return to question
        </button>
      </div>
    </PsaDialog>
  )
}
