/**
 * PSA item form model (T148). Pure functions, no React.
 *
 *  - recordToForm adds a stable client `_key` to every object in an editable list (options, rows,
 *    case blocks, rules, operands, self-tests, references, links, assets). Feedback is keyed by
 *    option_id / row_id, so reordering never detaches feedback or keys.
 *  - formToRecord strips every `_key`, giving back the psa-item-1.1 record unchanged.
 *  - issuePathToField maps a validator JSON path to the editor tab and the input id to focus.
 */

export const ITEM_TYPES = ['PWS', 'REV', 'MAN', 'COM', 'CAL', 'ADR', 'TDM', 'DAT']
export const SBA_TYPES = new Set(['MAN', 'COM', 'ADR', 'TDM', 'DAT'])
export const TYPE_LABELS = {
  PWS: 'Prescribing',
  REV: 'Prescription Review',
  MAN: 'Planning Management',
  COM: 'Providing Information',
  CAL: 'Calculation Skills',
  ADR: 'Adverse Drug Reactions',
  TDM: 'Drug Monitoring',
  DAT: 'Data Interpretation',
}
export const SETTINGS = [
  ['medicine', 'Medicine'],
  ['surgery', 'Surgery'],
  ['elderly_care', 'Elderly care'],
  ['paediatrics', 'Paediatrics'],
  ['psychiatry', 'Psychiatry'],
  ['obstetrics_gynaecology', 'Obstetrics & gynaecology'],
  ['general_practice', 'General practice'],
]
export const HIGH_RISK = ['opioids', 'anticoagulants', 'insulins', 'antibiotics', 'infusion_fluids']

const SCORERS = { PWS: 'pws_v1', REV: 'rev_v1', CAL: 'cal_v1' }
const MARKS = { PWS: 10, REV: 4 }

// Lists whose elements get stable keys, by path from the record root ('*' = each task).
const KEYED_LISTS = [
  ['candidate_content', 'case', 'blocks'],
  ['candidate_content', 'options'],
  ['candidate_content', 'prescriptions'],
  ['mark_scheme', 'product_rules'],
  ['mark_scheme', 'dosage_rules'],
  ['mark_scheme', 'dangerous_or_ineffective_rules'],
  ['mark_scheme', 'wrong_regimen_rules'],
  ['mark_scheme', 'task_a', 'award_map'],
  ['mark_scheme', 'task_b', 'award_map'],
  ['mark_scheme', 'operands'],
  ['mark_scheme', 'operations'],
  ['self_test'],
  ['references'],
  ['textbook_links'],
  ['assets'],
]

let counter = 0
export function newKey() {
  counter += 1
  return `k${Date.now().toString(36)}${counter}`
}

export function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v))
}

export function getIn(obj, path) {
  return path.reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj)
}

/** Immutable set: returns a new object with `value` at `path` (creating objects/arrays as needed). */
export function setIn(obj, path, value) {
  if (!path.length) return value
  const [head, ...rest] = path
  const base = obj ?? (typeof head === 'number' ? [] : {})
  const copy = Array.isArray(base) ? [...base] : { ...base }
  if (rest.length === 0 && value === undefined) {
    if (Array.isArray(copy)) copy.splice(head, 1)
    else delete copy[head]
    return copy
  }
  copy[head] = setIn(base[head], rest, value)
  return copy
}

export function recordToForm(record) {
  let form = clone(record) || {}
  for (const path of KEYED_LISTS) {
    const list = getIn(form, path)
    if (Array.isArray(list)) {
      form = setIn(
        form,
        path,
        list.map((el) => (el && typeof el === 'object' && !Array.isArray(el) ? { _key: newKey(), ...el } : el))
      )
    }
  }
  return form
}

function stripKeys(v) {
  if (Array.isArray(v)) return v.map(stripKeys)
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, val] of Object.entries(v)) if (k !== '_key') out[k] = stripKeys(val)
    return out
  }
  return v
}

export function formToRecord(form) {
  return stripKeys(form)
}

// ---------- SBA option order (mirrors backend importValidator.compareOptionText) ----------
const GREEK = /^[Ͱ-Ͽἀ-῿]/
function orderKey(text) {
  const t = String(text || '').trim()
  return [/^\d/.test(t) ? 0 : GREEK.test(t) ? 1 : 2, t.toLocaleLowerCase('en-GB')]
}
export function compareOptionText(a, b) {
  const [ga, ta] = orderKey(a)
  const [gb, tb] = orderKey(b)
  return ga !== gb ? ga - gb : ta.localeCompare(tb, 'en-GB', { numeric: true })
}
export function optionsInOrder(options) {
  for (let i = 1; i < options.length; i++) if (compareOptionText(options[i - 1].text, options[i].text) > 0) return false
  return true
}
/** Alphabetical rule with number- and Greek-leading texts first. Option ids (and feedback) travel with their text. */
export function sortSbaOptions(options) {
  return [...options].sort((a, b) => compareOptionText(a.text, b.text))
}

// ---------- empty records ----------
function baseCase() {
  return {
    case: { patient: {}, blocks: [{ _key: newKey(), kind: 'presenting_complaint', title: 'Presentation', text: '' }] },
    task: { lead_in: '' },
  }
}

export function createEmptyRecord(type, externalId) {
  const sba = SBA_TYPES.has(type)
  let candidate
  let markScheme
  if (type === 'PWS') {
    candidate = { ...baseCase(), form_type: 'hospital_regular', fixed_fields: {}, editable_fields: ['product', 'dose', 'route', 'frequency'] }
    markScheme = { vocab_version: '', product_rules: [], dosage_rules: [], dangerous_or_ineffective_rules: [], wrong_regimen_rules: [] }
  } else if (type === 'REV') {
    candidate = {
      ...baseCase(),
      prescriptions: Array.from({ length: 6 }, (_, i) => ({ _key: newKey(), row_id: `rx_${i + 1}`, medicine: '', dose: '', route: '', frequency: '' })),
      tasks: { A: { text: '', required_selection_count: 1 }, B: { text: '', required_selection_count: 1 } },
    }
    markScheme = {
      task_a: { max: 2, keyed_row_ids: [], award_map: [{ _key: newKey(), match: 'exact', marks: 2 }] },
      task_b: { max: 2, keyed_row_ids: [], award_map: [{ _key: newKey(), match: 'exact', marks: 2 }] },
    }
  } else if (type === 'CAL') {
    candidate = { ...baseCase(), unit_display: '' }
    markScheme = { accepted_value: '', required_unit: '', rounding_rule: null, operands: [], operations: [] }
  } else {
    candidate = {
      ...baseCase(),
      options: ['a', 'b', 'c', 'd', 'e'].map((l) => ({ _key: newKey(), option_id: `opt_${l}`, text: '' })),
    }
    markScheme = { correct_option_id: 'opt_a' }
  }
  return {
    external_id: externalId,
    version_number: 1,
    item_type: type,
    schema_version: 'psa-item-1.1',
    scorer_version: SCORERS[type] || 'sba_v1',
    collection: 'practice',
    maximum_marks: MARKS[type] || 2,
    candidate_content: candidate,
    taxonomy: {
      primary_setting: 'medicine',
      conditions: [],
      presentations: [],
      drugs: [],
      therapeutic_groups: [],
      high_risk_groups: [],
      subtype: {},
    },
    references: [],
    textbook_links: [],
    assets: [],
    provenance: { original_content: true, author_id: '', source_note: '', reference_checked_at: new Date().toISOString().slice(0, 10) },
    mark_scheme: markScheme,
    feedback: {
      overall: '',
      views: { quick: '', detailed: '', eli5: '' },
      prompts: { what_mattered: '', where_to_check: '' },
      ...(sba ? { per_option: {} } : {}),
    },
    self_test: [],
  }
}

// ---------- validation paths → editor fields ----------
export const TABS = [
  ['case', 'Case & task'],
  ['answer', 'Answer'],
  ['marking', 'Marking'],
  ['feedback', 'Feedback'],
  ['tags', 'Tags & refs'],
  ['images', 'Images'],
  ['selftests', 'Self-tests'],
  ['history', 'History'],
  ['json', 'JSON'],
]

const ANSWER_KEYS = new Set(['options', 'prescriptions', 'tasks', 'form_type', 'editable_fields', 'fixed_fields', 'unit_display', 'rounding_instruction'])

/** Input id for a record path: ['candidate_content','options',2,'text'] → 'psa-f-candidate_content-options-2-text'. */
export function fieldId(path) {
  return `psa-f-${path.join('-')}`
}

export function parseIssuePath(path) {
  return String(path || '$')
    .replace(/^\$\.?/, '')
    .split(/\.|\[(\d+)\]/)
    .filter((p) => p !== undefined && p !== '')
    .map((p) => (/^\d+$/.test(p) ? Number(p) : p))
}

export function issuePathToField(path) {
  const parts = parseIssuePath(path)
  const [a, b] = parts
  let tab = 'json'
  if (a === 'candidate_content') tab = ANSWER_KEYS.has(b) ? 'answer' : 'case'
  else if (a === 'mark_scheme') tab = 'marking'
  else if (a === 'feedback') tab = 'feedback'
  else if (a === 'taxonomy') tab = b === 'primary_setting' ? 'case' : 'tags'
  else if (a === 'references' || a === 'textbook_links') tab = 'tags'
  else if (a === 'assets') tab = 'images'
  else if (a === 'self_test') tab = 'selftests'
  else if (a === 'provenance') tab = 'tags'
  return { tab, fieldId: parts.length ? fieldId(parts) : null }
}

export function issueCountsByTab(issues = []) {
  const counts = {}
  for (const i of issues) {
    const { tab } = issuePathToField(i.path)
    counts[tab] = (counts[tab] || 0) + 1
  }
  return counts
}
