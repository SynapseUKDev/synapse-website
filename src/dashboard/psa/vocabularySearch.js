/**
 * Client-side vocabulary helpers (T106), ported from the demo's normalizeSearch, rank and
 * catalogueLabel. Must rank exactly like synapse-backend/src/psa/services/vocabularySearch.ts:
 * exact → prefix → word prefix → contains, then alphabetical (en-GB). Text only: nothing about
 * correctness ever affects the order.
 */

export const MIN_QUERY_LENGTH = 3

export function normalizeSearch(s) {
  return String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[.]/g, '')
    .replace(/[-\s]+/g, ' ')
}

/** 0 exact · 1 prefix · 2 word prefix · 3 contains · null no match. */
export function rankText(candidates, query) {
  const t = normalizeSearch(query)
  if (!t) return 0
  const all = candidates.map(normalizeSearch)
  if (all.some((s) => s === t)) return 0
  if (all.some((s) => s.startsWith(t))) return 1
  if (all.some((s) => s.split(' ').some((w) => w.startsWith(t)))) return 2
  if (all.some((s) => s.includes(t))) return 3
  return null
}

/** "Twice daily (BD)": the first 2–4 letter upper-case alias. */
export function choiceDisplayLabel(label, aliases = []) {
  const abbr = aliases.find((a) => /^[A-Z]{2,4}$/.test(a))
  return abbr ? `${label} (${abbr})` : label
}

/** Filters one field's full list by the typed text. An empty query returns the full list. */
export function filterChoices(items, query) {
  return items
    .map((item) => ({ item, r: rankText([item.label, ...(item.aliases || [])], query) }))
    .filter((x) => x.r !== null)
    .sort((a, b) => a.r - b.r || a.item.label.localeCompare(b.item.label, 'en-GB'))
    .map((x) => x.item)
}
