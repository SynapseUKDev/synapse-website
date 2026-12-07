import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LuChevronLeft, LuFileText, LuPlay } from 'react-icons/lu'
import '../question-bank/QuestionBank.css'
import '../practice/PracticeSetup.css'
import './PsaDashboard.css'
import * as psaApi from './psaApi'
import { resumeMeta } from './psaSections'
import { standardTimerSeconds } from './psaText'

const PAPER_LENGTH = 60

function when(v) {
  if (!v) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(v))
  } catch {
    return ''
  }
}

function score(p) {
  if (p.awarded === null || !p.max) return 'Marks pending'
  const pct = Math.round((p.awarded / p.max) * 100)
  return `${p.awarded} / ${p.max} marks (${pct}%)${p.pending_max ? ` · ${p.pending_max} awaiting marking` : ''}`
}

/**
 * PSA mock papers: a timed full paper (60 questions across the PSA blueprint, Exam mode, results
 * on finishing), the paper in progress if there is one, and previous papers with their results.
 */
export default function PsaMocks() {
  const navigate = useNavigate()
  const [papers, setPapers] = useState(null)
  const [active, setActive] = useState(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const startKey = useRef(null)

  const load = useCallback(() => {
    setError('')
    Promise.all([psaApi.getPapers(), psaApi.getActiveSession()])
      .then(([p, a]) => {
        setPapers(p?.papers || [])
        setActive(a?.session?.is_full_blueprint ? a.session : null)
      })
      .catch((e) => setError(e?.message || 'Could not load your mock papers.'))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    load()
  }, [load])

  const start = async () => {
    if (starting) return
    setStarting(true)
    setStartError('')
    if (!startKey.current) startKey.current = psaApi.newIdempotencyKey()
    try {
      const res = await psaApi.createSession({
        mode: 'exam',
        strategy: 'mixed',
        length: PAPER_LENGTH,
        timer_seconds: standardTimerSeconds(PAPER_LENGTH),
        time_allowance_pct: 100,
        accept_shorter: false,
        filters: {},
        idempotency_key: startKey.current,
      })
      startKey.current = null
      navigate(`/dashboard/psa/session/${res.session_id}`)
    } catch (e) {
      startKey.current = null
      setStartError(
        e?.code === 'BLUEPRINT_UNSATISFIABLE' || e?.code === 'INSUFFICIENT_ITEMS'
          ? "A full paper can't be built from the questions live right now. Try again once more questions are added."
          : e?.message || 'Could not start the paper.'
      )
      setStarting(false)
    }
  }

  const minutes = Math.round(standardTimerSeconds(PAPER_LENGTH) / 60)

  return (
    <div className="setup psa-setup">
      <div className="setup__header">
        <button type="button" className="setup__back" onClick={() => navigate('/dashboard/psa')}>
          <LuChevronLeft aria-hidden="true" />
          Back to PSA Question Bank
        </button>
        <div className="setup__title-section">
          <div>
            <h1 className="setup__title">PSA mock papers</h1>
            <p className="setup__subtitle">Timed full papers across all eight sections. Marks and feedback appear when you finish.</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="setup__section" role="alert">
          <p>{error}</p>
          <button type="button" className="qb-btn qb-btn--sm" onClick={load}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="setup__section psa-mocks__start" aria-labelledby="psa-mock-full">
        <div className="qb-card__titlewrap">
          <div className="qb-card__icon psa-dash__icon psa-dash__icon--gold" aria-hidden="true">
            <LuFileText size={24} />
          </div>
          <div>
            <h2 className="setup__section-title" id="psa-mock-full">
              Full practice paper
            </h2>
            <p className="setup__section-subtitle">
              {PAPER_LENGTH} questions · {minutes} minutes · Exam mode
            </p>
          </div>
        </div>
        {active ? (
          <>
            <p className="setup__section-subtitle">You have a paper in progress: {resumeMeta(active)}.</p>
            <Link className="qb-btn" to={`/dashboard/psa/session/${active.session_id}`}>
              Resume paper
            </Link>
          </>
        ) : (
          <button type="button" className="qb-btn" onClick={start} disabled={starting}>
            <LuPlay aria-hidden="true" /> {starting ? 'Starting…' : 'Start paper'}
          </button>
        )}
        {startError ? (
          <p className="psa-setup__error" role="alert">
            {startError}
          </p>
        ) : null}
      </section>

      <section className="setup__section" aria-labelledby="psa-mock-previous">
        <h2 className="setup__section-title" id="psa-mock-previous">
          Previous papers
        </h2>
        {papers === null && !error ? (
          <p className="setup__section-subtitle">Loading…</p>
        ) : papers?.length ? (
          <ul className="psa-mocks__list">
            {papers.map((p) => (
              <li key={p.session_id} className="psa-mocks__row">
                <div>
                  <strong>{when(p.finished_at || p.started_at)}</strong>
                  <div className="setup__section-subtitle" style={{ margin: 0 }}>
                    {score(p)}
                    {p.status === 'expired' ? ' · time ran out' : ''}
                  </div>
                </div>
                <Link className="qb-btn qb-btn--secondary qb-btn--sm" to={`/dashboard/psa/session/${p.session_id}/results`}>
                  View results
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="setup__section-subtitle">No finished papers yet. Your results will appear here.</p>
        )}
      </section>
    </div>
  )
}
