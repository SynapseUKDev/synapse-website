import React, { useState } from 'react'
import * as api from '../../psaAdminApi'

/** Draft images (T156): upload with alt text, reorder, edit credit/alt, remove. Saved straight to the draft. */
export default function ImagesSection({ versionId, assets = [], urls = {}, revision, readOnly, onSaved }) {
  const [file, setFile] = useState(null)
  const [alt, setAlt] = useState('')
  const [credit, setCredit] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [list, setList] = useState(assets)

  if (!versionId) return <p className="admin__muted">Save the draft once before adding images.</p>

  const upload = async (e) => {
    e.preventDefault()
    if (!file || !alt.trim()) {
      setError('Choose an image and write alt text.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.uploadAsset(versionId, file, { altText: alt.trim(), credit: credit.trim() || undefined })
      setFile(null)
      setAlt('')
      setCredit('')
      onSaved?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const save = async (next) => {
    setBusy(true)
    setError('')
    try {
      await api.updateAssets(
        versionId,
        revision,
        next.map((a, i) => ({ asset_id: a.asset_id, alt_text: a.alt_text, credit: a.credit || null, display_order: i + 1 }))
      )
      onSaved?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="psa-ed-section">
      {error ? <div className="admin-alert" role="alert">{error}</div> : null}
      {list.length === 0 ? <p className="admin__muted">No images.</p> : null}
      {list.map((a, i) => (
        <div key={a.asset_id} className="admin-card psa-ed-block psa-ed-image">
          {urls[a.asset_id] ? <img src={urls[a.asset_id]} alt={a.alt_text} /> : null}
          <div className="psa-ed-grid">
            <label>
              Alt text
              <input value={a.alt_text} readOnly={readOnly} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, alt_text: e.target.value } : x)))} />
            </label>
            <label>
              Credit
              <input value={a.credit || ''} readOnly={readOnly} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, credit: e.target.value } : x)))} />
            </label>
          </div>
          {readOnly ? null : (
            <div className="psa-ed-rowactions">
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={busy || i === 0} onClick={() => save(list.map((x, j, arr) => (j === i - 1 ? arr[i] : j === i ? arr[i - 1] : x)))}>
                Move up
              </button>
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={busy} onClick={() => save(list)}>
                Save details
              </button>
              <button type="button" className="admin-btn-issue admin-btn-issue--danger" disabled={busy} onClick={() => save(list.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          )}
        </div>
      ))}
      {readOnly ? null : (
        <form className="admin-card psa-ed-block" onSubmit={upload}>
          <h4>Add an image</h4>
          <label>
            Image (PNG, JPEG, WebP or SVG, 5 MB max)
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <label>
            Alt text (required)
            <input value={alt} onChange={(e) => setAlt(e.target.value)} />
          </label>
          <label>
            Credit (optional)
            <input value={credit} onChange={(e) => setCredit(e.target.value)} />
          </label>
          <button type="submit" className="admin-btn-issue" disabled={busy}>
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </form>
      )}
    </div>
  )
}
