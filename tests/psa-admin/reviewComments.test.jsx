import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminPsa from '../../src/dashboard/admin/psa/AdminPsa.jsx'

const COMMENT = {
  id: 'c1',
  content_type: 'psa_question',
  content_id: 'v1',
  psa_item_id: 'i1',
  content_title: 'PSA-CAL-0001',
  quote: '100 mg in 5 mL',
  comment_text: 'Check the strength.',
  status: 'pending',
  created_at: '2026-12-20T10:00:00Z',
  reviewer: { username: 'Sam', email: '' },
}
let calls
let row

beforeEach(() => {
  calls = []
  row = COMMENT
  vi.stubGlobal('fetch', async (url, init = {}) => {
    calls.push([init.method || 'GET', String(url)])
    if (init.method === 'PATCH') row = { ...row, ...JSON.parse(init.body) }
    const body = init.method === 'PATCH' ? { comment: { id: row.id, status: row.status } } : { comments: [row] }
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
})
afterEach(() => vi.unstubAllGlobals())

async function open() {
  render(
    <MemoryRouter initialEntries={['/dashboard/admin?tab=psa']}>
      <AdminPsa />
    </MemoryRouter>
  )
  fireEvent.click(screen.getByRole('tab', { name: 'Review comments' }))
  fireEvent.click(await screen.findByRole('button', { name: /Check the strength/ }))
}

describe('Admin → PSA → Review comments', () => {
  it('lists PSA comments with a link to the question', async () => {
    await open()
    expect(calls.some(([, u]) => u.includes('/admin/review-comments?content_type=psa_question&status=pending'))).toBe(true)
    expect(screen.getByRole('link', { name: 'Open PSA-CAL-0001' })).toHaveAttribute('href', '/dashboard/admin/psa/items/i1?v=v1')
  })

  it('marks one complete, and re-opens it', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Mark complete' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Re-open' }))
    expect(await screen.findByRole('button', { name: 'Mark complete' })).toBeInTheDocument()
    await waitFor(() => expect(calls.filter(([m]) => m === 'PATCH')).toHaveLength(2))
  })

  it('says when the draft has been deleted', async () => {
    row = { ...COMMENT, psa_item_id: null }
    await open()
    expect(screen.getByText(/This draft has been deleted/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Open PSA/ })).toBeNull()
  })
})
