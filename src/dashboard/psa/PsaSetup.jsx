import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LuChevronDown, LuChevronLeft, LuInfo, LuPlay } from 'react-icons/lu'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import '../question-bank/QuestionBank.css'
import '../practice/PracticeSetup.css'
import './PsaDashboard.css'
import * as psaApi from './psaApi'
import { PSA_SECTIONS, sectionLabel } from './psaSections'
import { standardTimerSeconds } from './psaText'

const DEFAULT_LENGTH = 10
const FAMILY_LABELS = {
  item_types: 'PSA sections',
  settings: 'clinical settings',
  high_risk_groups: 'high-risk drug groups',
}
const ALLOWANCES = [100, 110, 125, 150, 200]

function MultiSelect({ id, label, allLabel, options, selected, onChange }) {
  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? '1 selected')
        : `${selected.length} selected`
  const toggle = (value) => onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  return (
    <div>
      <span className="psa-setup__label" id={`${id}-label`}>
        {label}
      </span>
      <details className="psa-setup__multi">
        <summary aria-labelledby={`${id}-label ${id}-value`}>
          <span id={`${id}-value`}>{summary}</span>
          <LuChevronDown aria-hidden="true" />
        </summary>
        <div className="psa-setup__options" role="group" aria-labelledby={`${id}-label`}>
          {options.map((o) => (
            <label key={o.value} className={`psa-setup__option ${o.count === 0 ? 'is-empty' : ''}`.trim()}>
              <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)} />
              {o.label}
              <span className="psa-setup__option-count">{o.count}</span>
            </label>
          ))}
          {selected.length ? (
            <div className="psa-setup__options-actions">
              <button type="button" className="setup__topic-action" onClick={() => onChange([])}>
                Clear
              </button>
            </div>
          ) : null}
        </div>
      </details>
    </div>
  )
}

function Choice({ on, title, text, onClick }) {
  return (
    <button type="button" className={`psa-setup__card ${on ? 'is-on' : ''}`.trim()} aria-pressed={on} onClick={onClick}>
      <strong>{title}</strong>
      <span>{text}</span>
    </button>
  )
}

/**
 * PSA Practice Setup (developer handover, Figure 2). Quick mixed or Custom (sections, clinical
 * settings, high-risk drug groups), question count, Tutor/Exam and Untimed/Timed, with a session
 * summary and Start set. Opened from the dashboard: ?type=custom, optionally &section=CAL.
 */
export default function PsaSetup() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initialSection = PSA_SECTIONS.some((s) => s.code === params.get('section')) ? params.get('section') : null

  const [facets, setFacets] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [type, setType] = useState(params.get('type') === 'mixed' && !initialSection ? 'mixed' : 'custom')
  const [sections, setSections] = useState(initialSection ? [initialSection] : [])
  const [settings, setSettings] = useState([])
  const [highRisk, setHighRisk] = useState([])
  const [length, setLength] = useState(null)
  const [lengthInput, setLengthInput] = useState('')
  const [mode, setMode] = useState('tutor')
  const [timed, setTimed] = useState(false)
  const [allowance, setAllowance] = useState(100)
  const [count, setCount] = useState(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const startKey = useRef(null)

  const load = () => {
    setLoadError('')
    psaApi
      .getCatalogFilters()
      .then(setFacets)
      .catch((e) => setLoadError(e?.message || 'Could not load the question bank.'))
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    load()
  }, [])

  const filters = useMemo(
    () => (type === 'mixed' ? {} : { item_types: sections, settings, high_risk_groups: highRisk }),
    [type, sections, settings, highRisk]
  )

  // Live matching count from the server (debounced).
  useEffect(() => {
    if (!facets) return undefined
    if (type === 'mixed') {
      setCount({ available: facets.total, limiting_filter: null })
      return undefined
    }
    setCount(null)
    const controller = new AbortController()
    const t = setTimeout(() => {
      psaApi
        .countAvailable(filters, { signal: controller.signal })
        .then(setCount)
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [facets, type, filters])

  const cap = facets?.length_cap ?? 60
  const available = count?.available ?? null

  // Start at min(10, matching); when a filter lowers availability, cap the selected count.
  const lengthRef = useRef(length)
  lengthRef.current = length
  useEffect(() => {
    if (available === null) return
    const cur = lengthRef.current
    const next = cur === null ? Math.min(DEFAULT_LENGTH, available) : available > 0 && cur > available ? available : cur
    const clamped = Math.min(cap, Math.max(available > 0 ? 1 : 0, next))
    if (clamped !== cur) {
      setLength(clamped)
      setLengthInput(String(clamped))
    }
  }, [available, cap])

  useEffect(() => {
    setStartError('')
  }, [type, filters, length, mode, timed])

  const changeLength = (n) => {
    const v = Math.min(cap, Math.max(1, n))
    setLength(v)
    setLengthInput(String(v))
  }

  const tooMany = available !== null && length !== null && length > available
  const valid = available !== null && available > 0 && length !== null && length >= 1 && !tooMany
  const minutes = Math.round((standardTimerSeconds(length || 1) * allowance) / 100 / 60)
  const limiting = count?.limiting_filter ? FAMILY_LABELS[count.limiting_filter] || count.limiting_filter : null

  const start = async () => {
    if (!valid || starting) return
    setStarting(true)
    setStartError('')
    if (!startKey.current) startKey.current = psaApi.newIdempotencyKey()
    try {
      const res = await psaApi.createSession({
        mode,
        strategy: type,
        length,
        timer_seconds: timed ? standardTimerSeconds(length) : null,
        time_allowance_pct: timed ? allowance : 100,
        accept_shorter: false,
        filters,
        idempotency_key: startKey.current,
      })
      startKey.current = null
      navigate(`/dashboard/psa/session/${res.session_id}`)
    } catch (e) {
      startKey.current = null
      if (e?.code === 'INSUFFICIENT_ITEMS') {
        setCount({
          available: e.details?.available ?? 0,
          limiting_filter: e.details?.limiting_filter ?? null,
        })
      } else if (e?.code === 'BLUEPRINT_UNSATISFIABLE') {
        setStartError("A full 60-question paper can't be built from the questions live right now. Choose fewer questions or Custom.")
      } else {
        setStartError(e?.message || 'Could not start the set.')
      }
      setStarting(false)
    }
  }

  if (loadError) {
    return (
      <div className="setup psa-setup">
        <Header navigate={navigate} />
        <div className="setup__section" role="alert">
          <p>{loadError}</p>
          <button type="button" className="qb-btn qb-btn--sm" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    )
  }
  if (!facets) return <LoadingScreen message="Loading PSA practice setup..." inline />

  const sectionOptions = facets.item_types.map((t) => ({
    value: t.code,
    label: sectionLabel(t.code),
    count: t.count,
  }))
  const settingOptions = facets.settings.map((s) => ({
    value: s.value,
    label: s.label,
    count: s.count,
  }))
  const riskOptions = facets.high_risk_groups.map((s) => ({
    value: s.value,
    label: s.label,
    count: s.count,
  }))
  const sectionsSummary =
    type === 'mixed' || sections.length === 0
      ? 'All sections'
      : sections.length === 1
        ? sectionLabel(sections[0])
        : `${sections.length} sections`

  return (
    <div className="setup psa-setup">
      <Header navigate={navigate} />

      <div className="setup__content">
        <div className="setup__main">
          <section className="setup__section" aria-labelledby="psa-setup-settings">
            <h2 className="setup__section-title" id="psa-setup-settings">
              Question settings
            </h2>

            <div className="psa-setup__group">
              <span className="psa-setup__label">Set type</span>
              <div className="psa-setup__cards">
                <Choice
                  on={type === 'mixed'}
                  title="Quick mixed"
                  text="A short set across PSA sections."
                  onClick={() => setType('mixed')}
                />
                <Choice
                  on={type === 'custom'}
                  title="Custom"
                  text="Choose sections, clinical settings and drug groups."
                  onClick={() => setType('custom')}
                />
              </div>
            </div>

            {type === 'custom' ? (
              <div className="psa-setup__filters">
                <MultiSelect
                  id="psa-f-sections"
                  label="PSA sections"
                  allLabel="All sections"
                  options={sectionOptions}
                  selected={sections}
                  onChange={setSections}
                />
                <MultiSelect
                  id="psa-f-settings"
                  label="Clinical settings"
                  allLabel="All settings"
                  options={settingOptions}
                  selected={settings}
                  onChange={setSettings}
                />
                <MultiSelect
                  id="psa-f-risk"
                  label="High-risk drug groups"
                  allLabel="All groups"
                  options={riskOptions}
                  selected={highRisk}
                  onChange={setHighRisk}
                />
              </div>
            ) : null}

            <div className="psa-setup__group">
              <label className="psa-setup__label" htmlFor="psa-setup-length">
                Number of questions
              </label>
              <div className="setup__qty">
                <div className="qty__control">
                  <button
                    type="button"
                    className="qty__btn"
                    aria-label="One fewer question"
                    disabled={!length || length <= 1}
                    onClick={() => changeLength((length || 1) - 1)}
                  >
                    −
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="qty__input"
                    id="psa-setup-length"
                    value={lengthInput}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '').slice(0, 3)
                      setLengthInput(raw)
                      if (raw) setLength(Math.min(cap, Math.max(1, Number(raw))))
                    }}
                    onBlur={() => setLengthInput(String(length ?? ''))}
                  />
                  <button
                    type="button"
                    className="qty__btn"
                    aria-label="One more question"
                    disabled={!length || length >= cap || (available !== null && length >= available)}
                    onClick={() => changeLength((length || 0) + 1)}
                  >
                    +
                  </button>
                </div>
                <div className="qty__chips">
                  {(facets.length_presets || [5, 10, 20, 30, 60]).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip ${length === n ? 'is-active' : ''}`.trim()}
                      aria-pressed={length === n}
                      disabled={available !== null && n > available}
                      onClick={() => changeLength(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <p className={`psa-setup__count ${tooMany || available === 0 ? 'psa-setup__count--warn' : ''}`.trim()} aria-live="polite">
                {available === null
                  ? 'Counting matching questions…'
                  : available === 0
                    ? `No questions match these filters${limiting ? ` (limited by ${limiting})` : ''}. Clear a filter or choose other sections, settings or drug groups.`
                    : tooMany
                      ? `Only ${available} ${available === 1 ? 'question matches' : 'questions match'}.`
                      : `${available} ${available === 1 ? 'question' : 'questions'} available`}
                {tooMany && available > 0 ? (
                  <button type="button" className="psa-setup__use" onClick={() => changeLength(available)}>
                    Use {available}
                  </button>
                ) : null}
              </p>
            </div>

            <div className="psa-setup__group">
              <span className="psa-setup__label">Feedback mode</span>
              <div className="psa-setup__cards">
                <Choice
                  on={mode === 'tutor'}
                  title="Tutor"
                  text="See marks and explanations after each answer."
                  onClick={() => setMode('tutor')}
                />
                <Choice
                  on={mode === 'exam'}
                  title="Exam"
                  text="Marks and explanations appear when you finish."
                  onClick={() => setMode('exam')}
                />
              </div>
            </div>

            <div className="psa-setup__group">
              <span className="psa-setup__label">Timer</span>
              <div className="psa-setup__pills">
                <button
                  type="button"
                  className={`psa-setup__pill ${!timed ? 'is-on' : ''}`.trim()}
                  aria-pressed={!timed}
                  onClick={() => setTimed(false)}
                >
                  Untimed
                </button>
                <button
                  type="button"
                  className={`psa-setup__pill ${timed ? 'is-on' : ''}`.trim()}
                  aria-pressed={timed}
                  onClick={() => setTimed(true)}
                >
                  {timed ? `Timed · ${minutes} min` : 'Timed'}
                </button>
                {timed ? (
                  <label className="psa-setup__option">
                    Extra time
                    <select value={allowance} onChange={(e) => setAllowance(Number(e.target.value))}>
                      {ALLOWANCES.map((p) => (
                        <option key={p} value={p}>
                          {p === 100 ? 'None' : `${p}%`}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        <aside className="setup__sidebar">
          <div className="setup__summary">
            <h2 className="setup__summary-title">Session summary</h2>
            <SummaryRow label="Set type" value={type === 'mixed' ? 'Quick mixed' : 'Custom'} />
            <SummaryRow label="Sections" value={sectionsSummary} />
            <SummaryRow label="Questions" value={available === 0 ? '0' : (length ?? '…')} />
            <SummaryRow label="Feedback" value={mode === 'exam' ? 'Exam' : 'Tutor'} />
            <SummaryRow label="Timing" value={timed ? `${minutes} min` : 'Untimed'} />
            <div className="setup__summary-divider" />
            <button type="button" className="setup__start-btn" onClick={start} disabled={!valid || starting}>
              <LuPlay aria-hidden="true" />
              {starting ? 'Starting…' : 'Start set'}
            </button>
            {startError ? (
              <p className="psa-setup__error" role="alert">
                {startError}
              </p>
            ) : null}
            <details className="psa-setup__help">
              <summary>
                <LuInfo aria-hidden="true" /> How PSA practice works
                <LuChevronDown className="psa-setup__help-chevron" aria-hidden="true" />
              </summary>
              <ul>
                <li>
                  Four answer types: write a prescription, review a drug chart, choose the single best answer, or enter a calculated value.
                </li>
                <li>Prescriptions are built from drug, dose, route and frequency lists; calculations take a number only, without units.</li>
                <li>Tutor mode shows marks and explanations after each answer. Exam mode holds them until you finish the set.</li>
                <li>BNF links open in a new tab. Your place, answers and any running timer are kept.</li>
              </ul>
            </details>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Header({ navigate }) {
  return (
    <div className="setup__header">
      <button type="button" className="setup__back" onClick={() => navigate('/dashboard/psa')}>
        <LuChevronLeft aria-hidden="true" />
        Back to PSA Question Bank
      </button>
      <div className="setup__title-section">
        <div>
          <h1 className="setup__title">PSA Practice Setup</h1>
          <p className="setup__subtitle">Choose questions and settings for this practice set.</p>
        </div>
      </div>
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="setup__summary-item">
      <div className="setup__summary-label">{label}:</div>
      <div className="setup__summary-value">{value}</div>
    </div>
  )
}
