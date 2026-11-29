import { useEffect, useId, useRef, useState } from 'react'
import { LuFilter } from 'react-icons/lu'

// Filter button with a small panel of on/off options ({key, label}). `active` is a Set of keys.
// The panel closes on Escape or a press outside it.

export default function FilterMenu({ options, active, onToggle, onClear }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const count = options.filter((o) => active.has(o.key)).length

  return (
    <div className="fcm-filter" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="fcm-control"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={count ? `Filter, ${count} active` : 'Filter'}
        onClick={() => setOpen((o) => !o)}
      >
        <LuFilter size={16} aria-hidden="true" />
        Filter
        {count > 0 && <span className="fcm-filter__badge">{count}</span>}
      </button>
      {open && (
        <div id={panelId} className="fcm-filter__panel" role="group" aria-label="Filter topics">
          {options.map((o) => (
            <label key={o.key} className="fcm-filter__option">
              <input type="checkbox" checked={active.has(o.key)} onChange={() => onToggle(o.key)} />
              {o.label}
            </label>
          ))}
          {count > 0 && (
            <button type="button" className="fcm-filter__clear" onClick={onClear}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  )
}
