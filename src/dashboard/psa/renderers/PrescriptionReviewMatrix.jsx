import React, { useEffect, useState } from 'react'
import PsaPanel from './PsaPanel'
import { capMessage } from '../psaText'

const COLUMNS = [
  { task: 'A', key: 'task_a_row_ids' },
  { task: 'B', key: 'task_b_row_ids' },
]

function useNarrow(maxWidth) {
  const query = `(max-width: ${maxWidth}px)`
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false)
  const [narrow, setNarrow] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(query)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [query])
  return narrow
}

/**
 * REV renderer (T078). One chart with independent A and B columns. Ticking past a column's
 * required count is refused with the cap message and the other column is never touched.
 * Below 420 px rows render as cards with two labelled checkboxes.
 */
export default function PrescriptionReviewMatrix({ rows = [], tasks = {}, value = {}, onChange, onValidation, locked = false }) {
  const narrow = useNarrow(420)
  const selected = {
    task_a_row_ids: value.task_a_row_ids || [],
    task_b_row_ids: value.task_b_row_ids || [],
  }
  const cap = (task) => Number(tasks?.[task]?.required_selection_count) || 1

  const toggle = (col, rowId, checked) => {
    const list = selected[col.key]
    if (checked && !list.includes(rowId)) {
      if (list.length >= cap(col.task)) {
        onValidation?.(capMessage(col.task, cap(col.task)))
        return
      }
      onValidation?.('')
      onChange?.({ ...selected, [col.key]: [...list, rowId] })
    } else if (!checked) {
      onValidation?.('')
      onChange?.({ ...selected, [col.key]: list.filter((id) => id !== rowId) })
    }
  }

  const box = (row, col) => (
    <input
      type="checkbox"
      checked={selected[col.key].includes(row.row_id)}
      disabled={locked}
      aria-label={`${row.medicine}, column ${col.task}`}
      onChange={(e) => toggle(col, row.row_id, e.target.checked)}
    />
  )

  const counts = `A: ${selected.task_a_row_ids.length} of ${cap('A')} · B: ${selected.task_b_row_ids.length} of ${cap('B')}`

  return (
    <PsaPanel title="Current prescriptions" icon="form">
      {narrow ? (
        <div className="revcards">
          {rows.map((row) => (
            <div className="revcard" key={row.row_id}>
              <strong>{row.medicine}</strong>
              <span>
                {row.dose} · {row.route} · {row.frequency}
              </span>
              {row.notes ? <span className="small">{row.notes}</span> : null}
              <div className="revcard-checks">
                {COLUMNS.map((col) => (
                  <label key={col.task}>
                    {box(row, col)} Column {col.task}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="tablewrap" tabIndex={0} aria-label="Scrollable medicines chart">
          <table className="revchart" aria-label="Current prescriptions: independent selection columns A and B">
            <thead>
              <tr>
                {['Medicine', 'Dose', 'Route', 'Frequency', 'A', 'B'].map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.row_id}>
                  <th scope="row">
                    {row.medicine}
                    {row.notes ? <span className="small rownote">{row.notes}</span> : null}
                  </th>
                  <td>{row.dose}</td>
                  <td>{row.route}</td>
                  <td>{row.frequency}</td>
                  {COLUMNS.map((col) => (
                    <td key={col.task}>
                      <label>{box(row, col)}</label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="chartcounts" aria-live="polite">
        {counts}
      </p>
    </PsaPanel>
  )
}
