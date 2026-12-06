/**
 * Website half of the feature-flag registry (specs/001-psa-practice-interface,
 * contracts/feature-flags-api.md). Must list the same keys as the backend registry
 * (synapse-backend/src/featureFlags/registry.ts); tests/feature-flags/registryParity.test.jsx
 * compares it against backendRegistry.json, which `npm run featureflags:export` in the
 * backend writes.
 *
 * The server decides who can see what and sends booleans in GET /me → `features`.
 * This file only says which pages and nav items each key covers, and what to assume
 * when a key is missing (an older backend): new features hidden, established ones shown.
 */
export const FEATURE_FLAGS = Object.freeze([
  { key: 'psa', lifecycle: 'new', clientRoutes: ['/dashboard/psa'], navIds: ['psa'] },
  {
    key: 'question_bank',
    lifecycle: 'established',
    clientRoutes: ['/dashboard/question-bank', '/dashboard/study-sets'],
    navIds: ['question-bank'],
  },
  {
    key: 'group_study',
    lifecycle: 'established',
    clientRoutes: [
      '/dashboard/group-study',
      '/dashboard/question-bank/group_setup',
      '/dashboard/question-bank/group-practice',
      '/dashboard/question-bank/group-leaderboard',
    ],
    navIds: [],
  },
  { key: 'textbook', lifecycle: 'established', clientRoutes: ['/dashboard/textbook'], navIds: ['textbook'] },
  { key: 'osce', lifecycle: 'established', clientRoutes: ['/dashboard/osce'], navIds: ['osce'] },
  { key: 'mock_exams', lifecycle: 'established', clientRoutes: ['/dashboard/mock-exams'], navIds: ['mock-exams'] },
  {
    key: 'flashcards',
    lifecycle: 'established',
    clientRoutes: ['/dashboard/question-bank/flashcards', '/dashboard/question-bank/flashcards-v1'],
    navIds: [],
  },
  { key: 'analytics', lifecycle: 'established', clientRoutes: ['/dashboard/analytics'], navIds: ['analytics'] },
  { key: 'study_reports', lifecycle: 'established', clientRoutes: ['/dashboard/analytics/report'], navIds: [] },
])

const BY_KEY = new Map(FEATURE_FLAGS.map((f) => [f.key, f]))

export function getFeatureFlag(key) {
  return BY_KEY.get(key) || null
}

/** true/false from /me when present; otherwise new → false, established → true; unknown → false. */
export function isFeatureEnabled(features, key) {
  const value = features?.[key]
  if (typeof value === 'boolean') return value
  return BY_KEY.get(key)?.lifecycle === 'established'
}

/** Nav item ids to hide for this user. */
export function disabledNavIds(features) {
  const ids = new Set()
  for (const flag of FEATURE_FLAGS) {
    if (!isFeatureEnabled(features, flag.key)) flag.navIds.forEach((id) => ids.add(id))
  }
  return ids
}
