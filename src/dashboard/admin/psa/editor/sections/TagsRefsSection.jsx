import React, { useEffect, useState } from 'react'
import * as api from '../../psaAdminApi'
import { ListField, RowActions, SelectField, TextField } from '../fields'
import { listAt, moveItem, withKey } from '../listOps'
import { HIGH_RISK, fieldId, getIn } from '../psaItemFormModel'

function AnchorPicker({ id, value, onPick, readOnly }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return undefined
    const t = setTimeout(() => {
      api
        .searchAnchors(q)
        .then((r) => setItems(r.items || []))
        .catch(() => setItems([]))
    }, 200)
    return () => clearTimeout(t)
  }, [q, open])
  if (readOnly) return <span id={id}>{value}</span>
  return (
    <div className="psa-ed-picker">
      <input
        id={id}
        aria-label="Textbook anchor"
        value={open ? q : value || ''}
        placeholder="Search textbook pages"
        onFocus={() => {
          setOpen(true)
          setQ(value || '')
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => setQ(e.target.value)}
      />
      {open && items.length ? (
        <ul className="psa-ed-suggest" role="listbox" aria-label="Textbook anchors">
          {items.map((it) => (
            <li key={it.anchor} role="option" aria-selected={it.anchor === value} onMouseDown={(e) => e.preventDefault()} onClick={() => {
              onPick(it)
              setOpen(false)
            }}>
              {it.label} <span className="admin__muted">({it.anchor})</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** Tags, references, textbook links and provenance (T155). */
export default function TagsRefsSection({ form, onSet, readOnly }) {
  const type = form.item_type
  const hr = getIn(form, ['taxonomy', 'high_risk_groups']) || []
  const refs = listAt(form, ['references'])
  const links = listAt(form, ['textbook_links'])
  const setHr = (group, on, substantive) => {
    const others = hr.filter((h) => h.group !== group)
    onSet(['taxonomy', 'high_risk_groups'], on ? [...others, { group, substantive }] : others)
  }
  return (
    <div className="psa-ed-section">
      <h3>Taxonomy</h3>
      <ListField form={form} path={['taxonomy', 'conditions']} label="Conditions" onSet={onSet} readOnly={readOnly} />
      <ListField form={form} path={['taxonomy', 'presentations']} label="Presentations" onSet={onSet} readOnly={readOnly} />
      <ListField form={form} path={['taxonomy', 'drugs']} label="Drugs (vocabulary ids)" onSet={onSet} readOnly={readOnly} />
      <ListField form={form} path={['taxonomy', 'therapeutic_groups']} label="Therapeutic groups" onSet={onSet} readOnly={readOnly} />
      <fieldset className="psa-ed-fieldset" id={fieldId(['taxonomy', 'high_risk_groups'])}>
        <legend>High-risk groups</legend>
        {HIGH_RISK.map((g) => {
          const entry = hr.find((h) => h.group === g)
          return (
            <div key={g} className="psa-ed-grid">
              <label className="psa-ed-check">
                <input type="checkbox" checked={!!entry} disabled={readOnly} onChange={(e) => setHr(g, e.target.checked, false)} />
                {g.replace('_', ' ')}
              </label>
              {entry ? (
                <label className="psa-ed-check">
                  <input type="checkbox" checked={!!entry.substantive} disabled={readOnly} onChange={(e) => setHr(g, true, e.target.checked)} />
                  Substantive (the question tests it, not a mention)
                </label>
              ) : null}
            </div>
          )
        })}
      </fieldset>
      {type === 'ADR' ? (
        <SelectField form={form} path={['taxonomy', 'subtype', 'adr_subtype']} label="ADR subtype" onSet={onSet} readOnly={readOnly} allowEmpty options={['A', 'B', 'C', 'D'].map((s) => [s, `Type ${s}`])} />
      ) : null}
      {type === 'TDM' ? (
        <div className="psa-ed-grid">
          <SelectField form={form} path={['taxonomy', 'subtype', 'monitoring_intent']} label="Monitoring intent" onSet={onSet} readOnly={readOnly} allowEmpty options={[['benefit', 'Benefit'], ['harm', 'Harm']]} />
          <SelectField form={form} path={['taxonomy', 'subtype', 'monitoring_phase']} label="Monitoring phase" onSet={onSet} readOnly={readOnly} allowEmpty options={[['baseline', 'Baseline'], ['early', 'Early'], ['ongoing', 'Ongoing']]} />
          <TextField form={form} path={['taxonomy', 'subtype', 'timing_window']} label="Timing window" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
        </div>
      ) : null}

      <h3>References</h3>
      {refs.map((r, i) => (
        <fieldset key={r._key || i} className="admin-card psa-ed-block">
          <legend>
            Reference {i + 1}
            <RowActions index={i} length={refs.length} readOnly={readOnly} label={`reference ${i + 1}`} onMove={(a, z) => onSet(['references'], moveItem(refs, a, z))} onRemove={(x) => onSet(['references'], refs.filter((_, j) => j !== x))} />
          </legend>
          <div className="psa-ed-grid">
            <SelectField form={form} path={['references', i, 'type']} label="Type" onSet={onSet} readOnly={readOnly} options={['BNF', 'BNFc', 'NICE', 'MHRA', 'local_source'].map((t) => [t, t])} />
            <TextField form={form} path={['references', i, 'title']} label="Title" onSet={onSet} readOnly={readOnly} />
            <TextField form={form} path={['references', i, 'publisher']} label="Publisher" onSet={onSet} readOnly={readOnly} />
            <TextField form={form} path={['references', i, 'url']} label="URL" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
            <TextField form={form} path={['references', i, 'section']} label="Section" onSet={(p, v) => onSet(p, v || undefined)} readOnly={readOnly} />
            <TextField form={form} path={['references', i, 'accessed_on']} label="Accessed on" type="date" onSet={onSet} readOnly={readOnly} />
          </div>
          <ListField form={form} path={['references', i, 'supports']} label="Supports (e.g. dose, route)" onSet={onSet} readOnly={readOnly} />
        </fieldset>
      ))}
      {readOnly ? null : (
        <button
          type="button"
          className="admin-btn-issue admin-btn-issue--ghost"
          onClick={() =>
            onSet(['references'], [...refs, withKey({ reference_id: `ref_${refs.length + 1}`, type: 'BNF', title: '', publisher: '', accessed_on: new Date().toISOString().slice(0, 10), supports: [] })])
          }
        >
          Add reference
        </button>
      )}

      <h3>Textbook links</h3>
      {links.map((l, i) => (
        <div key={l._key || i} className="psa-ed-grid">
          <div className="admin-form__row psa-ed-field">
            <label htmlFor={fieldId(['textbook_links', i, 'anchor'])}>Anchor</label>
            <AnchorPicker id={fieldId(['textbook_links', i, 'anchor'])} value={l.anchor} readOnly={readOnly} onPick={(it) => onSet(['textbook_links', i], { ...l, anchor: it.anchor, label: l.label || it.label })} />
          </div>
          <TextField form={form} path={['textbook_links', i, 'label']} label="Label" onSet={onSet} readOnly={readOnly} />
          <RowActions index={i} length={links.length} readOnly={readOnly} label={`textbook link ${i + 1}`} onMove={(a, z) => onSet(['textbook_links'], moveItem(links, a, z))} onRemove={(x) => onSet(['textbook_links'], links.filter((_, j) => j !== x))} />
        </div>
      ))}
      {readOnly ? null : (
        <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => onSet(['textbook_links'], [...links, withKey({ anchor: '', label: '' })])}>
          Add textbook link
        </button>
      )}

      <h3>Provenance</h3>
      <div className="psa-ed-grid">
        <TextField form={form} path={['provenance', 'author_id']} label="Author" onSet={onSet} readOnly={readOnly} />
        <TextField form={form} path={['provenance', 'reference_checked_at']} label="References checked on" type="date" onSet={onSet} readOnly={readOnly} />
      </div>
      <TextField form={form} path={['provenance', 'source_note']} label="Source note" onSet={onSet} readOnly={readOnly} />
    </div>
  )
}
