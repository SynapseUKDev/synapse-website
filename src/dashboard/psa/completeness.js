import { isValidNumeric, NUMERIC_MESSAGE } from './psaText'

/**
 * Client completeness check before a Tutor submit (mirrors synapse-backend
 * responseValidation.checkComplete). The server re-checks; this only saves a round trip.
 */
const EDITABLE_TO_FIELD = {
  product: ['product_id', 'medicine'],
  dose: ['dose_choice_id', 'dose'],
  route: ['route_id', 'route'],
  frequency: ['frequency_id', 'frequency'],
  duration: ['duration_choice_id', 'duration'],
  volume: ['volume', 'volume'],
  rate: ['rate', 'rate'],
}

const SBA = new Set(['MAN', 'COM', 'ADR', 'TDM', 'DAT'])
const filled = (v) => v !== undefined && v !== null && v !== ''

export function missingParts(itemType, content, response = {}) {
  if (itemType === 'PWS') {
    const editable = content?.editable_fields?.length ? content.editable_fields : ['product', 'dose', 'route', 'frequency']
    return editable.filter((f) => EDITABLE_TO_FIELD[f] && !filled(response[EDITABLE_TO_FIELD[f][0]])).map((f) => EDITABLE_TO_FIELD[f][1])
  }
  if (itemType === 'REV') {
    const missing = []
    if ((response.task_a_row_ids || []).length < (content?.tasks?.A?.required_selection_count || 1)) missing.push('column A')
    if ((response.task_b_row_ids || []).length < (content?.tasks?.B?.required_selection_count || 1)) missing.push('column B')
    return missing
  }
  if (SBA.has(itemType)) return filled(response.option_id) ? [] : ['an option']
  return filled(response.value) ? [] : ['a value']
}

/** The validation message for an incomplete or malformed Tutor submit, or '' when it can go. */
export function submitBlocker(itemType, content, response = {}) {
  if (itemType === 'CAL' && filled(response.value) && !isValidNumeric(response.value)) return NUMERIC_MESSAGE
  if (itemType === 'PWS') {
    for (const f of ['volume', 'rate']) {
      if (filled(response[f]) && !isValidNumeric(response[f])) return NUMERIC_MESSAGE
    }
  }
  const missing = missingParts(itemType, content, response)
  if (!missing.length) return ''
  return `Complete your answer before submitting: ${missing.join(', ')}.`
}

export function hasAnyAnswer(response = {}) {
  return Object.values(response).some((v) => (Array.isArray(v) ? v.length > 0 : filled(v)))
}
