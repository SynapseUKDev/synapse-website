import React, { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import LoadingScreen from '../../../components/loading/LoadingScreen'
import '../Admin.css'
import * as api from './psaAdminApi'
import { reviewCounts } from './reviewCounts'

/** One import's report (T159): counts and every line's outcome. */
export default function PsaImportBatchPage() {
  const { batchId } = useParams()
  const ctx = useOutletContext() || {}
  const caps = ctx.user?.capabilities || {}
  const allowed = !!(caps.can_manage_psa || caps.is_admin || ctx.user?.is_admin)
  const [batch, setBatch] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!allowed) return
    api
      .getImport(batchId)
      .then(setBatch)
      .catch((e) => setError(e.message))
  }, [batchId, allowed])
  if (!allowed) return <div className="admin"><div className="admin-alert">You need PSA admin access.</div></div>
  if (error) return <div className="admin"><div className="admin-alert">{error}</div></div>
  if (!batch) return <LoadingScreen message="Loading import..." inline />
  return (
    <div className="admin">
      <div className="admin__muted">
        <Link to="/dashboard/admin">Admin</Link> › PSA › Import
      </div>
      <h1 className="admin__title">Import report</h1>
      <p>
        {batch.source === 'cli' ? 'Command line' : 'Upload'}
        {batch.run_id ? ` · run ${batch.run_id}` : ''}
        {batch.target_env ? ` · ${batch.target_env}` : ''} · {batch.created_count} created · {batch.skipped_unchanged_count} unchanged ·{' '}
        {batch.error_count} rejected · {batch.status === 'undone' ? `undone (${batch.undo_reason || ''})` : 'applied'}
      </p>
      <p>Review: {reviewCounts(batch.review)}</p>
      <div className="admin-card">
        <table className="psa-ed-table">
          <thead>
            <tr>
              <th scope="col">Line</th>
              <th scope="col">Item</th>
              <th scope="col">Outcome</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {(batch.results || []).map((r, i) => (
              <tr key={i}>
                <td>{r.line}</td>
                <td>{r.external_id || '—'}</td>
                <td>{r.outcome === 'skipped_unchanged' ? 'Unchanged' : r.outcome === 'created' ? 'Created' : 'Rejected'}</td>
                <td>{r.code ? `${r.code}: ${r.message}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
