export const REVIEW_BANNER = "Under review. Learners can't see this question."
export const NO_RULE_TEXT = 'The mark scheme has no rule for this answer. If it is a reasonable answer, please report it.'
export const CHANGED_TEXT = 'This question was edited while you were reading it.'
export const GONE_TEXT = 'This question is no longer under review.'

export const STATE_LABELS = { to_do: 'To do', checked: 'Checked by you', reported: 'Reported by you' }

export const SETTING_LABELS = {
  medicine: 'Medicine',
  surgery: 'Surgery',
  elderly_care: 'Elderly care',
  paediatrics: 'Paediatrics',
  psychiatry: 'Psychiatry',
  obstetrics_gynaecology: 'Obstetrics and gynaecology',
  general_practice: 'General practice',
}
export const HIGH_RISK_LABELS = {
  opioids: 'Opioids',
  anticoagulants: 'Anticoagulants',
  insulins: 'Insulins',
  antibiotics: 'Antibiotics',
  infusion_fluids: 'Infusion fluids',
}

const FILTER_KEYS = ['batch', 'section', 'setting', 'high_risk', 'state']

/** The list filters held in the address, so Previous, Next and Back to list all keep them. */
export function filtersFrom(params) {
  return Object.fromEntries(FILTER_KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)]))
}

export function reviewPath(versionId, filters = {}) {
  const search = new URLSearchParams(filters).toString()
  return `/dashboard/psa-review${versionId ? `/${versionId}` : ''}${search ? `?${search}` : ''}`
}
