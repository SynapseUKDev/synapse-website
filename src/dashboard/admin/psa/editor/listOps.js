import { getIn, newKey } from './psaItemFormModel'

/** List helpers for the editor sections: they return the new list for onSet(path, list). */
export function moveItem(list, from, to) {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function listAt(form, path) {
  const v = getIn(form, path)
  return Array.isArray(v) ? v : []
}

export function withKey(obj) {
  return { _key: newKey(), ...obj }
}
