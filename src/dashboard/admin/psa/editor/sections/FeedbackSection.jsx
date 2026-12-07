import React from 'react'
import { RowActions, TextArea } from '../fields'
import { moveItem } from '../listOps'
import { SBA_TYPES, fieldId, getIn } from '../psaItemFormModel'

/** Feedback (T155): overall, Quick / Detailed / ELI5, prompts, and per-option / row / field / steps. */
export default function FeedbackSection({ form, onSet, readOnly }) {
  const type = form.item_type
  const options = getIn(form, ['candidate_content', 'options']) || []
  const rows = getIn(form, ['candidate_content', 'prescriptions']) || []
  const steps = getIn(form, ['feedback', 'worked_steps']) || []
  return (
    <div className="psa-ed-section">
      <TextArea form={form} path={['feedback', 'overall']} label="Overall reasoning" onSet={onSet} readOnly={readOnly} rows={4} />
      <TextArea form={form} path={['feedback', 'views', 'quick']} label="Quick explanation" onSet={onSet} readOnly={readOnly} />
      <TextArea form={form} path={['feedback', 'views', 'detailed']} label="Detailed explanation" onSet={onSet} readOnly={readOnly} rows={6} />
      <TextArea form={form} path={['feedback', 'views', 'eli5']} label="ELI5 (plain English)" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
      <TextArea form={form} path={['feedback', 'prompts', 'what_mattered']} label="Prompt: what mattered" onSet={onSet} readOnly={readOnly} rows={2} />
      <TextArea form={form} path={['feedback', 'prompts', 'where_to_check']} label="Prompt: where to check" onSet={onSet} readOnly={readOnly} rows={2} />

      {SBA_TYPES.has(type) ? (
        <fieldset className="psa-ed-fieldset">
          <legend>Per option (all 5)</legend>
          {options.map((o, i) => (
            <TextArea key={o.option_id} form={form} path={['feedback', 'per_option', o.option_id]} label={`${String.fromCharCode(65 + i)}. ${o.text || o.option_id}`} onSet={onSet} readOnly={readOnly} rows={2} />
          ))}
        </fieldset>
      ) : null}

      {type === 'REV' ? (
        <fieldset className="psa-ed-fieldset">
          <legend>Per row (A / B)</legend>
          {rows.map((r) => (
            <div key={r.row_id} className="psa-ed-grid">
              {['A', 'B'].map((t) => (
                <TextArea key={t} form={form} path={['feedback', 'per_row', r.row_id, t]} label={`${r.row_id} ${r.medicine || ''} · ${t}`} onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} rows={2} />
              ))}
            </div>
          ))}
        </fieldset>
      ) : null}

      {type === 'PWS' ? (
        <fieldset className="psa-ed-fieldset">
          <legend>Per field</legend>
          {['product', 'dose', 'route', 'frequency', 'duration'].map((f) => (
            <TextArea key={f} form={form} path={['feedback', 'per_field', f]} label={f} onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} rows={2} />
          ))}
        </fieldset>
      ) : null}

      {type === 'CAL' ? (
        <fieldset className="psa-ed-fieldset" id={fieldId(['feedback', 'worked_steps'])}>
          <legend>Worked steps (in order)</legend>
          {steps.map((s, i) => (
            <div key={i} className="psa-ed-grid">
              <TextArea form={form} path={['feedback', 'worked_steps', i]} label={`Step ${i + 1}`} onSet={onSet} readOnly={readOnly} rows={2} />
              <RowActions index={i} length={steps.length} readOnly={readOnly} label={`step ${i + 1}`} onMove={(a, z) => onSet(['feedback', 'worked_steps'], moveItem(steps, a, z))} onRemove={(x) => onSet(['feedback', 'worked_steps'], steps.filter((_, j) => j !== x))} />
            </div>
          ))}
          {readOnly ? null : (
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['feedback', 'worked_steps'], [...steps, ''])}>
              Add step
            </button>
          )}
        </fieldset>
      ) : null}
    </div>
  )
}
