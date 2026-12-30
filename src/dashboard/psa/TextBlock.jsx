import { useContext } from 'react'
import { TextBlockWrapper } from './textBlockWrapper'

/** A named part of a question. Learners get the children alone, with nothing added to the page. */
export default function TextBlock({ id, children }) {
  const wrap = useContext(TextBlockWrapper)
  return wrap ? wrap(id, children) : children
}
