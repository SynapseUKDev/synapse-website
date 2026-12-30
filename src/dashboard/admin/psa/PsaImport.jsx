import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from './psaAdminApi'
import { downloadJson } from './downloadJson'
import { reviewCounts } from './reviewCounts'

function when(v) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v))
  } catch {
    return ''
  }
}

/** Import (T159): Validate (dry run) → Import drafts, and recent imports with Undo. */
export default function PsaImport() {
  const [items, setItems] = useState(null)
  const [manifest, setManifest] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [batches, setBatches] = useState(null)
  const [linksBusy, setLinksBusy] = useState(false)
  const [linksNote, setLinksNote] = useState('')

  const loadBatches = useCallback(async () => {
    try {
      setBatches((await api.listImports({ page: 1 })).batches || [])
    } catch (e) {
      setError(e.message)
      setBatches([])
    }
  }, [])

  useEffect(() => {
    loadBatches()
  }, [loadBatches])

  const run = async (dryRun) => {
    if (!items) {
      setError('Choose an items.jsonl file.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const out = await api.uploadImport(items, manifest, { dryRun })
      if (dryRun) {
        setPreview(out)
        setResult(null)
      } else {
        setResult(out)
        setPreview(null)
        loadBatches()
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const downloadLinks = async () => {
    setLinksBusy(true)
    setLinksNote('')
    setError('')
    try {
      const data = await api.exportTextbookAnchors()
      downloadJson(data, 'psa_textbook_anchors.json')
      setLinksNote(`Downloaded ${data.anchors.length} links.${data.skipped ? ` ${data.skipped} left out because their address can't be used in a question.` : ''}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setLinksBusy(false)
    }
  }

  const undo = async (b) => {
    const reason = window.prompt('Why are you undoing this import?')
    if (!reason) return
    try {
      try {
        await api.undoImport(b.id, reason)
      } catch (e) {
        if (e.code !== 'IMPORT_HAS_REPORTS') throw e
        const { reports, questions } = e.details || {}
        const text = `Reviewers have sent ${reports} report(s) on ${questions} of these questions. Remove the questions and move the reports to the audit log?`
        if (!window.confirm(text)) return
        await api.undoImport(b.id, reason, { confirmReports: true })
      }
      loadBatches()
    } catch (e) {
      setError(e.code === 'IMPORT_IN_USE' ? 'Undo refused: some of these drafts are published, attempted or in a launch batch.' : e.message)
    }
  }

  const summary = preview || result
  return (
    <div className="admin-card psa-ed-section">
      <h2 className="admin-issue-list__title">Import PSA items</h2>
      <p className="admin__muted">
        Upload <code>items.jsonl</code> (psa-item-1.1 records) and optionally <code>manifest.json</code>. Items are stored as drafts; nothing goes
        live. Large generation runs: use <code>npm run job:psa-import</code> (see the PSA generation handoff).
      </p>
      <div className="psa-ed-grid">
        <label>
          items.jsonl
          <input
            type="file"
            accept=".jsonl,application/json,text/plain"
            onChange={(e) => {
              setItems(e.target.files?.[0] || null)
              setPreview(null)
              setResult(null)
            }}
          />
        </label>
        <label>
          manifest.json (optional)
          <input type="file" accept=".json,application/json" onChange={(e) => setManifest(e.target.files?.[0] || null)} />
        </label>
      </div>
      <div className="psa-ed-rowactions">
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={busy || !items} onClick={() => run(true)}>
          {busy && !preview ? 'Checking…' : 'Validate'}
        </button>
        <button type="button" className="admin-btn-issue" disabled={busy || !preview || preview.created_count === 0} onClick={() => run(false)}>
          Import drafts
        </button>
      </div>
      {error ? <div className="admin-alert" role="alert">{error}</div> : null}
      {summary ? (
        <div role="status">
          <p>
            <strong>{preview ? 'Dry run' : 'Imported'}:</strong> {summary.created_count} {preview ? 'to create' : 'created'} ·{' '}
            {summary.skipped_unchanged_count} unchanged · {summary.error_count} rejected
            {result?.batch_id ? (
              <>
                {' '}
                · <Link to={`/dashboard/admin/psa/imports/${result.batch_id}`}>Open report</Link>
              </>
            ) : null}
          </p>
          {summary.errors.length ? (
            <table className="psa-ed-table">
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">Item</th>
                  <th scope="col">Code</th>
                  <th scope="col">Where</th>
                  <th scope="col">Problem</th>
                </tr>
              </thead>
              <tbody>
                {summary.errors.map((e, i) => (
                  <tr key={i}>
                    <td>{e.line}</td>
                    <td>{e.external_id || '—'}</td>
                    <td>{e.code}</td>
                    <td>
                      <code>{e.path}</code>
                    </td>
                    <td>{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>
      ) : null}

      <h3>Textbook links for the question generator</h3>
      <p className="admin__muted">
        The generator links questions to textbook pages using this file. Download it again after adding or renaming pages.
      </p>
      <div className="psa-ed-rowactions">
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={linksBusy} onClick={downloadLinks}>
          {linksBusy ? 'Preparing…' : 'Download textbook links'}
        </button>
      </div>
      {linksNote ? <p role="status">{linksNote}</p> : null}

      <h3>Recent imports</h3>
      {!batches ? (
        <p className="admin__muted">Loading…</p>
      ) : batches.length === 0 ? (
        <p className="admin__muted">No imports yet.</p>
      ) : (
        <table className="psa-ed-table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Source</th>
              <th scope="col">Run ID</th>
              <th scope="col">Env</th>
              <th scope="col">Operator</th>
              <th scope="col">Counts</th>
              <th scope="col">Review</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id}>
                <td>
                  <Link to={`/dashboard/admin/psa/imports/${b.id}`}>{when(b.created_at)}</Link>
                </td>
                <td>{b.source === 'cli' ? 'Command line' : 'Upload'}</td>
                <td>{b.run_id || '—'}</td>
                <td>{b.target_env || '—'}</td>
                <td>{b.operator_label || '—'}</td>
                <td>
                  {b.created_count} created · {b.skipped_unchanged_count} unchanged · {b.error_count} rejected
                </td>
                <td>{reviewCounts(b.review)}</td>
                <td>{b.status === 'undone' ? 'Undone' : 'Applied'}</td>
                <td>
                  {b.status === 'applied' ? (
                    <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => undo(b)}>
                      Undo
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
