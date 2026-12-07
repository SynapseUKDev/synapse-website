import React, { useCallback, useEffect, useState } from 'react'
import PsaDialog from '../shell/PsaDialog'
import * as psaApi from '../psaApi'

function formatWhen(v) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v))
  } catch {
    return ''
  }
}

/**
 * Discussion for one item version (T129). Threaded one level (replies under a comment), a
 * composer, and a neutral locked state before the learner's result is released.
 */
export default function DiscussionDrawer({ open, onClose, itemVersionId, api = psaApi }) {
  const [comments, setComments] = useState(null)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [posting, setPosting] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await api.getComments(itemVersionId)
      setComments(res.comments || [])
      setLocked(false)
    } catch (e) {
      if (e?.code === 'DISCUSSION_LOCKED') setLocked(true)
      else setError(e?.message || 'Could not load the discussion.')
      setComments([])
    }
  }, [api, itemVersionId])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  const post = async (e) => {
    e.preventDefault()
    if (!body.trim()) return
    setPosting(true)
    try {
      const c = await api.postComment(itemVersionId, { body: body.trim(), parentId: replyTo?.id })
      setComments((prev) => [c, ...(prev || [])])
      setBody('')
      setReplyTo(null)
    } catch (err) {
      setError(err?.message || 'Could not post your comment.')
    } finally {
      setPosting(false)
    }
  }

  const roots = (comments || []).filter((c) => !c.parent_id).reverse()
  const replies = (id) => (comments || []).filter((c) => c.parent_id === id).reverse()

  const renderComment = (c) => (
    <li key={c.id} className="psa-comment">
      <div className="psa-comment-meta">
        <strong>{c.author}</strong> <span className="small">{formatWhen(c.created_at)}</span>
      </div>
      <p>{c.deleted ? <em>Comment removed.</em> : c.body}</p>
      {!c.parent_id && !c.deleted ? (
        <button type="button" className="quietbtn" onClick={() => setReplyTo(c)}>
          Reply
        </button>
      ) : null}
      {replies(c.id).length ? <ul className="psa-replies">{replies(c.id).map(renderComment)}</ul> : null}
    </li>
  )

  return (
    <PsaDialog open={open} title="Discussion" onClose={onClose}>
      {locked ? (
        <p className="inset">Discussion opens after you have answered this question.</p>
      ) : (
        <>
          {error ? <p className="validation">{error}</p> : null}
          {comments === null ? <p className="small">Loading…</p> : null}
          {comments && comments.length === 0 && !error ? <p className="small">No comments yet. Start the discussion.</p> : null}
          <ul className="psa-comments">{roots.map(renderComment)}</ul>
          <form onSubmit={post}>
            <label className="field" htmlFor="psa-comment-body">
              {replyTo ? `Reply to ${replyTo.author}` : 'Add a comment'}
            </label>
            <textarea
              id="psa-comment-body"
              className="searchbox"
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="dialogactions">
              <button type="submit" className="primary" disabled={posting || !body.trim()}>
                {posting ? 'Posting…' : 'Post'}
              </button>
              {replyTo ? (
                <button type="button" onClick={() => setReplyTo(null)}>
                  Cancel reply
                </button>
              ) : null}
            </div>
          </form>
        </>
      )}
    </PsaDialog>
  )
}
