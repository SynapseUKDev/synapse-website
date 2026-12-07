import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Draft autosave for one position (T097, FR-028, ui-contract "State, persistence").
 *
 *  - "Saving…" as soon as there are unsaved changes, then a 500 ms debounce.
 *  - flush() saves immediately (navigate, flag, finish, close) and resolves when stored.
 *  - Every save sends revision = last stored + 1; 409 STALE_REVISION calls onStale (reload),
 *    409 POSITION_LOCKED / SESSION_CLOSED → "Response locked" and onClosed.
 *  - Network and 5xx errors retry with exponential backoff (1 s → 30 s): "Couldn't save — retrying".
 *  - Answers are never written to localStorage or sessionStorage.
 */

export const SAVE_STATUS_TEXT = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  retrying: "Couldn't save — retrying",
  locked: 'Response locked',
  error: "Couldn't save this answer",
}

const MAX_BACKOFF_MS = 30_000

export function useAutosave({ save, initialRevision = 0, locked = false, debounceMs = 500, onStale, onClosed, resetKey }) {
  const [status, setStatus] = useState(locked ? 'locked' : 'idle')
  const [errorMessage, setErrorMessage] = useState('')
  const revision = useRef(initialRevision)
  const pending = useRef(null)
  const timer = useRef(null)
  const retryTimer = useRef(null)
  const backoff = useRef(1000)
  const inflight = useRef(null)
  const isLocked = useRef(locked)
  const retrying = useRef(false)
  const saveRef = useRef(save)
  const callbacks = useRef({ onStale, onClosed })
  saveRef.current = save
  callbacks.current = { onStale, onClosed }

  // A new position (or a reload after a stale save) starts from its stored revision.
  useEffect(() => {
    revision.current = initialRevision
    pending.current = null
    isLocked.current = locked
    backoff.current = 1000
    clearTimeout(timer.current)
    clearTimeout(retryTimer.current)
    setStatus(locked ? 'locked' : 'idle')
    setErrorMessage('')
  }, [resetKey, initialRevision, locked])

  const runSave = useCallback(async () => {
    if (inflight.current) {
      await inflight.current
      if (pending.current === null) return
    }
    if (pending.current === null || isLocked.current) return
    const response = pending.current
    pending.current = null
    const next = revision.current + 1
    const attempt = (async () => {
      try {
        const out = await saveRef.current({ response, revision: next })
        revision.current = Number(out?.revision) || next
        backoff.current = 1000
        retrying.current = false
        setErrorMessage('')
        setStatus(pending.current === null ? 'saved' : 'saving')
      } catch (e) {
        const code = e?.code
        if (code === 'STALE_REVISION') {
          revision.current = Number(e?.details?.current_revision) || revision.current
          setStatus('idle')
          callbacks.current.onStale?.(e)
        } else if (code === 'POSITION_LOCKED' || code === 'SESSION_CLOSED') {
          isLocked.current = true
          pending.current = null
          setStatus('locked')
          callbacks.current.onClosed?.(e)
        } else if (e?.retryable) {
          if (pending.current === null) pending.current = response
          retrying.current = true
          setStatus('retrying')
          clearTimeout(retryTimer.current)
          retryTimer.current = setTimeout(() => {
            runSave()
          }, backoff.current)
          backoff.current = Math.min(backoff.current * 2, MAX_BACKOFF_MS)
        } else {
          setStatus('error')
          setErrorMessage(e?.message || SAVE_STATUS_TEXT.error)
        }
      }
    })()
    inflight.current = attempt
    await attempt
    inflight.current = null
    // Changes typed while saving are picked up by their own debounce timer or by flush().
  }, [])

  const schedule = useCallback(
    (response) => {
      if (isLocked.current) return
      pending.current = response
      setStatus('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        runSave()
      }, debounceMs)
    },
    [debounceMs, runSave]
  )

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    clearTimeout(retryTimer.current)
    if (pending.current === null && !inflight.current) return
    await runSave()
    // Edits made during the save go straight out too — unless we're backing off after a failure.
    if (pending.current !== null && !isLocked.current && !retrying.current) await runSave()
  }, [runSave])

  // Best effort on close/unmount: start the save; the page may not wait for it.
  useEffect(() => {
    const onLeave = () => {
      if (pending.current !== null) runSave()
    }
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('beforeunload', onLeave)
      clearTimeout(timer.current)
      clearTimeout(retryTimer.current)
      onLeave()
    }
  }, [runSave])

  return {
    status,
    statusText: SAVE_STATUS_TEXT[status] ?? '',
    errorMessage,
    schedule,
    flush,
    hasPending: () => pending.current !== null || !!inflight.current,
    revision: () => revision.current,
  }
}
