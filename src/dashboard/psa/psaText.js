/**
 * Shared PSA strings and small pure helpers (kept out of component files so React fast refresh
 * works). Wording follows contracts/ui-contract.md.
 */

/** Same grammar as the server (synapse-backend/src/psa/services/decimal.ts DECIMAL_PATTERN). */
export const DECIMAL_PATTERN = /^(?:\d+(?:\.\d*)?|\.\d+)$/
export const NUMERIC_MESSAGE = 'Enter a number only — no units, signs or exponents.'
export function isValidNumeric(value) {
  return typeof value === 'string' && DECIMAL_PATTERN.test(value)
}

export function capMessage(task, cap) {
  return `Column ${task} allows ${cap} selection${cap === 1 ? '' : 's'}. Untick a row in that column before choosing another.`
}

export const EXIT_TEXT = {
  exam: 'Your answers are saved; the timer keeps running.',
  tutor: 'You can come back to this set from the PSA Question Bank.',
}

export function finishText(done, total) {
  return `${done} of ${total} responses complete. Finishing locks every response, including blank or incomplete drafts, and releases results.`
}

export const STATE_WORDS = {
  unanswered: 'unanswered',
  in_progress: 'in progress',
  answered: 'answered',
  correct: 'correct',
  partial: 'partial marks',
  incorrect: 'incorrect',
  unanswered_final: 'unanswered, final',
  pending: 'awaiting marking',
  withdrawn: 'withdrawn',
}

export function navLabel(entry) {
  return `${entry.position}. ${entry.section_label}, ${STATE_WORDS[entry.state] || entry.state}${entry.flagged ? ', flagged' : ''}`
}

export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`
}

/** 120 minutes per 60 questions, scaled to the set length (FR-012). */
export function standardTimerSeconds(length) {
  return Math.max(60, Math.round(length * 120))
}

export const TEXT_SIZE_KEY = 'psa_text_size'
export const TEXT_SIZES = [
  { value: 1, label: '100%' },
  { value: 1.15, label: '115%' },
  { value: 1.3, label: '130%' },
]

/** Text size is a UI preference only (localStorage, guarded). */
export function readTextSize() {
  try {
    const v = Number(localStorage.getItem(TEXT_SIZE_KEY))
    return TEXT_SIZES.some((s) => s.value === v) ? v : 1
  } catch {
    return 1
  }
}

export const REPORT_REASONS = [
  { value: 'wrong_marking', label: 'The marking looks wrong' },
  { value: 'unsafe', label: 'Unsafe or potentially harmful' },
  { value: 'outdated', label: 'Out of date with current guidance' },
  { value: 'ambiguous', label: 'Ambiguous or unclear' },
  { value: 'poor_feedback', label: 'Poor feedback or explanation' },
  { value: 'typo', label: 'Typo or formatting problem' },
  { value: 'technical', label: 'Something technical went wrong' },
]

/** Result rows supplied by the item itself (DAT reference intervals). */
export function itemIntervals(caseData) {
  const out = []
  for (const block of caseData?.blocks || []) {
    for (const r of block.rows || []) {
      if (r && !Array.isArray(r) && r.ref_interval) out.push(r)
    }
  }
  return out
}

/** FR-071: shown on the PSA Question Bank and results pages. */
export const PRODUCT_DISCLAIMER =
  'EduSynapse PSA practice is an independent revision resource. It is not an official or endorsed Prescribing Safety Assessment, and explanations are not patient-specific medical advice.'

/** Readiness band words (FR-059). Never shown without the disclaimer the server sends. */
export const READINESS_BANDS = {
  needs_improvement: 'Needs improvement',
  borderline: 'Borderline',
  on_track: 'On track',
  strong: 'Strong',
}
