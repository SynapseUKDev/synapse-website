import React, { useState } from 'react'
import * as api from './psaAdminApi'

/** The service refuses requests over 1 MB, so stop just under it before sending anything. */
const MAX_REQUEST_BYTES = 1_000_000
const FILE_NAMES = { doses: 'Dose file', durations: 'Duration file' }

/**
 * Upload doses and durations (spec 002): check both files against the version they build on, then
 * create one new version. Create stays off until these exact files and names have passed the check.
 */
export default function PsaDoseUpload({ versions, onCreated }) {
  const [form, setForm] = useState({
    version: '',
    base_version: '',
    source_note: '',
  })
  const [files, setFiles] = useState({ doses: null, durations: null })
  const [checked, setChecked] = useState(null)
  const [problems, setProblems] = useState([])
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState('')

  const changed = () => {
    setChecked(null)
    setProblems([])
    setError('')
    setDone('')
  }
  const field = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    changed()
  }
  const pick = (key) => (e) => {
    setFiles((f) => ({ ...f, [key]: e.target.files?.[0] || null }))
    changed()
  }

  const ready = form.version.trim() && form.base_version && (files.doses || files.durations)

  /** Checking sends the text it read; creating sends that same text, so the file can't change in between. */
  const check = async () => {
    changed()
    setBusy('check')
    try {
      const body = {
        version: form.version.trim(),
        base_version: form.base_version,
        source_note: form.source_note.trim() || undefined,
        doses_csv: files.doses ? await files.doses.text() : undefined,
        durations_csv: files.durations ? await files.durations.text() : undefined,
      }
      if (new Blob([JSON.stringify(body)]).size > MAX_REQUEST_BYTES) {
        setError('These files are too large to send together (the limit is 1 MB). Split the dose file and upload it in parts.')
        return
      }
      setChecked({
        body,
        result: await api.importPrescribing({ ...body, dry_run: true }),
      })
    } catch (e) {
      setProblems(e.details?.problems || [])
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const create = async () => {
    setBusy('create')
    setError('')
    try {
      const out = await api.importPrescribing({
        ...checked.body,
        dry_run: false,
      })
      changed()
      setDone(`Created ${out.version}: ${out.doses_added} doses and ${out.durations_added} durations added.`)
      setForm({ version: '', base_version: '', source_note: '' })
      await onCreated?.(out.version)
    } catch (e) {
      setChecked(null)
      setProblems(e.details?.problems || [])
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const result = checked?.result
  return (
    <section className="psa-gov-panel" aria-label="Upload doses and durations">
      <h3>Upload doses and durations</h3>
      <p className="admin__muted">
        Choose the <code>doses.csv</code> and <code>durations.csv</code> files made by the question generator. Medicines, routes and
        frequencies are copied from the version you start from.
      </p>
      <p className="admin__muted">
        <strong>The new version becomes the one learners search</strong> as soon as it is created. Published questions keep the version they
        were written with.
      </p>
      <div className="psa-ed-grid">
        <label>
          Build on version
          <select value={form.base_version} onChange={field('base_version')}>
            <option value="">Choose a version…</option>
            {(versions || []).map((v) => (
              <option key={v.version} value={v.version}>
                {v.version}
              </option>
            ))}
          </select>
        </label>
        <label>
          Name for the new version
          <input value={form.version} onChange={field('version')} placeholder="drugs-2027-01" />
        </label>
        <label>
          Dose file
          <input type="file" accept=".csv,text/csv" onChange={pick('doses')} />
        </label>
        <label>
          Duration file
          <input type="file" accept=".csv,text/csv" onChange={pick('durations')} />
        </label>
        <label>
          Note (optional)
          <input value={form.source_note} onChange={field('source_note')} maxLength={500} />
        </label>
      </div>
      <div className="psa-ed-rowactions">
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={!ready || !!busy} onClick={check}>
          {busy === 'check' ? 'Checking…' : 'Check files'}
        </button>
        <button type="button" className="admin-btn-issue" disabled={!checked || !!busy} onClick={create}>
          {busy === 'create' ? 'Creating…' : 'Create version'}
        </button>
      </div>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}
      {problems.length ? (
        <table className="psa-ed-table">
          <caption>Problems to fix. Nothing was saved.</caption>
          <thead>
            <tr>
              <th scope="col">File</th>
              <th scope="col">Line</th>
              <th scope="col">Problem</th>
            </tr>
          </thead>
          <tbody>
            {problems.map((p, i) => (
              <tr key={i}>
                <td>{FILE_NAMES[p.file] || p.file}</td>
                <td>{p.line}</td>
                <td>{p.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {result ? (
        <div role="status">
          <p>
            <strong>Files passed.</strong> {result.doses_added} doses and {result.durations_added} durations to add.{' '}
            {result.products_with_doses} of {result.products} medicines will have doses. Nothing is saved yet.
          </p>
          {result.warnings?.length ? (
            <ul>
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {done ? <p role="status">{done}</p> : null}
    </section>
  )
}
