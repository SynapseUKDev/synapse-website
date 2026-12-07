import React from 'react'
import { Link } from 'react-router-dom'
import PsaNavigator from './PsaNavigator'

function modeText(mode, timerSeconds, allowance) {
  const base = mode === 'exam' ? 'Exam: marks and explanations appear when you finish.' : 'Tutor: review after each answer.'
  if (!timerSeconds) return `${base} Untimed.`
  const minutes = Math.round((timerSeconds * (allowance || 100)) / 100 / 60)
  return `${base} ${minutes}-minute timer${allowance && allowance !== 100 ? ` (${allowance}% allowance)` : ''}.`
}

/** Side panels (T098): navigator and the Practice settings card. */
export default function PsaSidePanels({ view, current, onJump, onFinish, onRanges }) {
  const examActive = view?.mode === 'exam' && view?.status === 'active'
  return (
    <aside className="sidepanels" aria-label="Session tools">
      <PsaNavigator
        navigator={view?.navigator}
        current={current}
        summary={view?.summary}
        examActive={examActive}
        showFinish={examActive}
        onJump={onJump}
        onFinish={onFinish}
      />
      {onRanges ? (
        <section className="sidecard">
          <div className="sidehead">
            <h2>Reference ranges</h2>
            <button type="button" className="quietbtn" onClick={onRanges}>
              Show
            </button>
          </div>
        </section>
      ) : null}
      <section className="sidecard">
        <div className="sidehead">
          <h2>Practice settings</h2>
        </div>
        <p className="sidetext">{modeText(view?.mode, view?.timer_seconds, view?.time_allowance_pct)}</p>
        <p className="sidetext small">
          The mode can't change mid-set. <Link to="/dashboard/psa">Start a new set</Link>
        </p>
      </section>
    </aside>
  )
}
