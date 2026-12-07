import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import './psa.css'
import * as psaApi from './psaApi'

/**
 * PSA analytics (T123, FR-056 to FR-058). Every figure is marks earned / marks available from the
 * server's effective scores; pending marks are shown apart and withdrawn items are excluded.
 * Active time is an estimate and never graded.
 */

function fmtPct(p) {
  return p === null || p === undefined ? '—' : `${p}%`
}

function fmtTime(ms) {
  if (!ms) return '—'
  const s = Math.round(ms / 1000)
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`
}

function Meter({ percent }) {
  if (percent === null || percent === undefined) return null
  return (
    <span className="psa-meter" aria-hidden="true">
      <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </span>
  )
}

function MarksTable({ title, rows, firstColumn = 'Group', empty = 'No marked answers yet.' }) {
  return (
    <section className="sidecard">
      <h2>{title}</h2>
      {rows?.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{firstColumn}</th>
                <th scope="col">Questions</th>
                <th scope="col">Marks</th>
                <th scope="col">Score</th>
                <th scope="col">Awaiting marking</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td>{r.items}</td>
                  <td>
                    {r.awarded} / {r.max}
                  </td>
                  <td>
                    <span className="psa-pctcell">
                      {fmtPct(r.percent)}
                      <Meter percent={r.percent} />
                    </span>
                  </td>
                  <td>{r.pending_max ? `${r.pending_max} marks` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="sidetext">{empty}</p>
      )}
    </section>
  )
}

/** Single-series trend: one hue, 2px line, 8px focusable markers with a tooltip. */
function TrendChart({ points }) {
  const [hover, setHover] = useState(null)
  const valid = points.filter((p) => p.percent !== null)
  if (valid.length < 2) return <p className="sidetext">The trend appears after two finished sets.</p>
  const W = 640
  const H = 180
  const pad = { l: 36, r: 12, t: 12, b: 24 }
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (valid.length - 1)
  const y = (p) => pad.t + ((100 - p) * (H - pad.t - pad.b)) / 100
  const d = valid.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.percent)}`).join(' ')
  const active = hover !== null ? valid[hover] : null
  return (
    <div className="psa-trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Score by finished set, oldest to newest">
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line className="psa-grid" x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} />
            <text className="psa-axis" x={pad.l - 6} y={y(g) + 4} textAnchor="end">
              {g}%
            </text>
          </g>
        ))}
        <path className="psa-trendline" d={d} />
        {valid.map((p, i) => (
          <circle
            key={i}
            className="psa-trendpoint"
            cx={x(i)}
            cy={y(p.percent)}
            r={hover === i ? 6 : 4}
            tabIndex={0}
            aria-label={`Set ${i + 1}: ${p.percent}% (${p.awarded} of ${p.max} marks)`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          />
        ))}
      </svg>
      <p className="psa-tooltip" aria-live="polite">
        {active ? `Set ${hover + 1} · ${new Date(active.at).toLocaleDateString()} · ${active.percent}% (${active.awarded} / ${active.max} marks)` : 'Hover or focus a point for details.'}
      </p>
    </div>
  )
}

export default function PsaAnalytics() {
  const [view, setView] = useState('latest')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    setData(null)
    psaApi
      .getMyAnalytics({ view })
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e?.message || 'Could not load your analytics.'))
    return () => {
      live = false
    }
  }, [view])

  return (
    <div className="psa-root psa-page">
      <header className="psa-pageheader">
        <div className="overbrand">
          <Link to="/dashboard/psa">PSA</Link> <span>/</span> Analytics
        </div>
        <h1 className="pagetitle">Your PSA performance</h1>
        <p className="sidetext">Marks earned out of marks available. Withdrawn questions are left out.</p>
      </header>
      <div className="seg" role="group" aria-label="Which attempt to count">
        <button type="button" aria-pressed={view === 'latest'} onClick={() => setView('latest')}>
          Latest attempt
        </button>
        <button type="button" aria-pressed={view === 'first'} onClick={() => setView('first')}>
          First attempt
        </button>
      </div>
      {error ? (
        <p className="validation" role="alert">
          {error}
        </p>
      ) : null}
      {!data && !error ? <LoadingScreen message="Loading analytics..." inline /> : null}
      {data ? (
        <>
          <section className="sidecard psa-totals">
            <div className="metrics">
              <div>
                <strong>{fmtPct(data.overall.percent)}</strong>
                <small>
                  {data.overall.awarded} / {data.overall.max} marks
                </small>
              </div>
              <div>
                <strong>{data.overall.unique_items}</strong>
                <small>Questions answered</small>
              </div>
              <div>
                <strong>{data.pending_marks || 0}</strong>
                <small>Marks awaiting marking</small>
              </div>
            </div>
          </section>
          <section className="sidecard">
            <h2>Trend</h2>
            <TrendChart points={data.overall.trend} />
          </section>
          <MarksTable title="By section" rows={data.by_section} firstColumn="Section" />
          <MarksTable title="By clinical setting" rows={data.by_setting} firstColumn="Setting" />
          <MarksTable title="High-risk medicines" rows={data.by_high_risk} firstColumn="Group" empty="No high-risk questions answered yet." />
          <MarksTable title="By condition" rows={data.by_condition} firstColumn="Condition" empty="No tagged conditions yet." />
          <MarksTable title="By drug group" rows={data.by_drug_group} firstColumn="Drug group" empty="No tagged drug groups yet." />
          <section className="sidecard">
            <h2>Answer components</h2>
            {Object.keys(data.components || {}).length ? (
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Section</th>
                      <th scope="col">Component</th>
                      <th scope="col">Marks</th>
                      <th scope="col">Full marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(data.components).flatMap(([type, list]) =>
                      list.map((c) => (
                        <tr key={`${type}-${c.key}`}>
                          <td>{type}</td>
                          <th scope="row">{c.label}</th>
                          <td>
                            {c.awarded} / {c.max} ({fmtPct(c.percent)})
                          </td>
                          <td>
                            {c.correct} of {c.of}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="sidetext">No marked answers yet.</p>
            )}
          </section>
          <section className="sidecard">
            <h2>Median time per item</h2>
            <p className="small">{data.time.note}</p>
            <div className="tablewrap">
              <table>
                <tbody>
                  <tr>
                    <th scope="row">All sections</th>
                    <td>{fmtTime(data.time.median_active_ms)}</td>
                  </tr>
                  {data.time.by_section.map((t) => (
                    <tr key={t.key}>
                      <th scope="row">{t.label}</th>
                      <td>{fmtTime(t.median_active_ms)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  )
}
