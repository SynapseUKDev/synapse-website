import React from 'react'
import { Link } from 'react-router-dom'

function when(v) {
  try {
    return v ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—'
  } catch {
    return v || '—'
  }
}

/** Versions, origins, import batch / run id, audit and report counts (T156). */
export default function HistorySection({ item, currentVersionId }) {
  if (!item) return <p className="admin__muted">History appears once the item is saved.</p>
  return (
    <div className="psa-ed-section">
      <p>
        {item.open_reports} open report{item.open_reports === 1 ? '' : 's'} · {item.attempts} attempt{item.attempts === 1 ? '' : 's'}
        {item.holds?.length ? ' · currently withdrawn' : ''}
      </p>
      <table className="psa-ed-table">
        <thead>
          <tr>
            <th scope="col">Version</th>
            <th scope="col">Origin</th>
            <th scope="col">Published</th>
            <th scope="col">Validation</th>
            <th scope="col">Import</th>
          </tr>
        </thead>
        <tbody>
          {item.versions.map((v) => (
            <tr key={v.version_id} aria-current={v.version_id === currentVersionId ? 'true' : undefined}>
              <th scope="row">
                <Link to={`/dashboard/admin/psa/items/${item.item_id}?v=${v.version_id}`}>v{v.version_number}</Link>
                {v.is_open_draft ? ' (draft)' : ''}
              </th>
              <td>{v.origin}</td>
              <td>{when(v.published_at)}</td>
              <td>{v.validation_passed ? 'Passing' : 'Issues'}</td>
              <td>
                {v.import_batch_id ? <Link to={`/dashboard/admin/psa/imports/${v.import_batch_id}`}>{v.run_id || 'batch'}</Link> : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>Audit</h4>
      <ul className="psa-ed-audit">
        {item.audit.map((e, i) => (
          <li key={i}>
            {when(e.created_at)} · {e.event_type}
            {e.after?.release_note ? ` · “${e.after.release_note}”` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
