import React, { useCallback, useEffect, useState } from 'react'
import * as api from './psaAdminApi'
import { downloadJson } from './downloadJson'
import PsaDoseUpload from './PsaDoseUpload'

function when(v) {
  if (!v) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(v))
  } catch {
    return ''
  }
}

const HIGH_RISK = {
  opioids: 'Opioids',
  anticoagulants: 'Anticoagulants',
  insulins: 'Insulins',
  antibiotics: 'Antibiotics',
  infusion_fluids: 'Infusion fluids',
}

const KINDS = [
  ['product', 'Products'],
  ['route', 'Routes'],
  ['frequency', 'Frequencies'],
  ['duration', 'Durations'],
]

/**
 * Vocabulary (T176): versions, browsing products and choices, and importing a new version from CSV.
 * An import always creates a new version; old versions and their IDs never change, so earlier
 * prescriptions keep resolving.
 */
export default function PsaVocabulary() {
  const [versions, setVersions] = useState(null)
  const [version, setVersion] = useState('')
  const [kind, setKind] = useState('product')
  const [q, setQ] = useState('')
  const [entries, setEntries] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    version: '',
    base_version: '',
    kind: 'product',
    source_note: '',
  })
  const [csv, setCsv] = useState('')
  const [busy, setBusy] = useState(false)

  const loadVersions = useCallback(async () => {
    try {
      const v = (await api.listVocabVersions()).versions || []
      setVersions(v)
      setVersion((cur) => cur || v[0]?.version || '')
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    loadVersions()
  }, [loadVersions])

  useEffect(() => {
    if (!version) return undefined
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const out = await api.vocabEntries(version, kind, q.trim())
        if (!cancelled) setEntries(out.items || [])
      } catch (e) {
        if (!cancelled) setError(e.message)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [version, kind, q])

  const downloadExport = async (name) => {
    setError('')
    setMessage('')
    try {
      downloadJson(await api.exportVocabulary(name), `psa_vocabulary_${name}.json`)
      setMessage(`Downloaded ${name}. Put the file in the question generator's data/exports folder.`)
    } catch (e) {
      setError(e.message)
    }
  }

  const readFile = async (file) => {
    if (!file) return
    setCsv(await file.text())
  }

  const runImport = async () => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const out = await api.importVocabulary({
        version: form.version.trim(),
        base_version: form.base_version || null,
        kind: form.kind,
        csv,
        source_note: form.source_note.trim() || undefined,
      })
      setMessage(`Created ${out.version}: ${out.products} products, ${out.choices} choices.`)
      setCsv('')
      setForm((f) => ({ ...f, version: '' }))
      await loadVersions()
      setVersion(out.version)
    } catch (e) {
      const problems = e.details?.problems
      setError(problems ? `${e.message} ${problems.map((p) => `line ${p.line}: ${p.message}`).join('; ')}` : e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-card psa-ed-section">
      <h2 className="admin-issue-list__title">Prescribing vocabulary</h2>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}

      <div className="psa-ed-tablewrap">
        <table className="psa-ed-table">
          <caption>Versions</caption>
          <thead>
            <tr>
              <th scope="col">Version</th>
              <th scope="col">Status</th>
              <th scope="col">Products</th>
              <th scope="col">Routes</th>
              <th scope="col">Frequencies</th>
              <th scope="col">Durations</th>
              <th scope="col">Created</th>
              <th scope="col">File</th>
            </tr>
          </thead>
          <tbody>
            {(versions || []).map((v) => (
              <tr key={v.version} aria-current={version === v.version ? 'true' : undefined}>
                <th scope="row">
                  <button type="button" className="psa-gov-link" onClick={() => setVersion(v.version)}>
                    {v.version}
                  </button>
                </th>
                <td>{v.status}</td>
                <td>{v.products}</td>
                <td>{v.route}</td>
                <td>{v.frequency}</td>
                <td>{v.duration}</td>
                <td>{when(v.created_at)}</td>
                <td>
                  <button
                    type="button"
                    className="admin-btn-issue admin-btn-issue--ghost"
                    aria-label={`Download export of ${v.version}`}
                    onClick={() => downloadExport(v.version)}
                  >
                    Download export
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {version ? (
        <section className="psa-gov-panel" aria-label={`Browse ${version}`}>
          <h3>Browse {version}</h3>
          <div className="admin-subtabs" role="tablist" aria-label="Vocabulary kind">
            {KINDS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={kind === k}
                className={kind === k ? 'is-active' : ''}
                onClick={() => setKind(k)}
              >
                {l}
              </button>
            ))}
          </div>
          <label>
            Search
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or label" />
          </label>
          <div className="psa-ed-tablewrap">
            <table className="psa-ed-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">{kind === 'product' ? 'Name' : 'Label'}</th>
                  <th scope="col">Search aliases</th>
                  {kind === 'product' ? (
                    <>
                      <th scope="col">Drug class</th>
                      <th scope="col">High-risk group</th>
                      <th scope="col">Doses</th>
                    </>
                  ) : null}
                  <th scope="col">Active</th>
                </tr>
              </thead>
              <tbody>
                {(entries || []).map((e) => (
                  <tr key={e.id ?? e.choice_id}>
                    <td>
                      <code>{e.id ?? e.choice_id}</code>
                    </td>
                    <th scope="row">{e.name ?? e.label}</th>
                    <td>{(e.aliases || []).join(', ')}</td>
                    {kind === 'product' ? (
                      <>
                        <td>{e.drug_class || '—'}</td>
                        <td>{e.high_risk_group ? HIGH_RISK[e.high_risk_group] || e.high_risk_group : '—'}</td>
                        <td>{(e.dose_choices || []).map((d) => d.label).join(', ') || '—'}</td>
                      </>
                    ) : null}
                    <td>{e.active ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <PsaDoseUpload
        versions={versions}
        onCreated={async (name) => {
          await loadVersions()
          setVersion(name)
        }}
      />

      <section className="psa-gov-panel" aria-label="Import a new version">
        <h3>Import a new version</h3>
        <p className="admin__muted">
          For products, upload the EduSynapse drug list as it is (
          <code>drug_name,drug_class,mechanism_of_action,in_psa_high_risk_group,psa_high_risk_group</code>): IDs are made from the drug
          names, so existing drugs keep their IDs. Routes, frequencies and durations use <code>choice_id,label,search_aliases</code>{' '}
          (aliases separated by <code>|</code>). Rows are added on top of the version you start from, and the newest active version is the
          one learners see.
        </p>
        <div className="psa-ed-grid">
          <label>
            New version name
            <input value={form.version} onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))} placeholder="2027-01-v2" />
          </label>
          <label>
            Start from
            <select value={form.base_version} onChange={(e) => setForm((f) => ({ ...f, base_version: e.target.value }))}>
              <option value="">Empty</option>
              {(versions || []).map((v) => (
                <option key={v.version} value={v.version}>
                  {v.version}
                </option>
              ))}
            </select>
          </label>
          <label>
            CSV contains
            <select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>
              {KINDS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Source note
            <input value={form.source_note} onChange={(e) => setForm((f) => ({ ...f, source_note: e.target.value }))} />
          </label>
          <label>
            CSV file
            <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} />
          </label>
        </div>
        {csv ? <p className="admin__muted">{csv.split(/\r?\n/).filter(Boolean).length - 1} row(s) ready.</p> : null}
        <button type="button" className="admin-btn-issue" disabled={busy || !form.version.trim() || !csv} onClick={runImport}>
          {busy ? 'Importing…' : 'Create version'}
        </button>
      </section>
    </div>
  )
}
