import React, { useEffect, useId, useRef, useState } from 'react'
import { filterChoices, MIN_QUERY_LENGTH, normalizeSearch } from '../vocabularySearch'

/**
 * One prescribing field (T079, T107; ui-contract "PrescriptionForm").
 *
 *  - role=combobox + aria-autocomplete=list + a listbox; results announced through aria-live.
 *  - Local mode (route, frequency, duration, dose): focus or open shows the FULL list for this field;
 *    typing filters only this field.
 *  - Remote mode (medicine): `search(q)` runs from three letters, debounced.
 *  - ArrowUp/Down move, Enter picks, Escape closes and restores the chosen label, Tab closes.
 *  - No free text: leaving the field restores the chosen label; clearing it clears the choice.
 *  - Never shows warnings, colours or hints about correctness.
 */
export default function VocabCombobox({
  label,
  items = [],
  value,
  selectedLabel,
  onSelect,
  search,
  disabled = false,
  placeholder,
  help,
  getLabel = (item) => item.display_label || item.label || item.name,
}) {
  const id = useId()
  const listId = `${id}-list`
  const [text, setText] = useState(selectedLabel || '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [remote, setRemote] = useState([])
  const [loading, setLoading] = useState(false)
  const [announce, setAnnounce] = useState('')
  const debounce = useRef(null)
  const typed = useRef(false)

  useEffect(() => {
    if (!open) setText(selectedLabel || '')
  }, [selectedLabel, open])

  const query = typed.current ? text : ''
  const options = search ? remote : filterChoices(items, query)
  const remoteTooShort = search && normalizeSearch(text).length < MIN_QUERY_LENGTH

  useEffect(() => {
    if (!search || !open) return undefined
    clearTimeout(debounce.current)
    if (normalizeSearch(text).length < MIN_QUERY_LENGTH) {
      setRemote([])
      return undefined
    }
    const controller = new AbortController()
    debounce.current = setTimeout(async () => {
      setLoading(true)
      try {
        setRemote((await search(text, { signal: controller.signal })) || [])
      } catch (e) {
        if (e?.name !== 'AbortError') setRemote([])
      } finally {
        setLoading(false)
      }
    }, 250)
    return () => {
      clearTimeout(debounce.current)
      controller.abort()
    }
  }, [search, text, open])

  useEffect(() => {
    if (!open) return
    if (remoteTooShort) setAnnounce('Type at least three letters')
    else if (loading) setAnnounce('')
    else if (options.length === 0) setAnnounce('No matching choice')
    else setAnnounce(`${options.length} ${options.length === 1 ? 'match' : 'matches'}`)
  }, [open, options.length, remoteTooShort, loading])

  const close = (restore = true) => {
    setOpen(false)
    setActive(-1)
    typed.current = false
    if (restore) setText(selectedLabel || '')
  }

  const pick = (item) => {
    onSelect?.(item)
    setText(getLabel(item))
    setOpen(false)
    setActive(-1)
    typed.current = false
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && options[active]) {
        e.preventDefault()
        pick(options[active])
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault()
        close()
      }
    } else if (e.key === 'Tab') {
      if (open) close()
    }
  }

  const onBlur = () => {
    // Let a click on an option land first.
    setTimeout(() => {
      if (text.trim() === '' && value) onSelect?.(null)
      close(text.trim() !== '')
    }, 120)
  }

  const helpText = help ?? (search ? (open && remoteTooShort ? 'Type at least three letters' : null) : null)

  return (
    <div className="rxChoice">
      <label className="field" htmlFor={`${id}-input`}>
        {label}
      </label>
      <input
        id={`${id}-input`}
        className="searchbox"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-describedby={`${id}-status`}
        autoComplete="off"
        placeholder={placeholder || (search ? 'Type 3 or more letters' : `Search ${label.toLowerCase()}`)}
        value={text}
        disabled={disabled}
        onFocus={() => {
          if (!search) setOpen(true)
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          typed.current = true
          setText(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      />
      <ul className="suggestions" role="listbox" id={listId} aria-label={`${label} suggestions`} hidden={!open || options.length === 0}>
        {options.map((item, i) => (
          <li
            key={item.id}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(item)}
          >
            {getLabel(item)}
          </li>
        ))}
      </ul>
      <span className="simtag" id={`${id}-status`} role="status" aria-live="polite">
        {open ? announce : helpText || ''}
      </span>
    </div>
  )
}
