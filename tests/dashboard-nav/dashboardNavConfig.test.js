import { describe, expect, it } from 'vitest'
import { getDashboardNavItems } from '../../src/dashboard/sidebar/dashboardNavConfig.js'

const ids = (user) => getDashboardNavItems(user).map((item) => item.id)

describe('getDashboardNavItems', () => {
  it('gives institution admins their Institution page plus the full study platform', () => {
    expect(ids({ capabilities: { is_institution_admin: true } })).toEqual([
      'institution',
      'dashboard',
      'question-bank',
      'textbook',
      'osce',
      'mock-exams',
      'analytics',
    ])
  })

  it('leaves the student nav unchanged', () => {
    expect(ids({ capabilities: {} })).toEqual([
      'dashboard',
      'question-bank',
      'textbook',
      'osce',
      'mock-exams',
      'analytics',
    ])
  })

  it('hides items whose feature is switched off', () => {
    const features = { question_bank: true, textbook: true, osce: true, mock_exams: false, analytics: false, psa: false }
    expect(getDashboardNavItems({ capabilities: {} }, features).map((i) => i.id)).toEqual([
      'dashboard',
      'question-bank',
      'textbook',
      'osce',
    ])
  })

  it('shows PSA after Mock Exams only when features.psa is true', () => {
    const on = getDashboardNavItems({ capabilities: {} }, { psa: true }).map((i) => i.id)
    expect(on).toEqual(['dashboard', 'question-bank', 'textbook', 'osce', 'mock-exams', 'psa', 'analytics'])
    expect(getDashboardNavItems({ capabilities: {} }, { psa: false }).map((i) => i.id)).not.toContain('psa')
    expect(getDashboardNavItems({ capabilities: {} }).map((i) => i.id)).not.toContain('psa')
  })

  it('links PSA to /dashboard/psa', () => {
    const psa = getDashboardNavItems({ capabilities: {} }, { psa: true }).find((i) => i.id === 'psa')
    expect(psa).toMatchObject({ label: 'PSA', to: '/dashboard/psa' })
  })

  it('shows PSA review to reviewers only, even while PSA is off', () => {
    expect(getDashboardNavItems({ capabilities: { can_review: true } }, { psa: false }).map((i) => i.id)).toContain('psa-review')
    for (const capabilities of [{}, { is_admin: true }, { can_manage_psa: true, can_access_admin: true }])
      expect(getDashboardNavItems({ capabilities }, { psa: true }).map((i) => i.id)).not.toContain('psa-review')
  })
})
