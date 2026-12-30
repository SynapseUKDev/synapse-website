import React from 'react'
import PsaPanel from '../renderers/PsaPanel'
import TextBlock from '../TextBlock'

/** A task (gold panel, T075). */
export default function PsaTaskPanel({ title = 'Question', text, hint, blockId = 'task' }) {
  return (
    <PsaPanel title={title} icon="task" variant="task">
      <div className="pad">
        <TextBlock id={blockId}>
          <p>{text}</p>
          {hint ? <p className="hint">{hint}</p> : null}
        </TextBlock>
      </div>
    </PsaPanel>
  )
}
