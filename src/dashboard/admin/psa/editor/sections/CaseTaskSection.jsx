import React from 'react'
import { NumberField, RowActions, SelectField, TextArea, TextField } from '../fields'
import { listAt, moveItem, withKey } from '../listOps'
import { SETTINGS } from '../psaItemFormModel'

const KINDS = [
  'presenting_complaint',
  'history',
  'examination',
  'observations',
  'investigations',
  'results',
  'drug_history',
  'record',
  'instructions',
  'alert',
].map((k) => [k, k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())])

/** Case & task (T152). Results rows have no "abnormal" toggle: candidates judge the values. */
export default function CaseTaskSection({ form, onSet, readOnly }) {
  const blocksPath = ['candidate_content', 'case', 'blocks']
  const blocks = listAt(form, blocksPath)
  const setBlocks = (list) => onSet(blocksPath, list)
  return (
    <div className="psa-ed-section">
      <h3>Patient</h3>
      <div className="psa-ed-grid">
        <NumberField form={form} path={['candidate_content', 'case', 'patient', 'age']} label="Age (years)" onSet={onSet} readOnly={readOnly} min={0} max={130} />
        <SelectField
          form={form}
          path={['candidate_content', 'case', 'patient', 'sex']}
          label="Sex"
          onSet={onSet}
          readOnly={readOnly}
          allowEmpty
          options={[
            ['female', 'Female'],
            ['male', 'Male'],
            ['other', 'Other'],
          ]}
        />
        <NumberField form={form} path={['candidate_content', 'case', 'patient', 'weight_kg']} label="Weight (kg)" onSet={onSet} readOnly={readOnly} min={0} max={400} />
      </div>

      <h3>Case blocks</h3>
      {blocks.map((b, i) => {
        const base = [...blocksPath, i]
        const usesRows = Array.isArray(b.rows)
        return (
          <fieldset key={b._key || i} className="admin-card psa-ed-block">
            <legend>
              Block {i + 1}
              <RowActions index={i} length={blocks.length} readOnly={readOnly} label={`block ${i + 1}`} onMove={(a, z) => setBlocks(moveItem(blocks, a, z))} onRemove={blocks.length > 1 ? (x) => setBlocks(blocks.filter((_, j) => j !== x)) : null} />
            </legend>
            <div className="psa-ed-grid">
              <SelectField form={form} path={[...base, 'kind']} label="Kind" onSet={onSet} readOnly={readOnly} options={KINDS} />
              <TextField form={form} path={[...base, 'title']} label="Title" onSet={onSet} readOnly={readOnly} />
              <div className="admin-form__row psa-ed-field">
                <label htmlFor={`psa-blockmode-${i}`}>Content</label>
                <select
                  id={`psa-blockmode-${i}`}
                  value={usesRows ? 'rows' : 'text'}
                  disabled={readOnly}
                  onChange={(e) => {
                    const next = { ...b }
                    if (e.target.value === 'rows') {
                      delete next.text
                      next.rows = [{ name: '', value: '', unit: '', ref_interval: '' }]
                    } else {
                      delete next.rows
                      next.text = ''
                    }
                    onSet(base, next)
                  }}
                >
                  <option value="text">Text</option>
                  <option value="rows">Results rows</option>
                </select>
              </div>
            </div>
            {usesRows ? (
              <table className="psa-ed-table">
                <thead>
                  <tr>
                    <th scope="col">Test</th>
                    <th scope="col">Value</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Reference interval</th>
                    <th scope="col">Sampled</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, j) => (
                    <tr key={j}>
                      {['name', 'value', 'unit', 'ref_interval', 'sampled_at'].map((f) => (
                        <td key={f}>
                          <input
                            id={`psa-f-candidate_content-case-blocks-${i}-rows-${j}-${f}`}
                            aria-label={`Row ${j + 1} ${f.replace('_', ' ')}`}
                            value={r[f] ?? ''}
                            readOnly={readOnly}
                            onChange={(e) => onSet([...base, 'rows', j, f], e.target.value || undefined)}
                          />
                        </td>
                      ))}
                      <td>
                        {readOnly ? null : (
                          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet([...base, 'rows'], b.rows.filter((_, k) => k !== j))} aria-label={`Remove row ${j + 1}`}>
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <TextArea form={form} path={[...base, 'text']} label="Text" onSet={onSet} readOnly={readOnly} rows={4} />
            )}
            {usesRows && !readOnly ? (
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet([...base, 'rows'], [...b.rows, { name: '', value: '' }])}>
                Add row
              </button>
            ) : null}
          </fieldset>
        )
      })}
      {readOnly ? null : (
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => setBlocks([...blocks, withKey({ kind: 'history', title: '', text: '' })])}>
          Add case block
        </button>
      )}

      <h3>Task</h3>
      <TextArea form={form} path={['candidate_content', 'task', 'lead_in']} label="Lead-in" onSet={onSet} readOnly={readOnly} />
      <TextField form={form} path={['candidate_content', 'task', 'hint']} label="Hint (optional)" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
      <SelectField
        form={form}
        path={['candidate_content', 'task', 'recipient']}
        label="Recipient (optional)"
        onSet={onSet}
        readOnly={readOnly}
        allowEmpty
        options={[
          ['patient', 'Patient'],
          ['carer', 'Carer'],
          ['professional', 'Professional'],
        ]}
      />
      <SelectField form={form} path={['taxonomy', 'primary_setting']} label="Primary setting" onSet={onSet} readOnly={readOnly} options={SETTINGS} />
    </div>
  )
}
