import {
  LuChartLine,
  LuCircleHelp,
  LuBookOpen,
  LuTimer,
  LuShield,
  LuStethoscope,
  LuTrendingUp,
  LuBuilding2,
  LuPill,
  LuClipboardCheck,
} from 'react-icons/lu'
import { disabledNavIds, isFeatureEnabled } from '../../featureFlags/registry'

/**
 * Single source of truth for dashboard primary nav (desktop sidebar + mobile menu).
 *
 * `features` is GET /me → features. Items covered by a disabled flag are dropped; a missing
 * key falls back per lifecycle (new features hidden, established shown). PSA appears after
 * Mock Exams only when features.psa is true. PSA review is for reviewers, whatever the flag says.
 */
export function getDashboardNavItems(user, features) {
  const isAdmin = !!user?.is_admin || !!user?.capabilities?.is_admin || !!user?.capabilities?.can_access_admin
  const isReviewer = !!user?.capabilities?.can_review

  // Institution admins manage their students but can also use the platform
  // themselves, so their Institution page sits in front of the usual nav.
  const isInstitutionAdmin = !!user?.capabilities?.is_institution_admin

  const hidden = disabledNavIds(features)

  const items = [
    ...(isInstitutionAdmin
      ? [{ id: 'institution', label: 'Institution', icon: LuBuilding2, to: '/dashboard/institution' }]
      : []),
    { id: 'dashboard', label: 'Dashboard', icon: LuChartLine, to: '/dashboard' },
    { id: 'question-bank', label: 'Question Bank', icon: LuCircleHelp, to: '/dashboard/question-bank' },
    { id: 'textbook', label: 'UKMLA Textbook', icon: LuBookOpen, to: '/dashboard/textbook' },
    { id: 'osce', label: 'OSCEs', icon: LuStethoscope, to: '/dashboard/osce' },
    { id: 'mock-exams', label: 'Mock Exams', icon: LuTimer, to: '/dashboard/mock-exams' },
    ...(isFeatureEnabled(features, 'psa') ? [{ id: 'psa', label: 'PSA', icon: LuPill, to: '/dashboard/psa' }] : []),
    ...(isReviewer ? [{ id: 'psa-review', label: 'PSA review', icon: LuClipboardCheck, to: '/dashboard/psa-review' }] : []),
    { id: 'analytics', label: 'Analytics', icon: LuTrendingUp, to: '/dashboard/analytics' },
    ...(isAdmin && !isReviewer ? [{ id: 'admin', label: 'Admin', icon: LuShield, to: '/dashboard/admin' }] : []),
  ]
  return items.filter((item) => !hidden.has(item.id))
}
