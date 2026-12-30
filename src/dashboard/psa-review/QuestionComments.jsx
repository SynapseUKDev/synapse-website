import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReviewableContent from '../../components/highlight/ReviewableContent'
import ReviewCommentPopover from '../../components/highlight/ReviewCommentPopover'
import { TextBlockWrapper } from '../psa/textBlockWrapper'
import * as api from './psaReviewApi'

const NO_LAYOUT = { display: 'contents' }
const rectOf = (el) => {
  const { top, bottom, left, width, height } = el.getBoundingClientRect()
  return { top, bottom, left, width, height }
}

/**
 * Highlight comments (US7): select text in a block of the question to comment on it. The list below the
 * question holds every comment, so one is still reachable without a mouse, or once an edit has removed its text.
 */
export default function QuestionComments({ versionId, enabled, onError, children }) {
  const [comments, setComments] = useState([])
  // A selection or a comment being written, or a saved comment being read (`comment`).
  const [popover, setPopover] = useState(null)
  const [busy, setBusy] = useState(false)
  const addRef = useRef(null)

  useEffect(() => {
    const c = new AbortController()
    api
      .listComments(versionId, { signal: c.signal })
      .then((r) => setComments(r.comments || []))
      .catch((e) => {
        if (e.name !== 'AbortError') onError(e, 'Your comments could not be loaded.')
      })
    return () => c.abort()
  }, [versionId, onError])

  const close = useCallback(() => {
    window.getSelection()?.removeAllRanges()
    setPopover(null)
    addRef.current?.focus({ preventScroll: true })
  }, [])

  const run = async (action, failed) => {
    setBusy(true)
    try {
      await action()
      close()
    } catch (e) {
      // Keep what was typed, unless the question itself has gone.
      if (onError(e, failed)) setPopover(null)
    } finally {
      setBusy(false)
    }
  }
  const save = ({ comment_text }) =>
    run(async () => {
      const { quote, start_offset, end_offset, block_id } = popover
      const { comment } = await api.addComment(versionId, { quote, start_offset, end_offset, block_id, comment_text })
      setComments((list) => [...list, comment])
    }, 'Your comment was not saved. Try again.')
  const remove = (id) =>
    run(async () => {
      await api.deleteComment(id)
      setComments((list) => list.filter((c) => c.id !== id))
    }, 'Your comment was not deleted. Try again.')

  // Selecting inside an open popover must not replace it.
  const select = useCallback((selection) => setPopover((open) => open || selection), [])
  const read = useCallback(
    (id, e) => {
      const comment = comments.find((c) => c.id === id)
      const anchorRect = rectOf(e.currentTarget)
      if (comment) setPopover({ comment, quote: comment.quote, anchorRect, isViewOnly: true })
    },
    [comments]
  )

  const wrap = useMemo(() => {
    const wrapBlock = (id, content) => (
      <ReviewableContent
        key={id}
        blockId={id}
        comments={comments}
        pendingHighlight={popover}
        onSelect={select}
        onCommentClick={read}
        enabled={enabled}
        contentKey={versionId}
        checkQuote
        style={NO_LAYOUT}
      >
        {content}
      </ReviewableContent>
    )
    return wrapBlock
  }, [comments, popover, select, read, enabled, versionId])

  return (
    <TextBlockWrapper.Provider value={wrap}>
      {children}
      <section className="psa-rv-comments" aria-labelledby="psa-rv-comments">
        <h2 id="psa-rv-comments">Your comments</h2>
        <p className="small">Select text in the question or its feedback to comment on it. To report a mistake, use Report a problem.</p>
        {comments.length ? (
          <ul>
            {comments.map((c) => (
              <li key={c.id}>
                {c.quote ? <blockquote>{c.quote}</blockquote> : null}
                <p>{c.comment_text}</p>
                <span className="psa-rv-row">
                  <span className="small">{c.status === 'complete' ? 'Dealt with' : 'Waiting for an admin'}</span>
                  <button
                    type="button"
                    className="quietbtn"
                    disabled={busy}
                    aria-label={`Delete comment: ${c.comment_text.slice(0, 60)}`}
                    onClick={() => remove(c.id)}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <button
          type="button"
          className="quietbtn"
          ref={addRef}
          disabled={!enabled}
          onClick={(e) => setPopover({ quote: '', anchorRect: rectOf(e.currentTarget) })}
        >
          Comment on the whole question
        </button>
      </section>
      {popover ? (
        <ReviewCommentPopover
          anchorRect={popover.anchorRect}
          quote={popover.quote}
          comment={popover.comment || null}
          onSubmit={save}
          onClose={close}
          onDelete={popover.comment ? () => remove(popover.comment.id) : null}
          submitting={busy}
        />
      ) : null}
    </TextBlockWrapper.Provider>
  )
}
