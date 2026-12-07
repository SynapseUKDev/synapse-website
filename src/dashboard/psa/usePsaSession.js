import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as psaApi from './psaApi'

/**
 * Session data for PsaSession (T074): the session view (navigator, summary, timer), the current
 * `?p=` position's candidate payload and, once released, its review. Submit, flag and finalise
 * call the server and refresh. Nothing is cached in browser storage.
 */
export function usePsaSession(sessionId, api = psaApi) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [view, setView] = useState(null)
  const [payload, setPayload] = useState(null)
  const [review, setReview] = useState(null)
  const [error, setError] = useState(null)
  const [loadingPosition, setLoadingPosition] = useState(true)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const loadSeq = useRef(0)

  const total = view?.summary?.total || 0
  const requested = Number(searchParams.get('p')) || 1
  const position = total ? Math.min(Math.max(1, requested), total) : requested

  const loadView = useCallback(async () => {
    try {
      const v = await api.getSession(sessionId)
      setView(v)
      if (v?.server_now) setClockOffsetMs(Date.parse(v.server_now) - Date.now())
      setError(null)
      return v
    } catch (e) {
      setError(e)
      return null
    }
  }, [api, sessionId])

  const loadPosition = useCallback(
    async (p) => {
      const seq = ++loadSeq.current
      setLoadingPosition(true)
      try {
        const data = await api.getPosition(sessionId, p)
        let rev = null
        if (data?.result_released) {
          try {
            rev = await api.getReview(sessionId, p)
          } catch (e) {
            if (e?.code !== 'RESULTS_NOT_RELEASED') throw e
          }
        }
        if (seq !== loadSeq.current) return
        setPayload(data)
        setReview(rev)
      } catch (e) {
        if (seq !== loadSeq.current) return
        if (e?.code === 'WITHDRAWN') {
          setPayload({ position: p, withdrawn: true, message: e.message })
          setReview(null)
        } else {
          setError(e)
        }
      } finally {
        if (seq === loadSeq.current) setLoadingPosition(false)
      }
    },
    [api, sessionId]
  )

  useEffect(() => {
    loadView()
  }, [loadView])

  useEffect(() => {
    if (view) loadPosition(position)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position, !!view, loadPosition])

  const goTo = useCallback(
    (p) => {
      const next = new URLSearchParams(searchParams)
      next.set('p', String(p))
      setSearchParams(next)
    },
    [searchParams, setSearchParams]
  )

  const submit = useCallback(
    async (response) => {
      const rev = await api.submitPosition(sessionId, position, {
        response,
        itemVersionId: payload?.item_version_id,
      })
      setReview(rev)
      setPayload((prev) => (prev ? { ...prev, locked: true, result_released: true, draft: { ...(prev.draft || {}), response } } : prev))
      await loadView()
      return rev
    },
    [api, sessionId, position, payload?.item_version_id, loadView]
  )

  const toggleFlag = useCallback(async () => {
    const flagged = !payload?.flagged
    setPayload((prev) => (prev ? { ...prev, flagged } : prev))
    try {
      await api.setFlag(sessionId, position, flagged)
    } finally {
      await loadView()
    }
  }, [api, sessionId, position, payload?.flagged, loadView])

  const finalise = useCallback(async () => {
    const out = await api.finaliseSession(sessionId)
    await loadView()
    return out
  }, [api, sessionId, loadView])

  return {
    view,
    payload,
    review,
    error,
    loadingPosition,
    position,
    total,
    clockOffsetMs,
    goTo,
    submit,
    toggleFlag,
    finalise,
    reloadView: loadView,
    reloadPosition: () => loadPosition(position),
  }
}
