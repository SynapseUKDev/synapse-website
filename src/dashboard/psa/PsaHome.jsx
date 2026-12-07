import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import './psa.css'
import * as psaApi from './psaApi'
import StrategyCards from './builder/StrategyCards'
import SectionChips from './builder/SectionChips'
import FilterFamilies from './builder/FilterFamilies'
import LengthPresets from './builder/LengthPresets'
import ModeCards from './builder/ModeCards'
import TimerOptions from './builder/TimerOptions'
import { standardTimerSeconds } from './psaText'

const ORIENTATION_KEY = 'psa_orientation_dismissed'
const EMPTY_FILTERS = {
  item_types: [],
  settings: [],
  specialty_ids: [],
  condition_ids: [],
  presentation_ids: [],
  drug_ids: [],
  therapeutic_group_ids: [],
  high_risk_groups: [],
  attempt_state: [],
}
const FAMILY_LABELS = {
  item_types: 'sections',
  settings: 'clinical setting',
  condition_ids: 'conditions',
  therapeutic_group_ids: 'drug groups',
  high_risk_groups: 'high-risk medicines',
  attempt_state: 'your attempts',
}

function readDismissed() {
  try {
    return localStorage.getItem(ORIENTATION_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * PSA home (T082, T089; ui-contract "PsaHome"): orientation card, set builder with a live count,
 * and "Continue your set". Shows "No PSA questions are live yet." when the bank is empty.
 */
export default function PsaHome() {
  const navigate = useNavigate()
  const [facets, setFacets] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [active, setActive] = useState(null)
  const [queue, setQueue] = useState(null)
  const [sections, setSections] = useState(null)
  const [dismissed, setDismissed] = useState(readDismissed)
  const [strategy, setStrategy] = useState('mixed')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [length, setLength] = useState(10)
  const [acceptShorter, setAcceptShorter] = useState(false)
  const [mode, setMode] = useState('tutor')
  const [timed, setTimed] = useState(false)
  const [allowance, setAllowance] = useState(100)
  const [count, setCount] = useState(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')

  useEffect(() => {
    let live = true
    psaApi
      .getCatalogFilters()
      .then((f) => live && setFacets(f))
      .catch((e) => live && setLoadError(e?.message || 'Could not load the question bank.'))
    psaApi
      .getActiveSession()
      .then((r) => live && setActive(r?.session || null))
      .catch(() => {})
    psaApi
      .getReviewQueue()
      .then((q) => live && setQueue(q))
      .catch(() => {})
    psaApi
      .getMyAnalytics({ view: 'latest' })
      .then((a) => live && setSections(a?.by_section || []))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const effectiveFilters = useMemo(() => (strategy === 'mixed' ? EMPTY_FILTERS : filters), [strategy, filters])

  // Live "n questions available", debounced.
  useEffect(() => {
    if (!facets) return undefined
    if (strategy === 'mixed') {
      setCount({ available: facets.total, limiting_filter: null })
      return undefined
    }
    const controller = new AbortController()
    const t = setTimeout(() => {
      psaApi
        .countAvailable(effectiveFilters, { signal: controller.signal })
        .then(setCount)
        .catch(() => {})
    }, 300)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [facets, strategy, effectiveFilters])

  useEffect(() => {
    setAcceptShorter(false)
    setStartError('')
  }, [length, strategy, filters])

  const start = async () => {
    setStarting(true)
    setStartError('')
    try {
      const res = await psaApi.createSession({
        mode,
        strategy,
        length,
        timer_seconds: timed ? standardTimerSeconds(length) : null,
        time_allowance_pct: timed ? allowance : 100,
        accept_shorter: acceptShorter,
        filters: effectiveFilters,
      })
      navigate(`/dashboard/psa/session/${res.session_id}`)
    } catch (e) {
      if (e?.code === 'INSUFFICIENT_ITEMS') {
        setCount({ available: e.details?.available ?? 0, limiting_filter: e.details?.limiting_filter ?? null })
        setStartError('')
      } else if (e?.code === 'BLUEPRINT_UNSATISFIABLE') {
        setStartError(
          "A full 60-question paper can't be built from the questions live right now. Choose Custom for a clearly labelled set of 60 instead."
        )
      } else {
        setStartError(e?.message || 'Could not start the set.')
      }
    } finally {
      setStarting(false)
    }
  }

  const startReview = async () => {
    setStarting(true)
    setStartError('')
    try {
      const n = Math.min(queue?.counts?.total || 0, facets?.length_cap || 60)
      const res = await psaApi.createSession({
        mode: 'tutor',
        strategy: 'review',
        length: Math.max(1, n),
        accept_shorter: true,
        timer_seconds: null,
        time_allowance_pct: 100,
        filters: EMPTY_FILTERS,
      })
      navigate(`/dashboard/psa/session/${res.session_id}`)
    } catch (e) {
      setStartError(e?.message || 'Could not start the review set.')
    } finally {
      setStarting(false)
    }
  }

  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(ORIENTATION_KEY, '1')
    } catch {
      // A UI preference only; nothing else depends on it.
    }
  }

  if (loadError) {
    return (
      <div className="psa-root psa-page">
        <PageHeader />
        <p className="validation" role="alert">
          {loadError}
        </p>
      </div>
    )
  }
  if (!facets) return <LoadingScreen message="Loading PSA..." inline />

  if (facets.total === 0) {
    return (
      <div className="psa-root psa-page">
        <PageHeader />
        <section className="sidecard psa-empty">
          <p>No PSA questions are live yet.</p>
        </section>
      </div>
    )
  }

  const available = count?.available ?? null
  const short = available !== null && available < length
  const limiting = count?.limiting_filter ? FAMILY_LABELS[count.limiting_filter] || count.limiting_filter : null

  return (
    <div className="psa-root psa-page">
      <PageHeader />
      <div className="psa-homegrid">
        <div className="psa-builder">
          {dismissed ? null : (
            <section className="sidecard psa-orientation" aria-labelledby="psa-orientation-title">
              <div className="sidehead">
                <h2 id="psa-orientation-title">How PSA practice works</h2>
                <button type="button" className="quietbtn" onClick={dismiss}>
                  Got it
                </button>
              </div>
              <ul>
                <li>Four answer types: write a prescription, review a chart, choose one best answer, or calculate a value.</li>
                <li>Tutor mode shows marks and explanations after each answer; Exam mode holds them until you finish.</li>
                <li>BNF links open outside EduSynapse in a new tab. Your place and any timer are kept.</li>
              </ul>
            </section>
          )}
          <section className="sidecard">
            <StrategyCards value={strategy} onChange={setStrategy} />
            {strategy === 'custom' ? (
              <>
                <SectionChips
                  itemTypes={facets.item_types}
                  selected={filters.item_types}
                  onChange={(v) => setFilters({ ...filters, item_types: v })}
                />
                <FilterFamilies facets={facets} filters={filters} onChange={setFilters} />
              </>
            ) : null}
            <LengthPresets presets={facets.length_presets} cap={facets.length_cap} value={length} onChange={setLength} />
            <p className="psa-count" aria-live="polite">
              {available === null ? '' : `${available} ${available === 1 ? 'question' : 'questions'} available`}
              {short ? (
                <>
                  {limiting ? ` — limited by ${limiting}.` : '.'}{' '}
                  {available > 0 ? (
                    <button
                      type="button"
                      className="quietbtn"
                      onClick={() => {
                        setLength(available)
                        setAcceptShorter(true)
                      }}
                    >
                      Use {available}
                    </button>
                  ) : null}
                </>
              ) : null}
            </p>
            <ModeCards value={mode} onChange={setMode} />
            <TimerOptions length={length} timed={timed} allowance={allowance} onTimed={setTimed} onAllowance={setAllowance} />
            {startError ? (
              <p className="validation" role="alert">
                {startError}
              </p>
            ) : null}
            <div className="dialogactions">
              <button type="button" className="primary" onClick={start} disabled={starting || (short && !acceptShorter) || available === 0}>
                {starting ? 'Starting…' : 'Start set'}
              </button>
            </div>
          </section>
        </div>
        <aside className="psa-homeside">
          <section className="sidecard">
            <div className="sidehead">
              <h2>Continue your set</h2>
            </div>
            {active ? (
              <>
                <p className="sidetext">
                  {active.summary?.answered || 0} of {active.summary?.total} answered · {active.mode === 'exam' ? 'Exam' : 'Tutor'} mode
                  {active.deadline_at ? ' · timed' : ''}
                </p>
                <Link className="primary psa-linkbutton" to={`/dashboard/psa/session/${active.session_id}`}>
                  Continue
                </Link>
              </>
            ) : (
              <p className="sidetext">You have no set in progress.</p>
            )}
          </section>
          <section className="sidecard">
            <div className="sidehead">
              <h2>Review queue</h2>
            </div>
            {queue?.counts?.total ? (
              <>
                <p className="sidetext">
                  {queue.counts.incorrect} incorrect · {queue.counts.partial} partial
                  {queue.counts.manual ? ` · ${queue.counts.manual} added by you` : ''}
                </p>
                <button type="button" className="primary" onClick={startReview} disabled={starting}>
                  Start review
                </button>
              </>
            ) : (
              <p className="sidetext">Questions you get wrong or partly right appear here.</p>
            )}
          </section>
          <section className="sidecard">
            <div className="sidehead">
              <h2>Your marks by section</h2>
            </div>
            {sections?.length ? (
              <table className="psa-minitable">
                <tbody>
                  {sections.map((s) => (
                    <tr key={s.key}>
                      <th scope="row">{s.label}</th>
                      <td>
                        {s.awarded} / {s.max}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="sidetext">Finish some questions to see your marks.</p>
            )}
            <p className="sidetext">
              <Link to="/dashboard/psa/analytics">Open PSA analytics</Link>
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

function PageHeader() {
  return (
    <header className="psa-pageheader">
      <h1 className="pagetitle">PSA Question Bank</h1>
      <p className="sidetext">Independent revision for the Prescribing Safety Assessment. Not an official PSA.</p>
    </header>
  )
}
