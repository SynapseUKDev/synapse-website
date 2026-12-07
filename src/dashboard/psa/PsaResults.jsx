import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import './psa.css'
import * as psaApi from './psaApi'
import { PRODUCT_DISCLAIMER, READINESS_BANDS, STATE_WORDS } from './psaText'

/**
 * Set results (T101): totals (marked provisional while items await marking), marks by section and
 * every position. "Awaiting marking" and "Withdrawn" are always words, never 0 (FR-051).
 */
export default function PsaResults() {
  const { sessionId } = useParams()
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)
  const [queueBusy, setQueueBusy] = useState(null)

  useEffect(() => {
    let live = true
    psaApi
      .getResults(sessionId)
      .then((r) => live && setResults(r))
      .catch((e) => live && setError(e))
    return () => {
      live = false
    }
  }, [sessionId])

  if (error) {
    return (
      <div className="psa-root psa-page">
        <p className="validation" role="alert">
          {error.code === 'RESULTS_NOT_RELEASED' ? 'Results are available when you finish the set.' : error.message}
        </p>
        <Link to={`/dashboard/psa/session/${sessionId}`}>Return to the set</Link>
      </div>
    )
  }
  if (!results) return <LoadingScreen message="Loading results..." inline />

  const toggleQueue = async (p) => {
    setQueueBusy(p.position)
    try {
      await psaApi.setManualReview(sessionId, p.position, !p.in_review_queue)
      setResults((r) => ({
        ...r,
        positions: r.positions.map((x) => (x.position === p.position ? { ...x, in_review_queue: !p.in_review_queue } : x)),
      }))
    } catch {
      // Leave the toggle as it was; the next load shows the true state.
    } finally {
      setQueueBusy(null)
    }
  }

  const t = results.totals || {}
  return (
    <div className="psa-root psa-page">
      <header className="psa-pageheader">
        <div className="overbrand">
          <Link to="/dashboard/psa">PSA</Link> <span>/</span> Results
        </div>
        <h1 className="pagetitle">Set summary</h1>
        <p className="sidetext">
          {results.mode === 'exam' ? 'Exam mode' : 'Tutor mode'} · {results.positions.length} questions
          {results.status === 'expired' ? ' · finished when time ran out' : ''}
          {results.status === 'active' ? ' · still in progress' : ''}
        </p>
      </header>

      <section className="sidecard psa-totals">
        <div className="metrics">
          <div>
            <strong>
              {t.awarded} / {t.resolved_max}
            </strong>
            <small>Marks{t.provisional ? ' (provisional)' : ''}</small>
          </div>
          <div>
            <strong>{t.percent_resolved === null || t.percent_resolved === undefined ? '—' : `${t.percent_resolved}%`}</strong>
            <small>Of marked questions</small>
          </div>
          <div>
            <strong>{t.pending_max || 0}</strong>
            <small>Marks awaiting marking</small>
          </div>
        </div>
        {t.provisional ? (
          <p className="inset">Some answers are awaiting marking. Your total will update when they are reviewed.</p>
        ) : null}
        {t.excluded_max ? <p className="small">Withdrawn questions ({t.excluded_max} marks) don't count towards your total.</p> : null}
      </section>

      {results.adjustment_notice ? (
        <section className="sidecard psa-notice" role="status">
          <h2>Marks updated after review</h2>
          <p className="sidetext">{results.adjustment_notice}</p>
        </section>
      ) : null}

      {results.readiness ? (
        <section className="sidecard psa-readiness" aria-labelledby="psa-readiness-title">
          <h2 id="psa-readiness-title">Indicative readiness</h2>
          <p className="psa-readiness__band">
            <strong>{READINESS_BANDS[results.readiness.band] || results.readiness.band}</strong>
            <span> · {results.readiness.percent}% of 200 marks</span>
          </p>
          <p className="small">{results.readiness.disclaimer}</p>
        </section>
      ) : null}

      <section className="sidecard">
        <h2>By section</h2>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col">Questions</th>
                <th scope="col">Marks</th>
              </tr>
            </thead>
            <tbody>
              {results.by_section.map((s) => (
                <tr key={s.code}>
                  <th scope="row">{s.label}</th>
                  <td>{s.items}</td>
                  <td>
                    {s.awarded} / {s.max}
                    {s.pending_max ? ` · ${s.pending_max} awaiting marking` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sidecard">
        <h2>Questions</h2>
        <ol className="psa-resultlist">
          {results.positions.map((p) => (
            <li key={p.position} className="psa-resultrow">
              <Link to={`/dashboard/psa/session/${sessionId}?p=${p.position}`} aria-label={`Review question ${p.position}, ${p.section_label}`}>
                <span>
                  {p.position}. {p.section_label}
                  {p.flagged ? ' · flagged' : ''}
                  {p.adjusted ? ' · updated after review' : ''}
                </span>
                <span>
                  {p.state === 'pending'
                    ? 'Awaiting marking'
                    : p.state === 'withdrawn'
                      ? 'Withdrawn'
                      : p.released
                        ? `${p.awarded} / ${p.max} · ${STATE_WORDS[p.state] || p.state}`
                        : STATE_WORDS[p.state] || p.state}
                </span>
              </Link>
              {p.released && p.state !== 'withdrawn' ? (
                <label className="psa-queuetoggle">
                  <input
                    type="checkbox"
                    checked={!!p.in_review_queue}
                    disabled={queueBusy === p.position}
                    onChange={() => toggleQueue(p)}
                  />
                  In review queue
                </label>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
      <div className="dialogactions">
        <Link className="primary psa-linkbutton" to="/dashboard/psa">
          Start another set
        </Link>
      </div>
      <p className="psa-disclaimer small">{PRODUCT_DISCLAIMER}</p>
    </div>
  )
}
