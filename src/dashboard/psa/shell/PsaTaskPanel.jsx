import React from 'react'
import PsaPanel from '../renderers/PsaPanel'

/** A task (gold panel, T075). */
export default function PsaTaskPanel({ title = 'Question', text, hint }) {
  return (
    <PsaPanel title={title} icon="task" variant="task">
      <div className="pad">
        <p>{text}</p>
        {hint ? <p className="hint">{hint}</p> : null}
      </div>
    </PsaPanel>
  )
}
