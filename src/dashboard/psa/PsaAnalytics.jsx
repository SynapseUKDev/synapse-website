import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LuChevronLeft, LuClock, LuGauge, LuListChecks, LuTarget } from 'react-icons/lu'
import '../question-bank/QuestionBank.css'
import '../practice/PracticeSetup.css'
import './PsaDashboard.css'
import * as psaApi from './psaApi'

/**
 * PSA analytics (T123, FR-056 to FR-058). Every figure is marks earned / marks available from the
 * server's effective scores; pending marks are shown apart and withdrawn items are excluded.
 * Active time is an estimate and never graded.
 */

function fmtPct(p) {
  return p === null || p === undefined ? '—' : `${Math.round(p)}%`
}

function fmtTime(ms) {
  if (!ms) return '—'
  const s = Math.round(ms / 1000)
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`
}

function Pending() {
  return <span className="psa-dash__pending" aria-label="Loading" />
}

/** Label · bar · value rows: a compact table with a visual bar (the numbers stay as text). */
function BarList({ rows, empty, caption }) {
  if (!rows?.length) return <p className="psa-an__empty">{empty}</p>
  return (
    <table className="psa-an__bars">
      <caption className="psa-dash__sr">{caption}</caption>
      <thead className="psa-dash__sr">
        <tr>
          <th scope="col">Group</th>
          <th scope="col">Score</th>
          <th scope="col">Marks</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">
              {r.label}
              <span className="psa-an__sub">
                {r.items} question{r.items === 1 ? '' : 's'}
                {r.pending_max ? ` · ${r.pending_max} marks awaiting marking` : ''}
              </span>
            </th>
            <td className="psa-an__barcell">
              <span className="psa-an__bar" aria-hidden="true">
                <span style={{ width: `${Math.max(0, Math.min(100, r.percent ?? 0))}%` }} />
              </span>
            </td>
            <td className="psa-an__value">
              <strong>{fmtPct(r.percent)}</strong>
              <span className="psa-an__sub">
                {r.awarded} / {r.max}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Card({ title, children, className = '', aside }) {
  return (
    <section className={`qb-card psa-an__card ${className}`.trim()}>
      <div className="psa-an__cardhead">
        <h2>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Single-series trend: one hue, 2px line, 8px focusable markers with a tooltip. */
function TrendChart({ points }) {
  const [hover, setHover] = useState(null)
  const valid = points.filter((p) => p.percent !== null)
  if (valid.length < 2) return <p className="psa-an__empty">Your trend appears after two finished sets.</p>
  const W = 640
  const H = 200
  const pad = { l: 40, r: 12, t: 12, b: 16 }
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (valid.length - 1)
  const y = (p) => pad.t + ((100 - p) * (H - pad.t - pad.b)) / 100
  const d = valid.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.percent)}`).join(' ')
  const active = hover !== null ? valid[hover] : null
  return (
    <div className="psa-an__trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Score by finished set, oldest to newest">
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line className="psa-an__grid" x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} />
            <text className="psa-an__axis" x={pad.l - 8} y={y(g) + 4} textAnchor="end">
              {g}%
            </text>
          </g>
        ))}
        <path className="psa-an__line" d={d} />
        {valid.map((p, i) => (
          <g key={i}>
            <circle
              className="psa-an__hit"
              cx={x(i)}
              cy={y(p.percent)}
              r={14}
              tabIndex={0}
              aria-label={`Set ${i + 1}: ${p.percent}% (${p.awarded} of ${p.max} marks)`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            />
            <circle className="psa-an__point" cx={x(i)} cy={y(p.percent)} r={hover === i ? 6 : 4} />
          </g>
        ))}
      </svg>
      <p className="psa-an__tooltip" aria-live="polite">
        {active
          ? `Set ${hover + 1} · ${new Date(active.at).toLocaleDateString()} · ${fmtPct(active.percent)} (${active.awarded} / ${active.max} marks)`
          : 'Hover or focus a point for details.'}
      </p>
    </div>
  )
}

export default function PsaAnalytics() {
  const navigate = useNavigate()
  const [view, setView] = useState('latest')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    let live = true
    setData(null)
    setError('')
    psaApi
      .getMyAnalytics({ view })
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e?.message || 'Could not load your analytics.'))
    return () => {
      live = false
    }
  }, [view])

  useEffect(() => load(), [load])

  const o = data?.overall
  const components = data ? Object.entries(data.components || {}).flatMap(([type, list]) => list.map((c) => ({ ...c, type }))) : []

  return (
    <div className="qb psa-dash psa-an">
      <button type="button" className="setup__back" onClick={() => navigate('/dashboard/psa')}>
        <LuChevronLeft aria-hidden="true" />
        Back to PSA Question Bank
      </button>
      <div className="psa-dash__header psa-an__header">
        <div>
          <h1 className="qb__title">PSA analytics</h1>
          <p className="qb__subtitle">Marks earned out of marks available. Withdrawn questions are left out.</p>
        </div>
        <div className="psa-an__toggle" role="group" aria-label="Which attempt to count">
          <button type="button" aria-pressed={view === 'latest'} onClick={() => setView('latest')}>
            Latest attempt
          </button>
          <button type="button" aria-pressed={view === 'first'} onClick={() => setView('first')}>
            First attempt
          </button>
        </div>
      </div>

      {error ? (
        <div className="qb-card psa-dash__error" role="alert">
          <p>{error}</p>
          <button type="button" className="qb-btn qb-btn--sm" onClick={load}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="psa-an__stats">
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Score</div>
            <div className="qb-stat__icon qb-stat__icon--target" aria-hidden="true">
              <LuTarget size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{data ? fmtPct(o.percent) : <Pending />}</div>
          <div className="qb-stat__sub">{data ? `${o.awarded} of ${o.max} marks` : ''}</div>
        </div>
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Questions answered</div>
            <div className="qb-stat__icon qb-stat__icon--questions" aria-hidden="true">
              <LuListChecks size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{data ? o.unique_items : <Pending />}</div>
          <div className="qb-stat__sub">{data ? `Across ${o.sessions} set${o.sessions === 1 ? '' : 's'}` : ''}</div>
        </div>
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Awaiting marking</div>
            <div className="qb-stat__icon qb-stat__icon--timer" aria-hidden="true">
              <LuGauge size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{data ? data.pending_marks || 0 : <Pending />}</div>
          <div className="qb-stat__sub">Marks not yet counted</div>
        </div>
        <div className="qb-stat">
          <div className="qb-stat__top">
            <div className="qb-stat__title">Median time</div>
            <div className="qb-stat__icon qb-stat__icon--questions" aria-hidden="true">
              <LuClock size={20} />
            </div>
          </div>
          <div className="qb-stat__value">{data ? fmtTime(data.time.median_active_ms) : <Pending />}</div>
          <div className="qb-stat__sub">Per question · estimate, not graded</div>
        </div>
      </div>

      {data ? (
        <>
          <div className="psa-an__row psa-an__row--wide">
            <Card title="Trend">
              <TrendChart points={o.trend} />
            </Card>
            <Card title="Readiness">
              <p className="psa-an__text">
                A readiness band appears on the results of a full 60-question paper taken in Exam mode on questions you haven&apos;t seen
                before.
              </p>
              <p className="psa-an__text">It is indicative revision feedback only, not a prediction of your PSA result.</p>
              <Link className="qb-btn qb-btn--secondary qb-btn--sm psa-an__cta" to="/dashboard/psa/mocks">
                Go to mock papers
              </Link>
            </Card>
          </div>

          <div className="psa-an__row">
            <Card title="By section">
              <BarList rows={data.by_section} caption="Score by section" empty="Answer some questions to see your sections." />
            </Card>
            <Card title="By clinical setting">
              <BarList rows={data.by_setting} caption="Score by clinical setting" empty="No marked answers yet." />
            </Card>
            <Card title="High-risk medicines">
              <BarList rows={data.by_high_risk} caption="Score by high-risk medicine group" empty="No high-risk questions answered yet." />
            </Card>
            <Card title="By drug group">
              <BarList rows={data.by_drug_group} caption="Score by drug group" empty="No tagged drug groups yet." />
            </Card>
            <Card title="By condition">
              <BarList rows={data.by_condition} caption="Score by condition" empty="No tagged conditions yet." />
            </Card>
            <Card title="Answer components">
              {components.length ? (
                <table className="psa-an__table">
                  <thead>
                    <tr>
                      <th scope="col">Component</th>
                      <th scope="col">Marks</th>
                      <th scope="col">Full marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {components.map((c) => (
                      <tr key={`${c.type}-${c.key}`}>
                        <th scope="row">
                          {c.label}
                          <span className="psa-an__sub">{c.type}</span>
                        </th>
                        <td>
                          {c.awarded} / {c.max} <span className="psa-an__sub">{fmtPct(c.percent)}</span>
                        </td>
                        <td>
                          {c.correct} of {c.of}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="psa-an__empty">No marked answers yet.</p>
              )}
            </Card>
            <Card title="Median time by section" aside={<span className="psa-an__sub">{data.time.note}</span>}>
              {data.time.by_section.length ? (
                <table className="psa-an__table">
                  <tbody>
                    {data.time.by_section.map((t) => (
                      <tr key={t.key}>
                        <th scope="row">{t.label}</th>
                        <td>{fmtTime(t.median_active_ms)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="psa-an__empty">No timed answers yet.</p>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
