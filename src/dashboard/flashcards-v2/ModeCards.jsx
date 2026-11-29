import { LuBookOpen, LuCalendarDays, LuChevronRight, LuSparkles } from 'react-icons/lu'
import { MODES } from './buildDeck'

// Due / New / Free study as three cards. They are tabs for the topic list below (#fc2-picker-panel).

const MODE_CARDS = [
  { mode: MODES.DUE, Icon: LuCalendarDays, title: 'Due', sub: 'Cards that need review' },
  { mode: MODES.NEW, Icon: LuSparkles, title: 'New cards', sub: 'Cards you have not studied yet' },
  { mode: MODES.FREE, Icon: LuBookOpen, title: 'Free study', sub: 'Browse all topics' },
]

export default function ModeCards({ mode, onChange, dueCount = null }) {
  return (
    <div className="fcm-modes" role="tablist" aria-label="Study mode">
      {MODE_CARDS.map(({ mode: m, Icon, title, sub }) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          aria-controls="fc2-picker-panel"
          className="fcm-mode"
          onClick={() => onChange(m)}
        >
          <span className="fcm-mode__icon">
            <Icon size={24} aria-hidden="true" />
          </span>
          <span className="fcm-mode__text">
            <span className="fcm-mode__title">{title}</span>
            <span className="fcm-mode__sub">{sub}</span>
          </span>
          {m === MODES.DUE && dueCount > 0 && <span className="fcm-mode__badge">{dueCount}</span>}
          <LuChevronRight className="fcm-mode__chev" size={20} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
