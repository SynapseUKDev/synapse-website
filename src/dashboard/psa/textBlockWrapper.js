import { createContext } from 'react'

/** `(id, children) => element`, or null. Only the reviewer page sets it, to make each block commentable. */
export const TextBlockWrapper = createContext(null)
