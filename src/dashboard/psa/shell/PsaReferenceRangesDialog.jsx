import React, { useEffect, useState } from 'react'
import { authenticatedFetch } from '../../../auth/token'
import PsaDialog from './PsaDialog'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

/**
 * Reference ranges (T118): the platform's neutral reference ranges (GET /reference-ranges). For a
 * DAT item, the item's own supplied intervals are shown first: those are the ones to use.
 */
export default function PsaReferenceRangesDialog({ open, onClose, itemIntervals = [] }) {
  const [groups, setGroups] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open || groups) return
    authenticatedFetch(`${API_BASE}/reference-ranges`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('load'))))
      .then((d) => setGroups(d.groups || []))
      .catch(() => setError('Reference ranges could not be loaded.'))
  }, [open, groups])
  return (
    <PsaDialog open={open} title="Reference ranges" onClose={onClose}>
      {itemIntervals.length ? (
        <>
          <h3>This question's reference intervals</h3>
          <table>
            <tbody>
              {itemIntervals.map((r, i) => (
                <tr key={i}>
                  <th scope="row">{r.name}</th>
                  <td>
                    {r.ref_interval}
                    {r.unit ? ` ${r.unit}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
      {error ? <p className="validation">{error}</p> : null}
      {groups === null && !error ? <p className="small">Loading…</p> : null}
      {(groups || []).map((g) => (
        <details key={g.id}>
          <summary>{g.title}</summary>
          <table>
            <tbody>
              {g.items.map((it, i) => (
                <tr key={i}>
                  <th scope="row">
                    {it.analyte}
                    {it.population ? <span className="small"> ({it.population})</span> : null}
                  </th>
                  <td>
                    {it.value_text}
                    {it.unit ? ` ${it.unit}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </PsaDialog>
  )
}
