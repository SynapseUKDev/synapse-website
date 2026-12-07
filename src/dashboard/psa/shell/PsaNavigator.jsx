import React from 'react'
import Icon from '../icons'
import { navLabel } from '../psaText'

const RESULT_MARKS = { correct: '✓', partial: '½', incorrect: '×', pending: '…', withdrawn: '—' }

/**
 * Navigator (T098). Before release only • (answered) and ⚑ (flagged); result marks appear only
 * for released positions — never during an active Exam (FR-015).
 */
export default function PsaNavigator({ navigator = [], current, summary, examActive, showFinish, onJump, onFinish }) {
  const total = summary?.total || navigator.length
  const done = examActive ? summary?.answered || 0 : summary?.completed || 0
  const marks =
    examActive || summary?.marks_earned === null || summary?.marks_earned === undefined
      ? null
      : `${summary.marks_earned} / ${summary.marks_available}`
  return (
    <section className="navigator" aria-label="Question navigator">
      <div className="metrics">
        <div>
          <strong>
            {done}/{total}
          </strong>
          <small>{examActive ? 'Answered' : 'Completed'}</small>
        </div>
        <div>
          <strong>{examActive ? '—' : marks || '—'}</strong>
          <small>{examActive ? 'Marks hidden' : 'Marks earned'}</small>
        </div>
        <div>
          <strong>{summary?.flagged || 0}</strong>
          <small>Flagged</small>
        </div>
      </div>
      <div className="progress">
        <span style={{ width: `${total ? (100 * done) / total : 0}%` }} />
      </div>
      <div className="navtitle">
        <Icon name="grid" className="navicon icon" />
        <span>
          <strong>Question navigator</strong>
          <small>Choose a number</small>
        </span>
      </div>
      <div className="navstrip">
        {navigator.map((entry) => {
          const result = !examActive ? RESULT_MARKS[entry.state] : undefined
          const dot = entry.state === 'answered' ? '•' : undefined
          return (
            <button
              type="button"
              key={entry.position}
              className="navnum"
              aria-current={entry.position === current}
              aria-label={navLabel(entry)}
              title={navLabel(entry)}
              onClick={() => onJump?.(entry.position)}
            >
              {entry.position}
              {entry.flagged ? (
                <span className="flagmark" aria-hidden="true">
                  ⚑
                </span>
              ) : null}
              {result || dot ? (
                <span className="tick" aria-hidden="true">
                  {result || dot}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {showFinish ? (
        <div className="navextras">
          <button type="button" className="quietbtn" onClick={onFinish}>
            Finish set
          </button>
        </div>
      ) : null}
    </section>
  )
}
