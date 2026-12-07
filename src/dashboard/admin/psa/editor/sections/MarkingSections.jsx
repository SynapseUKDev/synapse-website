import React, { useState } from 'react'
import { NumberField, RowActions, SelectField, TextField } from '../fields'
import { listAt, moveItem, withKey } from '../listOps'
import { fieldId, getIn } from '../psaItemFormModel'
import VocabPicker from './VocabPicker'

/** Marking sections per type (T154). */

const OUTCOMES = [
  ['correct', 'Correct'],
  ['incorrect', 'Incorrect'],
  ['dangerous', 'Dangerous'],
  ['ineffective', 'Ineffective'],
  ['acceptable', 'Acceptable'],
]
const TUPLE_FIELDS = [
  ['product_id', 'product', 'Medicine'],
  ['dose_choice_id', null, 'Dose'],
  ['route_id', 'route', 'Route'],
  ['frequency_id', 'frequency', 'Frequency'],
  ['duration_choice_id', 'duration', 'Duration'],
]

function TupleEditor({ form, path, onSet, readOnly, version, doseChoices }) {
  const when = getIn(form, path) || {}
  const set = (k, v) => onSet([...path, k], v === null ? undefined : v)
  return (
    <div className="psa-ed-grid">
      {TUPLE_FIELDS.map(([key, kind, label]) =>
        kind ? (
          <VocabPicker
            key={key}
            id={fieldId([...path, key])}
            label={label}
            kind={kind}
            version={version}
            value={when[key]}
            readOnly={readOnly}
            onPick={(it) => set(key, it?.id ?? null)}
          />
        ) : (
          <div key={key} className="admin-form__row psa-ed-field">
            <label htmlFor={fieldId([...path, key])}>{label}</label>
            <select id={fieldId([...path, key])} value={when[key] ?? ''} disabled={readOnly} onChange={(e) => set(key, e.target.value || null)}>
              <option value="">Any</option>
              {(doseChoices[when.product_id] || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
              {when[key] && !(doseChoices[when.product_id] || []).some((d) => d.id === when[key]) ? <option value={when[key]}>{when[key]}</option> : null}
            </select>
          </div>
        )
      )}
    </div>
  )
}

function OutcomesEditor({ form, path, onSet, readOnly }) {
  const value = getIn(form, path) || {}
  return (
    <div className="psa-ed-grid">
      {['dose', 'route', 'frequency', 'duration'].map((f) => (
        <SelectField key={f} form={{ v: value }} path={['v', f]} label={`${f} outcome`} allowEmpty onSet={(_p, v) => onSet([...path, f], v)} readOnly={readOnly} options={OUTCOMES} />
      ))}
    </div>
  )
}

function RuleList({ form, onSet, readOnly, listKey, title, version, doseChoices, withMarks, withReason }) {
  const path = ['mark_scheme', listKey]
  const rules = listAt(form, path)
  return (
    <fieldset className="psa-ed-fieldset">
      <legend>{title}</legend>
      {rules.map((r, i) => (
        <div key={r._key || i} className="admin-card psa-ed-block">
          <div className="psa-ed-blockhead">
            <strong>Rule {i + 1}</strong>
            <RowActions index={i} length={rules.length} readOnly={readOnly} label={`${title} rule ${i + 1}`} onMove={(a, z) => onSet(path, moveItem(rules, a, z))} onRemove={(x) => onSet(path, rules.filter((_, j) => j !== x))} />
          </div>
          <TupleEditor form={form} path={[...path, i, 'when']} onSet={onSet} readOnly={readOnly} version={version} doseChoices={doseChoices} />
          {withMarks ? <NumberField form={form} path={[...path, i, 'raw_dosage_marks']} label="Raw regimen marks (0–5)" onSet={onSet} readOnly={readOnly} min={0} max={5} /> : null}
          {withMarks ? <OutcomesEditor form={form} path={[...path, i, 'field_outcomes']} onSet={onSet} readOnly={readOnly} /> : null}
          {withReason ? (
            <SelectField
              form={form}
              path={[...path, i, 'reason_field']}
              label="Field that makes it unsafe"
              onSet={onSet}
              readOnly={readOnly}
              options={['product', 'dose', 'route', 'frequency', 'duration'].map((f) => [f, f])}
            />
          ) : null}
        </div>
      ))}
      {readOnly ? null : (
        <button
          type="button"
          className="admin-btn-issue admin-btn-issue--ghost"
          onClick={() =>
            onSet(path, [...rules, withKey(withReason ? { when: {}, reason_field: 'route' } : { when: {}, raw_dosage_marks: 0, field_outcomes: {} })])
          }
        >
          Add rule
        </button>
      )}
    </fieldset>
  )
}

export function PwsMarkingSection({ form, onSet, readOnly }) {
  const version = getIn(form, ['mark_scheme', 'vocab_version']) || ''
  const [doseChoices, setDoseChoices] = useState({})
  const products = listAt(form, ['mark_scheme', 'product_rules'])
  const remember = (it) => it?.dose_choices && setDoseChoices((d) => ({ ...d, [it.id]: it.dose_choices }))
  return (
    <div className="psa-ed-section">
      <TextField form={form} path={['mark_scheme', 'vocab_version']} label="Vocabulary version" onSet={onSet} readOnly={readOnly} placeholder="starter-2026-11" />
      <fieldset className="psa-ed-fieldset">
        <legend>Product rules (drug marks 0–5)</legend>
        {products.map((p, i) => (
          <div key={p._key || i} className="psa-ed-grid">
            <VocabPicker
              id={fieldId(['mark_scheme', 'product_rules', i, 'product_id'])}
              label="Medicine"
              kind="product"
              version={version}
              value={p.product_id}
              readOnly={readOnly}
              allowClear={false}
              onPick={(it) => {
                remember(it)
                if (it) onSet(['mark_scheme', 'product_rules', i, 'product_id'], it.id)
              }}
            />
            <NumberField form={form} path={['mark_scheme', 'product_rules', i, 'drug_marks']} label="Drug marks" onSet={onSet} readOnly={readOnly} min={0} max={5} />
            <RowActions index={i} length={products.length} readOnly={readOnly} label={`product rule ${i + 1}`} onMove={(a, z) => onSet(['mark_scheme', 'product_rules'], moveItem(products, a, z))} onRemove={(x) => onSet(['mark_scheme', 'product_rules'], products.filter((_, j) => j !== x))} />
          </div>
        ))}
        {readOnly ? null : (
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['mark_scheme', 'product_rules'], [...products, withKey({ product_id: '', drug_marks: 5 })])}>
            Add product rule
          </button>
        )}
      </fieldset>
      <p className="admin__muted">Pick a medicine in a product rule first to load its dose choices for the rules below.</p>
      <RuleList form={form} onSet={onSet} readOnly={readOnly} listKey="dosage_rules" title="Dosage rules" version={version} doseChoices={doseChoices} withMarks />
      <RuleList form={form} onSet={onSet} readOnly={readOnly} listKey="dangerous_or_ineffective_rules" title="Dangerous or ineffective rules" version={version} doseChoices={doseChoices} withReason />
      <RuleList form={form} onSet={onSet} readOnly={readOnly} listKey="wrong_regimen_rules" title="Wrong-regimen rules" version={version} doseChoices={doseChoices} withMarks />
    </div>
  )
}

export function RevMarkingSection({ form, onSet, readOnly }) {
  const rows = listAt(form, ['candidate_content', 'prescriptions'])
  const a = getIn(form, ['mark_scheme', 'task_a', 'max']) || 0
  const b = getIn(form, ['mark_scheme', 'task_b', 'max']) || 0
  return (
    <div className="psa-ed-section">
      <p className={a + b === 4 ? 'admin__muted' : 'admin-alert'}>
        Task maxima: {a} + {b} = {a + b} {a + b === 4 ? '(correct)' : '(must total 4)'}
      </p>
      {['task_a', 'task_b'].map((task) => {
        const keyed = getIn(form, ['mark_scheme', task, 'keyed_row_ids']) || []
        const awardPath = ['mark_scheme', task, 'award_map']
        const award = listAt(form, awardPath)
        return (
          <fieldset key={task} className="psa-ed-fieldset">
            <legend>{task === 'task_a' ? 'Question A' : 'Question B'}</legend>
            <NumberField form={form} path={['mark_scheme', task, 'max']} label="Maximum marks" onSet={onSet} readOnly={readOnly} min={1} max={3} />
            <div id={fieldId(['mark_scheme', task, 'keyed_row_ids'])} className="psa-ed-checks" role="group" aria-label="Keyed rows">
              {rows.map((r) => (
                <label key={r.row_id} className="psa-ed-check">
                  <input
                    type="checkbox"
                    checked={keyed.includes(r.row_id)}
                    disabled={readOnly}
                    onChange={(e) =>
                      onSet(['mark_scheme', task, 'keyed_row_ids'], e.target.checked ? [...keyed, r.row_id] : keyed.filter((x) => x !== r.row_id))
                    }
                  />
                  {r.row_id} · {r.medicine || '(no medicine)'}
                </label>
              ))}
            </div>
            <h4>Award map</h4>
            {award.map((rule, i) => (
              <div key={rule._key || i} className="psa-ed-grid">
                <SelectField
                  form={form}
                  path={[...awardPath, i, 'match']}
                  label="Match"
                  onSet={(p, v) => onSet([...awardPath, i], v === 'count_correct' ? { _key: rule._key, match: v, per_row: 1, penalise_extra: false } : v === 'set' ? { _key: rule._key, match: v, row_ids: [], marks: 1 } : { _key: rule._key, match: 'exact', marks: 1 })}
                  readOnly={readOnly}
                  options={[
                    ['exact', 'Exact keyed set'],
                    ['set', 'A specific set'],
                    ['count_correct', 'Per correct row'],
                  ]}
                />
                {rule.match === 'count_correct' ? (
                  <>
                    <NumberField form={form} path={[...awardPath, i, 'per_row']} label="Marks per row" onSet={onSet} readOnly={readOnly} min={1} max={3} />
                    <label className="psa-ed-check">
                      <input type="checkbox" checked={!!rule.penalise_extra} disabled={readOnly} onChange={(e) => onSet([...awardPath, i, 'penalise_extra'], e.target.checked)} />
                      Penalise extra rows
                    </label>
                  </>
                ) : (
                  <NumberField form={form} path={[...awardPath, i, 'marks']} label="Marks" onSet={onSet} readOnly={readOnly} min={0} max={3} />
                )}
                {rule.match === 'set' ? (
                  <TextField
                    form={{ v: (rule.row_ids || []).join(', ') }}
                    path={['v']}
                    label="Row ids"
                    onSet={(_p, v) => onSet([...awardPath, i, 'row_ids'], v.split(',').map((s) => s.trim()).filter(Boolean))}
                    readOnly={readOnly}
                  />
                ) : null}
                <RowActions index={i} length={award.length} readOnly={readOnly} label={`award rule ${i + 1}`} onMove={(x, z) => onSet(awardPath, moveItem(award, x, z))} onRemove={(x) => onSet(awardPath, award.filter((_, j) => j !== x))} />
              </div>
            ))}
            {readOnly ? null : (
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(awardPath, [...award, withKey({ match: 'exact', marks: 1 })])}>
                Add award rule
              </button>
            )}
          </fieldset>
        )
      })}
    </div>
  )
}

export function SbaMarkingSection({ form, onSet, readOnly }) {
  const options = listAt(form, ['candidate_content', 'options'])
  const correct = getIn(form, ['mark_scheme', 'correct_option_id'])
  return (
    <div className="psa-ed-section">
      <fieldset className="psa-ed-fieldset" id={fieldId(['mark_scheme', 'correct_option_id'])}>
        <legend>Correct option</legend>
        {options.map((o, i) => (
          <label key={o.option_id} className="psa-ed-check">
            <input type="radio" name="psa-correct-option" checked={correct === o.option_id} disabled={readOnly} onChange={() => onSet(['mark_scheme', 'correct_option_id'], o.option_id)} />
            {String.fromCharCode(65 + i)}. {o.text || '(empty)'}
          </label>
        ))}
      </fieldset>
    </div>
  )
}

function recomputePreview(scheme) {
  const env = new Map((scheme.operands || []).map((o) => [o.name, Number(o.value)]))
  let last = null
  for (const op of scheme.operations || []) {
    const [a, b] = (op.args || []).map((x) => (env.has(x) ? env.get(x) : Number(x)))
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 'An operation uses an undeclared operand.'
    const r = op.op === 'add' ? a + b : op.op === 'subtract' ? a - b : op.op === 'multiply' ? a * b : b === 0 ? NaN : a / b
    if (!Number.isFinite(r)) return 'Division by zero.'
    if (op.as) env.set(op.as, r)
    last = r
  }
  if (last === null) return 'Add operations to recompute.'
  const rule = scheme.rounding_rule
  const shown = rule?.type === 'decimal_places' ? last.toFixed(rule.places ?? 0) : rule?.type === 'whole_number' ? String(Math.round(last)) : String(+last.toPrecision(12))
  return `Operations give ${shown}. The server re-checks this with exact decimals on save.`
}

export function CalMarkingSection({ form, onSet, readOnly }) {
  const scheme = getIn(form, ['mark_scheme']) || {}
  const operands = listAt(form, ['mark_scheme', 'operands'])
  const ops = listAt(form, ['mark_scheme', 'operations'])
  const names = [...operands.map((o) => o.name), ...ops.map((o) => o.as).filter(Boolean)]
  const [recompute, setRecompute] = useState('')
  const rule = scheme.rounding_rule
  return (
    <div className="psa-ed-section">
      <div className="psa-ed-grid">
        <TextField form={form} path={['mark_scheme', 'accepted_value']} label="Accepted value" onSet={onSet} readOnly={readOnly} hint="Digits and one point only, e.g. 12.5" />
        <TextField form={form} path={['mark_scheme', 'required_unit']} label="Required unit" onSet={onSet} readOnly={readOnly} />
      </div>
      <div className="psa-ed-grid">
        <div className="admin-form__row psa-ed-field">
          <label htmlFor={fieldId(['mark_scheme', 'rounding_rule'])}>Rounding rule</label>
          <select
            id={fieldId(['mark_scheme', 'rounding_rule'])}
            value={rule?.type || ''}
            disabled={readOnly}
            onChange={(e) => onSet(['mark_scheme', 'rounding_rule'], e.target.value ? { type: e.target.value, ...(e.target.value === 'decimal_places' || e.target.value === 'significant_figures' ? { places: 1 } : {}) } : null)}
          >
            <option value="">None</option>
            <option value="decimal_places">Decimal places</option>
            <option value="significant_figures">Significant figures</option>
            <option value="whole_number">Whole number</option>
          </select>
        </div>
        {rule && rule.type !== 'whole_number' ? (
          <NumberField form={form} path={['mark_scheme', 'rounding_rule', 'places']} label="Places" onSet={onSet} readOnly={readOnly} min={0} max={6} />
        ) : null}
      </div>
      <fieldset className="psa-ed-fieldset">
        <legend>Operands</legend>
        {operands.map((o, i) => (
          <div key={o._key || i} className="psa-ed-grid">
            <TextField form={form} path={['mark_scheme', 'operands', i, 'name']} label="Name" onSet={onSet} readOnly={readOnly} />
            <TextField form={form} path={['mark_scheme', 'operands', i, 'value']} label="Value" onSet={onSet} readOnly={readOnly} />
            <TextField form={form} path={['mark_scheme', 'operands', i, 'unit']} label="Unit" onSet={onSet} readOnly={readOnly} />
            <RowActions index={i} length={operands.length} readOnly={readOnly} label={`operand ${i + 1}`} onMove={(a, z) => onSet(['mark_scheme', 'operands'], moveItem(operands, a, z))} onRemove={(x) => onSet(['mark_scheme', 'operands'], operands.filter((_, j) => j !== x))} />
          </div>
        ))}
        {readOnly ? null : (
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['mark_scheme', 'operands'], [...operands, withKey({ name: '', value: '', unit: '' })])}>
            Add operand
          </button>
        )}
      </fieldset>
      <fieldset className="psa-ed-fieldset">
        <legend>Operations (in order)</legend>
        {ops.map((o, i) => (
          <div key={o._key || i} className="psa-ed-grid">
            <SelectField
              form={form}
              path={['mark_scheme', 'operations', i, 'op']}
              label="Operation"
              onSet={onSet}
              readOnly={readOnly}
              options={[
                ['add', 'Add'],
                ['subtract', 'Subtract'],
                ['multiply', 'Multiply'],
                ['divide', 'Divide'],
              ]}
            />
            {[0, 1].map((k) => (
              <SelectField key={k} form={form} path={['mark_scheme', 'operations', i, 'args', k]} label={k === 0 ? 'First' : 'Second'} onSet={onSet} readOnly={readOnly} allowEmpty options={names.map((n) => [n, n])} />
            ))}
            <TextField form={form} path={['mark_scheme', 'operations', i, 'as']} label="Save as (optional)" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
            <RowActions index={i} length={ops.length} readOnly={readOnly} label={`operation ${i + 1}`} onMove={(a, z) => onSet(['mark_scheme', 'operations'], moveItem(ops, a, z))} onRemove={(x) => onSet(['mark_scheme', 'operations'], ops.filter((_, j) => j !== x))} />
          </div>
        ))}
        {readOnly ? null : (
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['mark_scheme', 'operations'], [...ops, withKey({ op: 'multiply', args: ['', ''] })])}>
            Add operation
          </button>
        )}
        <div>
          <button type="button" className="admin-btn-issue" onClick={() => setRecompute(recomputePreview(scheme))}>
            Recompute
          </button>{' '}
          <span role="status">{recompute}</span>
        </div>
      </fieldset>
    </div>
  )
}
