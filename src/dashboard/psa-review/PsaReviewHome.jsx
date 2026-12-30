import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import '../psa/psa.css'
import './PsaReview.css'
import { PSA_SECTIONS } from '../psa/psaSections'
import * as api from './psaReviewApi'
import { filtersFrom, HIGH_RISK_LABELS, reviewPath, SETTING_LABELS, STATE_LABELS } from './reviewText'

const PAGE_SIZE = 50
const day = (v) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(v))
const batchName = (b) => b.run_id || b.filename || 'Import'

function Filter({ label, value, onChange, all, options }) {
  return (
    <label className="field">
      {label}
      <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

/** PSA questions waiting for review: each import with my progress, then a list that can be filtered. */
export default function PsaReviewHome() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [batches, setBatches] = useState(null)
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const filters = filtersFrom(params)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const key = params.toString()

  useEffect(() => {
    const c = new AbortController()
    api
      .listBatches({ signal: c.signal })
      .then((r) => setBatches(r.batches))
      .catch((e) => e.name !== 'AbortError' && setError(e.message))
    return () => c.abort()
  }, [])

  useEffect(() => {
    const c = new AbortController()
    setError('')
    api
      .listItems({ ...filters, page, page_size: PAGE_SIZE }, { signal: c.signal })
      .then(setList)
      .catch((e) => e.name !== 'AbortError' && setError(e.message))
    return () => c.abort()
    // `key` is the address: it holds every filter and the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const setFilter = (name, value) => {
    const next = { ...filters, [name]: value }
    if (!value) delete next[name]
    setParams(next, { replace: true })
  }

  const start = async (batch) => {
    const f = { batch, state: 'to_do' }
    setBusy(true)
    setError('')
    try {
      const { items } = await api.listItems({ ...f, page_size: 1 })
      if (items.length) navigate(reviewPath(items[0].item_version_id, f))
      else setError('Nothing is left to do in this import.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const pages = Math.max(1, Math.ceil((list?.total || 0) / PAGE_SIZE))
  return (
    <div className="psa-root psa-page">
      <header className="psa-pageheader">
        <h1>PSA review</h1>
        <p>
          Answer each question as a learner would, then say it has no problems or report what is wrong. Learners can&apos;t see these
          questions yet.
        </p>
      </header>
      {error ? (
        <p className="validation" role="alert">
          {error}
        </p>
      ) : null}

      {!batches ? (
        error ? null : (
          <LoadingScreen message="Loading questions to review..." inline />
        )
      ) : batches.length === 0 ? (
        <p className="inset">There are no PSA questions to review.</p>
      ) : (
        <section aria-label="Imports" className="psa-rv-batches">
          {batches.map((b) => (
            <article key={b.id} className="sidecard psa-rv-card">
              <h2>{batchName(b)}</h2>
              <p className="small">
                {day(b.created_at)} · {b.total} question{b.total === 1 ? '' : 's'}
              </p>
              <progress aria-label={`Progress in ${batchName(b)}`} max={b.total} value={b.total - b.my_to_do} />
              <p>
                {b.my_checked} checked · {b.my_reported} reported · {b.my_to_do} to do
              </p>
              <div className="psa-rv-row">
                <button type="button" className="primary" disabled={busy || !b.my_to_do} onClick={() => start(b.id)}>
                  {b.my_to_do ? 'Continue' : 'All done'}
                </button>
                <button type="button" className="quietbtn" aria-pressed={filters.batch === b.id} onClick={() => setFilter('batch', b.id)}>
                  Show questions
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {batches?.length ? (
        <section className="sidecard psa-rv-card" aria-labelledby="psa-rv-list">
          <h2 id="psa-rv-list">Questions</h2>
          <div className="psa-rv-filters">
            <Filter
              label="Import"
              all="All imports"
              value={filters.batch}
              onChange={(v) => setFilter('batch', v)}
              options={batches.map((b) => [b.id, `${batchName(b)} (${day(b.created_at)})`])}
            />
            <Filter
              label="Section"
              all="All sections"
              value={filters.section}
              onChange={(v) => setFilter('section', v)}
              options={PSA_SECTIONS.map((s) => [s.code, s.label])}
            />
            <Filter
              label="Setting"
              all="All settings"
              value={filters.setting}
              onChange={(v) => setFilter('setting', v)}
              options={Object.entries(SETTING_LABELS)}
            />
            <Filter
              label="High-risk group"
              all="Any medicine"
              value={filters.high_risk}
              onChange={(v) => setFilter('high_risk', v)}
              options={Object.entries(HIGH_RISK_LABELS)}
            />
            <Filter
              label="My progress"
              all="All"
              value={filters.state}
              onChange={(v) => setFilter('state', v)}
              options={[
                ['to_do', 'Not yet checked by me'],
                ['checked', STATE_LABELS.checked],
                ['reported', STATE_LABELS.reported],
              ]}
            />
          </div>
          <p role="status">{list ? `${list.total} question${list.total === 1 ? '' : 's'}` : 'Loading…'}</p>
          {list?.items.length ? (
            <div className="tablewrap">
              <table aria-labelledby="psa-rv-list">
                <thead>
                  <tr>
                    <th scope="col">Question</th>
                    <th scope="col">Section</th>
                    <th scope="col">Setting</th>
                    <th scope="col">My progress</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((i) => (
                    <tr key={i.item_version_id}>
                      <th scope="row">
                        <Link to={reviewPath(i.item_version_id, filters)}>{i.external_id}</Link>
                      </th>
                      <td>{i.section_label}</td>
                      <td>{SETTING_LABELS[i.primary_setting] ?? i.primary_setting}</td>
                      <td>{STATE_LABELS[i.my_state]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {pages > 1 ? (
            <div className="psa-rv-row">
              <button type="button" disabled={page <= 1} onClick={() => setParams({ ...filters, page: page - 1 })}>
                Previous page
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button type="button" disabled={page >= pages} onClick={() => setParams({ ...filters, page: page + 1 })}>
                Next page
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
