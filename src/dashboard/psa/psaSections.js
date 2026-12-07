import {
  LuCalculator,
  LuChartColumn,
  LuClipboardCheck,
  LuMessageCircleMore,
  LuNetwork,
  LuPill,
  LuTestTube,
  LuTriangleAlert,
} from 'react-icons/lu'

/** The eight PSA sections in blueprint order (same codes and labels as the server's SECTION_INFO). */
export const PSA_SECTIONS = [
  { code: 'PWS', label: 'Prescribing', icon: LuPill, tone: 'green' },
  {
    code: 'REV',
    label: 'Prescription Review',
    icon: LuClipboardCheck,
    tone: 'violet',
  },
  { code: 'MAN', label: 'Planning Management', icon: LuNetwork, tone: 'green' },
  {
    code: 'COM',
    label: 'Providing Information',
    icon: LuMessageCircleMore,
    tone: 'violet',
  },
  {
    code: 'CAL',
    label: 'Calculation Skills',
    icon: LuCalculator,
    tone: 'green',
  },
  {
    code: 'ADR',
    label: 'Adverse Drug Reactions',
    icon: LuTriangleAlert,
    tone: 'violet',
  },
  { code: 'TDM', label: 'Drug Monitoring', icon: LuTestTube, tone: 'green' },
  {
    code: 'DAT',
    label: 'Data Interpretation',
    icon: LuChartColumn,
    tone: 'violet',
  },
]

export const sectionLabel = (code) => PSA_SECTIONS.find((s) => s.code === code)?.label ?? code

/** "Tutor mode · 6 of 10 answered" for a resumable set. */
export function resumeMeta(session) {
  const answered = session?.summary?.answered ?? 0
  const total = session?.summary?.total ?? session?.navigator?.length ?? 0
  return `${session?.mode === 'exam' ? 'Exam' : 'Tutor'} mode · ${answered} of ${total} answered${session?.deadline_at ? ' · timed' : ''}`
}

/** A name for the set on the resume strip. */
export function resumeTitle(session) {
  if (session?.is_full_blueprint) return 'Resume mock paper'
  if (session?.strategy === 'review') return 'Resume review set'
  if (session?.strategy === 'custom') return 'Resume custom practice'
  return 'Resume mixed practice'
}
