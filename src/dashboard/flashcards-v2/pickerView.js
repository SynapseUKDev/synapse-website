// Which specialties and topics the Flashcards menu lists, after search, filters and sort.
// Pure: the picker owns the state, this only narrows and orders.

export const SORTS = { AZ: 'az', ZA: 'za', MOST: 'most' }

export const SORT_OPTIONS = [
  { value: SORTS.AZ, label: 'Sort A–Z' },
  { value: SORTS.ZA, label: 'Sort Z–A' },
  { value: SORTS.MOST, label: 'Most topics' },
]

const norm = (s) => String(s ?? '').trim().toLowerCase()
const byName = (a, b) => a.name.localeCompare(b.name)

/**
 * keepTopic  – optional predicate; topics failing it are dropped.
 * query      – matches a specialty name (all its topics stay) or topic names (only those stay;
 *              the specialty is then marked `narrowed` so the menu can open it).
 * Specialties left with no topic are dropped.
 */
export function viewSpecialties(specialties, { query = '', sort = SORTS.AZ, keepTopic = null } = {}) {
  const q = norm(query)
  const out = []
  for (const sp of specialties) {
    let topics = keepTopic ? sp.topics.filter(keepTopic) : sp.topics
    let narrowed = false
    if (q && !norm(sp.name).includes(q)) {
      topics = topics.filter((t) => norm(t.name).includes(q))
      narrowed = true
    }
    if (!topics.length) continue
    topics = [...topics].sort(byName)
    if (sort === SORTS.ZA) topics.reverse()
    out.push({ ...sp, topics, narrowed })
  }
  if (sort === SORTS.MOST) out.sort((a, b) => b.topics.length - a.topics.length || byName(a, b))
  else out.sort(sort === SORTS.ZA ? (a, b) => byName(b, a) : byName)
  return out
}
