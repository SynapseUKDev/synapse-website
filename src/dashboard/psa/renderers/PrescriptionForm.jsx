import React, { useCallback, useEffect, useMemo, useState } from 'react'
import * as psaApi from '../psaApi'
import { choiceDisplayLabel } from '../vocabularySearch'
import { isValidNumeric, NUMERIC_MESSAGE } from '../psaText'
import PsaPanel from './PsaPanel'
import VocabCombobox from './VocabCombobox'

/**
 * PWS renderer (T079, T107; ui-contract "PrescriptionForm", FR-018 to FR-020a).
 *
 * The form behaves like a neutral chart:
 *  - Medicine: server search from three letters (ranked by text only).
 *  - Dose: the chosen product's dose choices. Changing the medicine clears the dose ONLY when the
 *    new product doesn't offer it. Route, frequency and duration are NEVER touched by it.
 *  - Route / frequency / duration: independent, each fed by its own full list.
 *  - IV fluid form: fluid product, volume and rate (or duration). GP form: duration required.
 *  - Signature block (prescriber, date) is shown and never examinable.
 *  - No warnings, colours or hints based on correctness, anywhere.
 */

const FORM_TITLES = {
  hospital_regular: 'Regular medicines',
  hospital_once_only: 'Once-only medicines',
  hospital_iv_fluid: 'Intravenous fluids',
  general_practice: 'GP prescription',
}

const FIXED_LABELS = {
  product: 'Medicine',
  dose: 'Dose',
  route: 'Route',
  frequency: 'Frequency',
  duration: 'Duration',
  volume: 'Volume',
  rate: 'Rate',
}

// Choice lists per vocab version, shared between positions.
const choiceCache = new Map()

function useChoices(api, version, kind, enabled) {
  const key = `${version}:${kind}`
  const [items, setItems] = useState(() => choiceCache.get(key) || [])
  useEffect(() => {
    if (!enabled || !version) return undefined
    if (choiceCache.has(key)) {
      setItems(choiceCache.get(key))
      return undefined
    }
    let live = true
    api
      .getChoices({ kind, version })
      .then((res) => {
        const list = (res?.items || []).map((c) => ({ ...c, display_label: c.display_label || choiceDisplayLabel(c.label, c.aliases) }))
        choiceCache.set(key, list)
        if (live) setItems(list)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [api, key, kind, version, enabled])
  return items
}

function todayLabel() {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())
  } catch {
    return new Date().toDateString()
  }
}

export default function PrescriptionForm({ content, vocabVersion, value = {}, onChange, locked = false, prescriberName, api = psaApi }) {
  const formType = content?.form_type || 'hospital_regular'
  const editable = useMemo(() => new Set(content?.editable_fields || ['product', 'dose', 'route', 'frequency']), [content])
  const fixed = content?.fixed_fields || {}
  const routes = useChoices(api, vocabVersion, 'route', editable.has('route'))
  const frequencies = useChoices(api, vocabVersion, 'frequency', editable.has('frequency'))
  const durations = useChoices(api, vocabVersion, 'duration', editable.has('duration'))
  const [product, setProduct] = useState(null)

  // Resolve the saved product (name + dose choices) when a draft is reopened.
  useEffect(() => {
    if (!value.product_id) {
      setProduct(null)
      return undefined
    }
    if (product?.id === value.product_id) return undefined
    let live = true
    api
      .getProductsByIds({ ids: [value.product_id], version: vocabVersion })
      .then((res) => {
        if (live) setProduct((res?.items || [])[0] || { id: value.product_id, name: value.product_id, dose_choices: [] })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [api, value.product_id, vocabVersion, product?.id])

  const update = (patch) => {
    const next = { ...value, ...patch }
    for (const k of Object.keys(next)) if (next[k] === null || next[k] === undefined || next[k] === '') delete next[k]
    onChange?.(next)
  }

  const searchMedicines = useCallback(
    async (q, { signal } = {}) => {
      const res = await api.searchProducts({ q, formType, version: vocabVersion }, { signal })
      return res?.items || []
    },
    [api, formType, vocabVersion]
  )

  const pickProduct = (item) => {
    if (!item) {
      setProduct(null)
      update({ product_id: null, dose_choice_id: null })
      return
    }
    setProduct(item)
    const keepsDose = (item.dose_choices || []).some((d) => d.id === value.dose_choice_id)
    // Route, frequency and duration stay exactly as they were.
    update({ product_id: item.id, dose_choice_id: keepsDose ? value.dose_choice_id : null })
  }

  const labelOf = (list, id) => list.find((x) => x.id === id)?.display_label || list.find((x) => x.id === id)?.label || ''
  const doseChoices = (product?.dose_choices || []).map((d) => ({ ...d, label: d.label }))
  const isFluid = formType === 'hospital_iv_fluid'

  const numericField = (field, label, unit) => {
    const v = value[field] || ''
    const invalid = v !== '' && !isValidNumeric(v)
    const inputId = `psa-rx-${field}`
    return (
      <div key={field}>
        <label className="field" htmlFor={inputId}>
          {label}
        </label>
        <div className="numline">
          <input
            id={inputId}
            className="numericinput"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={v}
            disabled={locked}
            aria-describedby={`${inputId}-unit`}
            aria-invalid={invalid || undefined}
            onChange={(e) => update({ [field]: e.target.value.trim() })}
          />
          <span className="fixedunit" id={`${inputId}-unit`}>
            {unit}
          </span>
        </div>
        {invalid ? <p className="validation">{NUMERIC_MESSAGE}</p> : null}
      </div>
    )
  }

  return (
    <PsaPanel title="Prescription form" icon="form" tag={FORM_TITLES[formType]}>
      <div className="pad">
        <div className="fieldgrid">
          {editable.has('product') ? (
            <div className="full searchwell">
              <VocabCombobox
                label={isFluid ? 'Fluid' : 'Medicine'}
                value={value.product_id}
                selectedLabel={product?.name || ''}
                search={searchMedicines}
                onSelect={pickProduct}
                disabled={locked}
                getLabel={(item) => item.name}
              />
            </div>
          ) : null}
          {editable.has('dose') ? (
            <VocabCombobox
              label="Dose"
              items={doseChoices}
              value={value.dose_choice_id}
              selectedLabel={doseChoices.find((d) => d.id === value.dose_choice_id)?.label || ''}
              onSelect={(item) => update({ dose_choice_id: item?.id ?? null })}
              disabled={locked || !product}
              placeholder={product ? 'Search dose' : 'Choose a medicine first'}
            />
          ) : null}
          {editable.has('route') ? (
            <VocabCombobox
              label="Route"
              items={routes}
              value={value.route_id}
              selectedLabel={labelOf(routes, value.route_id)}
              onSelect={(item) => update({ route_id: item?.id ?? null })}
              disabled={locked}
            />
          ) : null}
          {editable.has('frequency') ? (
            <VocabCombobox
              label="Frequency"
              items={frequencies}
              value={value.frequency_id}
              selectedLabel={labelOf(frequencies, value.frequency_id)}
              onSelect={(item) => update({ frequency_id: item?.id ?? null })}
              disabled={locked}
            />
          ) : null}
          {editable.has('volume') ? numericField('volume', 'Volume', 'mL') : null}
          {editable.has('rate') ? numericField('rate', 'Rate', 'mL/hour') : null}
          {editable.has('duration') ? (
            <VocabCombobox
              label="Duration"
              items={durations}
              value={value.duration_choice_id}
              selectedLabel={labelOf(durations, value.duration_choice_id)}
              onSelect={(item) => update({ duration_choice_id: item?.id ?? null })}
              disabled={locked}
            />
          ) : null}
          {Object.entries(fixed).map(([field, text]) => (
            <label className="field" key={field}>
              {FIXED_LABELS[field] || field}
              <span className="readonly">{text}</span>
            </label>
          ))}
        </div>
        <div className="formsig">
          <span>
            <strong>Prescriber</strong>
            {prescriberName || 'You'}
          </span>
          <span>
            <strong>Date</strong>
            {todayLabel()}
          </span>
        </div>
      </div>
    </PsaPanel>
  )
}
