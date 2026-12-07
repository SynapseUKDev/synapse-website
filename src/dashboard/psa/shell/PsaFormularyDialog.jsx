import React from 'react'
import PsaDialog from './PsaDialog'

/** Formulary dialog (T116): generic BNF links in a new tab. No guidance links in Exam mode. */
export default function PsaFormularyDialog({ open, onClose, examActive }) {
  return (
    <PsaDialog open={open} title="Formulary" onClose={onClose}>
      <p>Your place is kept and the timer continues.</p>
      <a className="reference" href="https://bnf.nice.org.uk/" target="_blank" rel="noopener noreferrer">
        NICE BNF (opens in a new tab)
      </a>
      <a className="reference" href="https://bnfc.nice.org.uk/" target="_blank" rel="noopener noreferrer">
        BNF for Children (opens in a new tab)
      </a>
      {examActive ? null : (
        <p className="small">After you answer, each question's review links to the guidance it was written from.</p>
      )}
    </PsaDialog>
  )
}
