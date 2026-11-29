import { useMemo, useState } from 'react'
import { LuArrowUpDown, LuChevronDown, LuChevronRight, LuPlay, LuSearch } from 'react-icons/lu'
import { MAX_NEW_CARDS, MODES } from './buildDeck'
import FilterMenu from './FilterMenu'
import ModeCards from './ModeCards'
import { SORT_OPTIONS, SORTS, viewSpecialties } from './pickerView'
import { specialtyIcon } from './specialtyIcons'
import './FlashcardsMenu.css'

// Flashcards menu: Due / New / Free mode cards, then the specialty → topic tree from
// GET /flashcards/v2/topics with search, sort, filters and multi-select.
// Learner topics carry cardCount (live cards); admin preview topics carry liveCount and approvedCount
// (approved = validated and not live yet), so an admin studies live + approved cards.
// In Due mode, when the container knows the due count per topic (dueByTopic), only topics with due
// cards are listed, each with its due count. Search and filters only narrow what is listed: a
// selected topic they hide still counts towards the session; a topic the mode hides does not.
// Presentational: the container owns loading the topics and building the deck.

const FILTER = { SELECTED: 'selected', DUE: 'due', NOT_LIVE: 'notLive' }

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const live = (t) => t.liveCount ?? t.cardCount ?? 0
const approved = (t) => live(t) + (t.approvedCount ?? 0) // approvedCount is the not-live part
const studyCards = (t) => t.cardCount ?? approved(t)

function sessionHint(mode, topicCount, cardCount, dueKnown) {
  if (!topicCount) return 'Select one or more topics to start a study session'
  if (mode === MODES.DUE) return dueKnown ? `${plural(cardCount, 'card')} due` : 'Cards due in the selected topics'
  if (mode === MODES.NEW) return `Up to ${plural(Math.min(cardCount, MAX_NEW_CARDS), 'new card')}`
  return `${plural(cardCount, 'card')} to study`
}

const toggled = (set, id) => {
  const next = new Set(set)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

export default function TopicPicker({
  topics,
  onRetry,
  admin = false,
  onManage = null,
  dueCount = null,
  dueByTopic = null,
  onStart,
  starting = false,
  startError = null,
  notice = null,
}) {
  const [mode, setMode] = useState(MODES.FREE)
  const [expanded, setExpanded] = useState(() => new Set())
  const [closedInSearch, setClosedInSearch] = useState(() => new Set()) // search-opened specialties the user closed
  const [selected, setSelected] = useState(() => new Set())
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(SORTS.AZ)
  const [filters, setFilters] = useState(() => new Set())

  const allSpecialties = useMemo(() => topics.specialties ?? [], [topics.specialties])
  const dueKnown = dueByTopic instanceof Map
  const dueFiltered = mode === MODES.DUE && dueKnown
  const dueOf = (t) => dueByTopic?.get(t.id) ?? 0

  // What the mode offers: only these topics count towards the selection and the session.
  const eligible = useMemo(
    () =>
      viewSpecialties(allSpecialties, { keepTopic: dueFiltered ? (t) => (dueByTopic.get(t.id) ?? 0) > 0 : null }),
    [allSpecialties, dueFiltered, dueByTopic],
  )

  const filterOptions = useMemo(() => {
    const options = [{ key: FILTER.SELECTED, label: 'Selected topics only' }]
    if (dueKnown && mode !== MODES.DUE) options.push({ key: FILTER.DUE, label: 'Topics with due cards' })
    if (admin) options.push({ key: FILTER.NOT_LIVE, label: 'Topics with cards not live yet' })
    return options
  }, [dueKnown, mode, admin])

  // What is listed: the eligible topics after search, filters and sort.
  const listed = useMemo(() => {
    const on = (key) => filters.has(key) && filterOptions.some((o) => o.key === key)
    const tests = []
    if (on(FILTER.SELECTED)) tests.push((t) => selected.has(t.id))
    if (on(FILTER.DUE)) tests.push((t) => (dueByTopic.get(t.id) ?? 0) > 0)
    if (on(FILTER.NOT_LIVE)) tests.push((t) => (t.approvedCount ?? 0) > 0)
    const keepTopic = tests.length ? (t) => tests.every((test) => test(t)) : null
    return viewSpecialties(eligible, { query, sort, keepTopic })
  }, [eligible, query, sort, filters, filterOptions, selected, dueByTopic])

  const shownSelected = useMemo(() => {
    const ids = []
    for (const sp of eligible) for (const t of sp.topics) if (selected.has(t.id)) ids.push(t.id)
    return ids
  }, [eligible, selected])
  const selectedCards = useMemo(() => {
    let n = 0
    for (const sp of eligible)
      for (const t of sp.topics) if (selected.has(t.id)) n += dueFiltered ? dueByTopic.get(t.id) ?? 0 : studyCards(t)
    return n
  }, [eligible, selected, dueFiltered, dueByTopic])

  if (topics.status === 'loading') {
    return (
      <div className="fc2-picker__state" role="status">
        <div className="fc-spinner" aria-hidden="true" />
        <p>Loading topics…</p>
      </div>
    )
  }
  if (topics.status === 'error') {
    return (
      <div className="fc2-picker__state">
        <div role="alert" className="fc2-alert">
          We could not load the topics. {topics.error?.message}
        </div>
        <button type="button" className="fc2-btn fc2-btn--primary" onClick={onRetry}>
          Retry
        </button>
      </div>
    )
  }
  if (!allSpecialties.length) {
    return (
      <div className="fc2-picker__state" role="status">
        <p>No flashcards are available yet.</p>
      </div>
    )
  }

  const searching = query.trim() !== ''
  const isOpen = (sp) => (searching && sp.narrowed ? !closedInSearch.has(sp.id) : expanded.has(sp.id))
  function toggleOpen(sp) {
    if (searching && sp.narrowed) setClosedInSearch((s) => toggled(s, sp.id))
    else setExpanded((s) => toggled(s, sp.id))
  }
  function changeQuery(value) {
    setQuery(value)
    setClosedInSearch(new Set())
  }
  function toggleSpecialty(sp) {
    const ids = sp.topics.map((t) => t.id)
    const all = ids.every((id) => selected.has(id))
    setSelected((s) => {
      const next = new Set(s)
      for (const id of ids) {
        if (all) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }
  function clearNarrowing() {
    changeQuery('')
    setFilters(new Set())
  }

  const canStart = shownSelected.length > 0 && !starting

  return (
    <div className="fcm-picker">
      <ModeCards mode={mode} onChange={setMode} dueCount={dueCount} />

      <div id="fc2-picker-panel" role="tabpanel" aria-label="Topics">
        <div className="fcm-toolbar">
          <label className="fcm-search">
            <LuSearch size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              placeholder="Search topics..."
              aria-label="Search topics"
            />
          </label>
          <label className="fcm-control fcm-sort">
            <LuArrowUpDown size={16} aria-hidden="true" />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort specialties">
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <LuChevronDown size={16} aria-hidden="true" />
          </label>
          <FilterMenu
            options={filterOptions}
            active={filters}
            onToggle={(key) => setFilters((s) => toggled(s, key))}
            onClear={() => setFilters(new Set())}
          />
        </div>

        {dueFiltered && !eligible.length && (
          <p role="status" className="fc2-notice">
            Nothing is due right now. Try New cards or Free study.
          </p>
        )}
        {eligible.length > 0 && !listed.length && (
          <p role="status" className="fc2-notice fcm-nomatch">
            No topics match your search or filters.
            <button type="button" className="fcm-link" onClick={clearNarrowing}>
              Clear
            </button>
          </p>
        )}

        {listed.length > 0 && (
          <ul className="fcm-list">
            {listed.map((sp) => {
              const open = isOpen(sp)
              const ids = sp.topics.map((t) => t.id)
              const nSel = ids.filter((id) => selected.has(id)).length
              const { Icon, tone } = specialtyIcon(sp.name)
              return (
                <li key={sp.id} className="fcm-spec">
                  <div className="fcm-spec__row">
                    <button type="button" className="fcm-spec__toggle" onClick={() => toggleOpen(sp)} aria-expanded={open}>
                      <LuChevronRight className="fcm-spec__chev" size={18} aria-hidden="true" />
                      <span className="fcm-spec__icon" style={{ '--tone': tone }}>
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="fcm-spec__label">
                        <span className="fcm-spec__name">{sp.name}</span>
                        <span className="fcm-spec__count">{plural(sp.topics.length, 'topic')}</span>
                      </span>
                    </button>
                    <label className="fcm-check">
                      <input
                        type="checkbox"
                        checked={nSel === ids.length}
                        ref={(el) => {
                          if (el) el.indeterminate = nSel > 0 && nSel < ids.length
                        }}
                        onChange={() => toggleSpecialty(sp)}
                        aria-label={`Select all topics in ${sp.name}`}
                      />
                      <span className="fcm-check__text">Select all</span>
                    </label>
                  </div>
                  {open && (
                    <ul className="fcm-topics">
                      {sp.topics.map((t) => (
                        <li key={t.id} className="fcm-topic">
                          <label className="fcm-topic__label">
                            <input
                              type="checkbox"
                              checked={selected.has(t.id)}
                              onChange={() => setSelected((s) => toggled(s, t.id))}
                            />
                            <span className="fcm-topic__name">{t.name}</span>
                            <span className="fcm-topic__count">
                              {dueFiltered
                                ? `${dueOf(t)} due`
                                : admin
                                  ? `Live ${live(t)} / Approved ${approved(t)}`
                                  : plural(t.cardCount ?? 0, 'card')}
                            </span>
                          </label>
                          {admin && onManage && (
                            <button
                              type="button"
                              className="fcm-manage"
                              aria-label={`Manage ${t.name}`}
                              onClick={() => onManage({ id: t.id, name: t.name })}
                            >
                              Manage
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {startError && (
        <div role="alert" className="fc2-alert">
          We could not start the session. {startError.message}
        </div>
      )}
      {notice && (
        <p role="status" className="fc2-notice">
          {notice}
        </p>
      )}

      <div className="fcm-footer">
        <strong className="fcm-footer__count">{plural(shownSelected.length, 'topic')} selected</strong>
        <span className="fcm-footer__hint">{sessionHint(mode, shownSelected.length, selectedCards, dueFiltered)}</span>
        <button type="button" className="fcm-start" disabled={!canStart} onClick={() => onStart(mode, shownSelected)}>
          <LuPlay size={18} aria-hidden="true" />
          {starting ? 'Preparing…' : 'Start studying'}
        </button>
      </div>
    </div>
  )
}
