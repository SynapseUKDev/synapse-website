import React from 'react'
import { NumberField, RowActions, SelectField, TextArea, TextField } from '../fields'
import { listAt, moveItem, withKey } from '../listOps'
import { getIn, optionsInOrder, sortSbaOptions } from '../psaItemFormModel'

/** Answer sections per type (T153). */

const EDITABLE = ['product', 'dose', 'route', 'frequency', 'duration', 'volume', 'rate']

export function PwsAnswerSection({ form, onSet, readOnly }) {
  const editable = getIn(form, ['candidate_content', 'editable_fields']) || []
  const fixed = getIn(form, ['candidate_content', 'fixed_fields']) || {}
  return (
    <div className="psa-ed-section">
      <SelectField
        form={form}
        path={['candidate_content', 'form_type']}
        label="Form type"
        onSet={onSet}
        readOnly={readOnly}
        options={[
          ['hospital_regular', 'Hospital regular medicines'],
          ['hospital_once_only', 'Hospital once-only'],
          ['hospital_iv_fluid', 'Hospital IV fluids'],
          ['general_practice', 'GP prescription'],
        ]}
      />
      <fieldset className="psa-ed-fieldset" id="psa-f-candidate_content-editable_fields">
        <legend>Fields the candidate fills in</legend>
        {EDITABLE.map((f) => (
          <label key={f} className="psa-ed-check">
            <input
              type="checkbox"
              checked={editable.includes(f)}
              disabled={readOnly}
              onChange={(e) =>
                onSet(['candidate_content', 'editable_fields'], e.target.checked ? [...editable, f] : editable.filter((x) => x !== f))
              }
            />
            {f}
          </label>
        ))}
      </fieldset>
      <fieldset className="psa-ed-fieldset">
        <legend>Fixed (pre-filled) fields</legend>
        {Object.entries(fixed).map(([k, v]) => (
          <div key={k} className="psa-ed-grid">
            <span>{k}</span>
            <input aria-label={`Fixed ${k}`} value={v} readOnly={readOnly} onChange={(e) => onSet(['candidate_content', 'fixed_fields', k], e.target.value)} />
            {readOnly ? null : (
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['candidate_content', 'fixed_fields', k], undefined)}>
                Remove
              </button>
            )}
          </div>
        ))}
        {readOnly ? null : (
          <select
            aria-label="Add a fixed field"
            value=""
            onChange={(e) => e.target.value && onSet(['candidate_content', 'fixed_fields', e.target.value], '')}
          >
            <option value="">Add a fixed field…</option>
            {EDITABLE.filter((f) => !(f in fixed)).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        )}
      </fieldset>
    </div>
  )
}

export function RevAnswerSection({ form, onSet, readOnly }) {
  const path = ['candidate_content', 'prescriptions']
  const rows = listAt(form, path)
  const renumber = (list) => list.map((r, i) => ({ ...r, row_id: r.row_id || `rx_${i + 1}` }))
  const nextId = () => {
    const used = new Set(rows.map((r) => r.row_id))
    let n = rows.length + 1
    while (used.has(`rx_${n}`)) n += 1
    return `rx_${n}`
  }
  return (
    <div className="psa-ed-section">
      <h3>Chart rows (6–10)</h3>
      <table className="psa-ed-table">
        <thead>
          <tr>
            <th scope="col">Row</th>
            {['Medicine', 'Dose', 'Route', 'Frequency', 'Notes'].map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r._key || r.row_id}>
              <th scope="row">{r.row_id}</th>
              {['medicine', 'dose', 'route', 'frequency', 'notes'].map((f) => (
                <td key={f}>
                  <input
                    id={`psa-f-candidate_content-prescriptions-${i}-${f}`}
                    aria-label={`${r.row_id} ${f}`}
                    value={r[f] ?? ''}
                    readOnly={readOnly}
                    onChange={(e) => onSet([...path, i, f], f === 'notes' && !e.target.value ? undefined : e.target.value)}
                  />
                </td>
              ))}
              <td>
                <RowActions index={i} length={rows.length} readOnly={readOnly} label={r.row_id} onMove={(a, z) => onSet(path, moveItem(rows, a, z))} onRemove={rows.length > 6 ? (x) => onSet(path, rows.filter((_, j) => j !== x)) : null} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {readOnly || rows.length >= 10 ? null : (
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(path, renumber([...rows, withKey({ row_id: nextId(), medicine: '', dose: '', route: '', frequency: '' })]))}>
          Add row
        </button>
      )}
      {['A', 'B'].map((t) => (
        <fieldset key={t} className="psa-ed-fieldset">
          <legend>Question {t}</legend>
          <TextArea form={form} path={['candidate_content', 'tasks', t, 'text']} label="Question text" onSet={onSet} readOnly={readOnly} rows={2} />
          <NumberField form={form} path={['candidate_content', 'tasks', t, 'required_selection_count']} label="Rows to select (1–3)" onSet={onSet} readOnly={readOnly} min={1} max={3} />
        </fieldset>
      ))}
    </div>
  )
}

export function SbaAnswerSection({ form, onSet, readOnly }) {
  const path = ['candidate_content', 'options']
  const options = listAt(form, path)
  const ordered = optionsInOrder(options)
  return (
    <div className="psa-ed-section">
      <h3>Options (exactly 5)</h3>
      {options.map((o, i) => (
        <div key={o._key || o.option_id} className="psa-ed-option">
          <span className="psa-ed-letter">{String.fromCharCode(65 + i)}</span>
          <TextField form={form} path={[...path, i, 'text']} label={`Option ${String.fromCharCode(65 + i)} (${o.option_id})`} onSet={onSet} readOnly={readOnly} />
          <RowActions index={i} length={options.length} readOnly={readOnly} label={`option ${String.fromCharCode(65 + i)}`} onMove={(a, z) => onSet(path, moveItem(options, a, z))} />
        </div>
      ))}
      <p className={ordered ? 'admin__muted' : 'admin-alert'} role="status">
        {ordered
          ? 'Order check: options are in alphabetical order (number- and Greek-leading texts first).'
          : 'Order check: options must be alphabetical, with number- and Greek-leading texts first.'}
      </p>
      {readOnly || ordered ? null : (
        <button type="button" className="admin-btn-issue" onClick={() => onSet(path, sortSbaOptions(options))}>
          Sort options
        </button>
      )}
    </div>
  )
}

export function CalAnswerSection({ form, onSet, readOnly }) {
  return (
    <div className="psa-ed-section">
      <TextField form={form} path={['candidate_content', 'unit_display']} label="Unit shown to the candidate" onSet={onSet} readOnly={readOnly} placeholder="mL" />
      <TextField
        form={form}
        path={['candidate_content', 'rounding_instruction']}
        label="Rounding instruction (optional)"
        onSet={(p, v) => onSet(p, v || undefined)}
        readOnly={readOnly}
        placeholder="Give your answer to 1 decimal place."
      />
    </div>
  )
}
