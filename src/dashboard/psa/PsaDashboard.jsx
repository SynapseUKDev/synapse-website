import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LuChartLine,
  LuChevronRight,
  LuFileText,
  LuLayers,
  LuListChecks,
  LuShuffle,
  LuSlidersHorizontal,
  LuTarget,
  LuTimer,
} from 'react-icons/lu'
import '../question-bank/QuestionBank.css'
import './PsaDashboard.css'
import * as psaApi from './psaApi'
import { PSA_SECTIONS, resumeMeta, resumeTitle } from './psaSections'
import { PRODUCT_DISCLAIMER } from './psaText'

const QUICK_LENGTH = 10
const EMPTY_FILTERS = {}

function Pending() {
  return <span className="psa-dash__pending" aria-label="Loading" />
}

function SectionCard({ section, data, onOpen }) {
  const Icon = section.icon
  const total = data?.total ?? 0
  const attempted = data?.attempted ?? 0
  const pct = total > 0 ? Math.round((attempted / total) * 100) : 0
  const empty = data && total === 0
  return (
    <button type="button" className="qb-card psa-dash__section" onClick={onOpen} aria-label={`${section.label}: practise this section`}>
      <span className="psa-dash__section-head">
        <span className={`psa-dash__section-icon psa-dash__section-icon--${section.tone}`} aria-hidden="true">
          <Icon size={26} />
        </span>
        <span className="psa-dash__section-text">
          <span className="psa-dash__section-title">{section.label}</span>
          {!data ? (
            <Pending />
          ) : empty ? (
            <span className="psa-dash__section-meta">No questions available yet</span>
          ) : (
            <>
              <span className="psa-dash__section-meta">
                {attempted} of {total} attempted
              </span>
              <span className="psa-dash__section-meta">
                {attempted === 0 ? 'Not yet attempted' : data.percent === null ? 'Practice mark —' : `Practice mark ${data.percent}%`}
              </span>
            </>
          )}
        </span>
        <LuChevronRight className="psa-dash__chevron" aria-hidden="true" />
      </span>
      <span
        className={`psa-dash__bar psa-dash__bar--${section.tone}`}
        role="progressbar"
        aria-label={`${section.label} coverage`}
        aria-valuemin={0}
        aria-valuemax={total || 0}
        aria-valuenow={attempted}
        aria-valuetext={`${attempted} of ${total} questions attempted`}
      >
        <span style={{ width: `${pct}%` }} />
      </span>
    </button>
  )
}

/**
 * PSA Question Bank landing page (developer handover, Figure 1): practice mark, bank coverage and
 * questions to review; the resume strip; quick mixed, custom and mock actions; and the eight
 * section cards. Set options live on PSA Practice Setup (/dashboard/psa/setup).
 */
export default function PsaDashboard() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')
  const startKey = useRef(null)

  const load = useCallback(() => {
    const controller = new AbortController()
    setError('')
    psaApi
      .getDashboard({ signal: controller.signal })
      .then(setData)
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(e?.message || 'Could not load your PSA progress.')
      })
    return controller
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    const c = load()
    return () => c.abort()
  }, [load])

  const startSet = async (kind, payload) => {
    if (busy) return
    setBusy(kind)
    setActionError('')
    // One key per deliberate start: a double click or a retried request reuses it (one session).
    if (!startKey.current) startKey.current = psaApi.newIdempotencyKey()
    try {
      const res = await psaApi.createSession({
        ...payload,
        idempotency_key: startKey.current,
      })
      startKey.current = null
      navigate(`/dashboard/psa/session/${res.session_id}`)
    } catch (e) {
      startKey.current = null
      setActionError(e?.message || 'Could not start the set.')
      setBusy('')
    }
  }

  const startMixed = () =>
    startSet('mixed', {
      mode: 'tutor',
      strategy: 'mixed',
      length: Math.max(1, Math.min(QUICK_LENGTH, data?.coverage?.total || QUICK_LENGTH)),
      accept_shorter: true,
      timer_seconds: null,
      time_allowance_pct: 100,
      filters: EMPTY_FILTERS,
    })

  const openReview = () =>
    startSet('review', {
      mode: 'tutor',
      strategy: 'review',
      length: Math.max(1, Math.min(60, data?.review?.count || 1)),
      accept_shorter: true,
      timer_seconds: null,
      time_allowance_pct: 100,
      filters: EMPTY_FILTERS,
    })

  const mark = data?.practice_mark
  const coverage = data?.coverage
  const review = data?.review?.count ?? 0
  const resume = data?.resume
  const firstVisit = data && coverage?.attempted === 0 && !resume
  const bankEmpty = data && coverage?.total === 0

  return (
    <div className="qb psa-dash">
      <div className="psa-dash__header">
        <div>
          <h1 className="qb__title">PSA Question Bank</h1>
          <p className="qb__subtitle">Independent revision for the Prescribing Safety Assessment.</p>
        </div>
        <Link className="qb-btn qb-btn--secondary qb-btn--sm psa-dash__analytics" to="/dashboard/psa/analytics">
          <LuChartLine aria-hidden="true" /> PSA analytics
        </Link>
      </div>

      {error ? (
        <div className="qb-card psa-dash__error" role="alert">
          <p>{error}</p>
          <button type="button" className="qb-btn qb-btn--sm" onClick={() => load()}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="qb__stats psa-dash__stats">
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title" id="psa-mark-title">
              Practice mark
            </div>
            <div className="qb-stat__icon qb-stat__icon--target" aria-hidden="true">
              <LuTarget size={20} />
            </div>
          </div>
          <div className="qb-stat__value" aria-describedby="psa-mark-basis">
            {!data ? <Pending /> : mark?.percent === null ? '—' : `${mark.percent}%`}
          </div>
          <div className="qb-stat__sub">{data ? (mark?.max ? `${mark.awarded} of ${mark.max} marks earned` : 'No marks yet') : ''}</div>
          <span id="psa-mark-basis" className="psa-dash__sr">
            First attempts: each question counts once, using your first released answer.
          </span>
        </div>
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Bank coverage</div>
            <div className="qb-stat__icon qb-stat__icon--questions" aria-hidden="true">
              <LuListChecks size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{!data ? <Pending /> : `${coverage.attempted} / ${coverage.total}`}</div>
          <div className="qb-stat__sub">Unique revision questions attempted</div>
        </div>
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Questions to review</div>
            <div className="qb-stat__icon qb-stat__icon--timer" aria-hidden="true">
              <LuTimer size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{!data ? <Pending /> : review}</div>
          <div className="qb-stat__sub">
            {data && review > 0 ? (
              <button type="button" className="psa-dash__textlink" onClick={openReview} disabled={!!busy}>
                {busy === 'review' ? 'Opening…' : 'Open review queue →'}
              </button>
            ) : data ? (
              'Questions you get wrong or partly right appear here'
            ) : (
              ''
            )}
          </div>
        </div>
      </div>

      {resume ? (
        <div className="qb-resume psa-dash__resume">
          <div className="qb-resume__icon" aria-hidden="true">
            <LuLayers size={22} />
          </div>
          <div className="qb-resume__text">
            <div className="qb-resume__title">{resumeTitle(resume)}</div>
            <div className="qb-resume__meta">{resumeMeta(resume)}</div>
          </div>
          <Link className="qb-btn qb-btn--sm" to={`/dashboard/psa/session/${resume.session_id}`}>
            Resume set
          </Link>
        </div>
      ) : firstVisit && !bankEmpty ? (
        <div className="qb-resume psa-dash__resume">
          <div className="qb-resume__icon" aria-hidden="true">
            <LuShuffle size={22} />
          </div>
          <div className="qb-resume__text">
            <div className="qb-resume__title">Start your first mixed set</div>
            <div className="qb-resume__meta">Ten questions across the PSA sections, with feedback after each answer.</div>
          </div>
          <button type="button" className="qb-btn qb-btn--sm" onClick={startMixed} disabled={!!busy}>
            {busy === 'mixed' ? 'Starting…' : 'Start'}
          </button>
        </div>
      ) : null}

      {actionError ? (
        <p className="psa-dash__action-error" role="alert">
          {actionError}
        </p>
      ) : null}

      <div className="psa-dash__actions">
        <div className="qb-card">
          <div className="qb-card__head">
            <div className="qb-card__titlewrap">
              <div className="qb-card__icon psa-dash__icon psa-dash__icon--violet" aria-hidden="true">
                <LuShuffle size={24} />
              </div>
              <div>
                <h2 className="qb-card__title">Quick mixed practice</h2>
                <div className="qb-card__meta">A short set across PSA sections.</div>
              </div>
            </div>
          </div>
          <div className="qb-card__actions">
            <button type="button" className="qb-btn" onClick={startMixed} disabled={!!busy || bankEmpty || !data}>
              {busy === 'mixed' ? 'Starting…' : 'Start mixed set'}
            </button>
          </div>
        </div>
        <div className="qb-card">
          <div className="qb-card__head">
            <div className="qb-card__titlewrap">
              <div className="qb-card__icon psa-dash__icon psa-dash__icon--green" aria-hidden="true">
                <LuSlidersHorizontal size={24} />
              </div>
              <div>
                <h2 className="qb-card__title">Custom practice</h2>
                <div className="qb-card__meta">Choose sections, clinical settings and drug groups.</div>
              </div>
            </div>
          </div>
          <div className="qb-card__actions">
            <button type="button" className="qb-btn qb-btn--secondary" onClick={() => navigate('/dashboard/psa/setup?type=custom')}>
              Build a set
            </button>
          </div>
        </div>
        <div className="qb-card">
          <div className="qb-card__head">
            <div className="qb-card__titlewrap">
              <div className="qb-card__icon psa-dash__icon psa-dash__icon--gold" aria-hidden="true">
                <LuFileText size={24} />
              </div>
              <div>
                <h2 className="qb-card__title">Mock exams</h2>
                <div className="qb-card__meta">Timed full papers, marked when you finish.</div>
              </div>
            </div>
          </div>
          <div className="qb-card__actions">
            <button type="button" className="qb-btn qb-btn--secondary" onClick={() => navigate('/dashboard/psa/mocks')}>
              View mocks
            </button>
          </div>
        </div>
      </div>

      <h2 className="qb__section-title psa-dash__browse">Browse by PSA section</h2>
      <div className="psa-dash__sections">
        {PSA_SECTIONS.map((s) => (
          <SectionCard
            key={s.code}
            section={s}
            data={data ? data.sections.find((x) => x.code === s.code) : null}
            onOpen={() => navigate(`/dashboard/psa/setup?type=custom&section=${s.code}`)}
          />
        ))}
      </div>

      <p className="psa-dash__disclaimer">{PRODUCT_DISCLAIMER}</p>
    </div>
  )
}
