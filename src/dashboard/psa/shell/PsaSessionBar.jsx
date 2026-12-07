import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../icons'
import { formatRemaining } from '../psaText'

const WARNINGS = [10, 5, 1]

/**
 * Session bar (T075, T100): breadcrumb, title, "Question n of N · Exam mode · 41:12 left" and Exit.
 * The countdown uses deadline_at corrected by the server clock offset, announces warnings at
 * 10, 5 and 1 minutes through aria-live, and calls onExpire once at zero.
 */
export default function PsaSessionBar({ position, total, mode, finished, deadlineAt, clockOffsetMs = 0, onExit, onExpire }) {
  const [now, setNow] = useState(() => Date.now() + clockOffsetMs)
  const [warning, setWarning] = useState('')
  const warned = useRef(new Set())
  const expired = useRef(false)

  useEffect(() => {
    if (!deadlineAt || finished) return undefined
    const tick = () => setNow(Date.now() + clockOffsetMs)
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [deadlineAt, finished, clockOffsetMs])

  const remaining = deadlineAt ? Date.parse(deadlineAt) - now : null
  useEffect(() => {
    if (remaining === null || finished) return
    for (const min of WARNINGS) {
      if (remaining <= min * 60_000 && remaining > 0 && !warned.current.has(min)) {
        warned.current.add(min)
        setWarning(`${min} minute${min === 1 ? '' : 's'} left`)
      }
    }
    if (remaining <= 0 && !expired.current) {
      expired.current = true
      onExpire?.()
    }
  }, [remaining, finished, onExpire])

  const line = [
    `Question ${position} of ${total}`,
    mode === 'exam' ? 'Exam mode' : 'Tutor mode',
    finished ? 'Set finished' : remaining !== null ? `${formatRemaining(remaining)} left` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <header className="sessionbar">
      <div>
        <div className="overbrand">
          <Link to="/dashboard/psa">EduSynapse</Link> <span>/</span> Practice
        </div>
        <div className="pagetitle">PSA Question Bank</div>
        <p>{line}</p>
        <span className="sr" role="status" aria-live="assertive">
          {warning}
        </span>
      </div>
      <div className="topactions">
        <button type="button" className="exit" onClick={onExit}>
          <Icon name="close" />
          Exit
        </button>
      </div>
    </header>
  )
}
