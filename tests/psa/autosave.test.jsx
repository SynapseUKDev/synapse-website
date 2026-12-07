import React, { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useAutosave } from '../../src/dashboard/psa/useAutosave'

function Harness({ save, onReady, onStale, onClosed, initialRevision = 0 }) {
  const a = useAutosave({ save, initialRevision, onStale, onClosed, resetKey: 'p1' })
  useEffect(() => {
    onReady(a)
  })
  return <span data-testid="status">{a.statusText}</span>
}

const status = () => screen.getByTestId('status').textContent

describe('useAutosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function setup(save, extra = {}) {
    let api
    render(<Harness save={save} onReady={(a) => (api = a)} {...extra} />)
    return () => api
  }

  it('shows "Saving…" immediately, debounces 500 ms, then "Saved" within 1 s', async () => {
    const save = vi.fn(async ({ revision }) => ({ revision }))
    const api = setup(save)
    act(() => api().schedule({ value: '1' }))
    expect(status()).toBe('Saving…')
    act(() => api().schedule({ value: '12' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(499)
    })
    expect(save).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ response: { value: '12' }, revision: 1 })
    expect(status()).toBe('Saved')
  })

  it('flushes immediately and increments the revision each save', async () => {
    const save = vi.fn(async ({ revision }) => ({ revision }))
    const api = setup(save)
    act(() => api().schedule({ value: '1' }))
    await act(async () => {
      await api().flush()
    })
    act(() => api().schedule({ value: '2' }))
    await act(async () => {
      await api().flush()
    })
    expect(save.mock.calls.map((c) => c[0].revision)).toEqual([1, 2])
  })

  it('a 409 STALE_REVISION calls onStale (reload)', async () => {
    const onStale = vi.fn()
    const save = vi.fn(async () => {
      throw Object.assign(new Error('stale'), { code: 'STALE_REVISION', details: { current_revision: 9 } })
    })
    const api = setup(save, { onStale })
    act(() => api().schedule({ value: '1' }))
    await act(async () => {
      await api().flush()
    })
    expect(onStale).toHaveBeenCalled()
  })

  it('a closed set shows "Response locked"', async () => {
    const onClosed = vi.fn()
    const save = vi.fn(async () => {
      throw Object.assign(new Error('closed'), { code: 'SESSION_CLOSED' })
    })
    const api = setup(save, { onClosed })
    act(() => api().schedule({ value: '1' }))
    await act(async () => {
      await api().flush()
    })
    expect(status()).toBe('Response locked')
    expect(onClosed).toHaveBeenCalled()
  })

  it('retries with backoff after a network error: "Couldn\'t save — retrying"', async () => {
    let fail = true
    const save = vi.fn(async ({ revision }) => {
      if (fail) throw Object.assign(new Error('offline'), { code: 'NETWORK', retryable: true })
      return { revision }
    })
    const api = setup(save)
    act(() => api().schedule({ value: '1' }))
    await act(async () => {
      await api().flush()
    })
    expect(status()).toBe("Couldn't save — retrying")
    fail = false
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(save).toHaveBeenCalledTimes(2)
    expect(status()).toBe('Saved')
  })

  it('never writes answers to browser storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const save = vi.fn(async ({ revision }) => ({ revision }))
    const api = setup(save)
    act(() => api().schedule({ value: 'secret' }))
    await act(async () => {
      await api().flush()
    })
    expect(setItem).not.toHaveBeenCalled()
    setItem.mockRestore()
  })
})
