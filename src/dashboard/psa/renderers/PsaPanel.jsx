import React from 'react'
import Icon from '../icons'

/** The demo's tagPanel: a titled panel with an optional pill. `variant` = case | task | ''. */
export default function PsaPanel({ title, icon = 'file', tag, variant = '', children, headingLevel = 2 }) {
  const H = `h${headingLevel}`
  return (
    <section className={`panel ${variant}`.trim()}>
      <div className="phead">
        <H>
          <Icon name={icon} />
          {title}
        </H>
        {tag ? <span className="pill">{tag}</span> : null}
      </div>
      {children}
    </section>
  )
}
