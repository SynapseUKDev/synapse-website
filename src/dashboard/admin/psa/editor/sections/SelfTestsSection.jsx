import React, { useState } from 'react'
import * as api from '../../psaAdminApi'
import { RowActions, SelectField, TextField } from '../fields'
import { formToRecord } from '../psaItemFormModel'
import { listAt, moveItem, withKey } from '../listOps'

/**
 * Self-tests (T156): named answers with the expected state and marks. "Use the preview answer"
 * copies what is currently entered in the preview renderer; "Run all" marks every test with the
 * real server scorer against the current (unsaved) form.
 */
export default function SelfTestsSection({ form, onSet, readOnly, versionId, previewResponse }) {
  const path = ['self_test']
  const tests = listAt(form, path)
  const [results, setResults] = useState({})
  const [running, setRunning] = useState(false)

  const runAll = async () => {
    setRunning(true)
    const record = formToRecord(form)
    const out = {}
    for (const t of tests) {
      try {
        const s = await api.scorePreview(versionId, t.response || {}, record)
        out[t._key] = { ok: s.state === t.expect?.state && s.awarded === t.expect?.awarded, got: `${s.state} ${s.awarded ?? '—'}` }
      } catch (e) {
        out[t._key] = { ok: false, got: e.message }
      }
    }
    setResults(out)
    setRunning(false)
  }

  return (
    <div className="psa-ed-section">
      {tests.map((t, i) => (
        <fieldset key={t._key || i} className="admin-card psa-ed-block">
          <legend>
            {t.name || `Test ${i + 1}`}
            {results[t._key] ? (
              <span className={results[t._key].ok ? 'psa-ed-pass' : 'psa-ed-fail'}>
                {results[t._key].ok ? ' · Pass' : ` · Fail (got ${results[t._key].got})`}
              </span>
            ) : null}
            <RowActions index={i} length={tests.length} readOnly={readOnly} label={`self-test ${i + 1}`} onMove={(a, z) => onSet(path, moveItem(tests, a, z))} onRemove={(x) => onSet(path, tests.filter((_, j) => j !== x))} />
          </legend>
          <div className="psa-ed-grid">
            <TextField form={form} path={[...path, i, 'name']} label="Name" onSet={onSet} readOnly={readOnly} />
            <SelectField form={form} path={[...path, i, 'expect', 'state']} label="Expected state" onSet={onSet} readOnly={readOnly} options={[['scored', 'Scored'], ['pending_review', 'Pending review'], ['excluded', 'Excluded']]} />
            <div className="admin-form__row psa-ed-field psa-ed-field--narrow">
              <label htmlFor={`psa-f-self_test-${i}-expect-awarded`}>Expected marks</label>
              <input
                id={`psa-f-self_test-${i}-expect-awarded`}
                type="number"
                min={0}
                max={10}
                value={t.expect?.awarded ?? ''}
                readOnly={readOnly}
                onChange={(e) => onSet([...path, i, 'expect', 'awarded'], e.target.value === '' ? null : Number(e.target.value))}
              />
            </div>
          </div>
          <div className="admin-form__row psa-ed-field">
            <label htmlFor={`psa-f-self_test-${i}-response`}>Answer (JSON)</label>
            <textarea
              id={`psa-f-self_test-${i}-response`}
              rows={2}
              readOnly={readOnly}
              defaultValue={JSON.stringify(t.response || {})}
              key={JSON.stringify(t.response || {})}
              onBlur={(e) => {
                try {
                  onSet([...path, i, 'response'], JSON.parse(e.target.value || '{}'))
                } catch {
                  // keep the previous value; the field shows what was typed until fixed
                }
              }}
            />
          </div>
          {readOnly ? null : (
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" disabled={!previewResponse} onClick={() => onSet([...path, i, 'response'], previewResponse)}>
              Use the preview answer
            </button>
          )}
        </fieldset>
      ))}
      {readOnly ? null : (
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(path, [...tests, withKey({ name: `test ${tests.length + 1}`, response: previewResponse || {}, expect: { state: 'scored', awarded: 0 } })])}>
          Add self-test
        </button>
      )}
      <button type="button" className="admin-btn-issue" disabled={running || tests.length === 0} onClick={runAll}>
        {running ? 'Running…' : 'Run all'}
      </button>
    </div>
  )
}
