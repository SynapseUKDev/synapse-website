import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

const api = vi.hoisted(() => ({ listBatches: vi.fn(), listItems: vi.fn() }))
vi.mock('../../src/dashboard/psa-review/psaReviewApi', () => api)

import PsaReviewHome from '../../src/dashboard/psa-review/PsaReviewHome.jsx'

const BATCH = {
  id: 'b1',
  run_id: 'run-7',
  filename: 'items.jsonl',
  created_at: '2026-12-20T00:00:00Z',
  total: 60,
  my_checked: 10,
  my_reported: 2,
  my_to_do: 48,
}
const ITEM = {
  item_version_id: 'v1',
  external_id: 'PSA-CAL-0001',
  item_type: 'CAL',
  section_label: 'Calculation Skills',
  primary_setting: 'elderly_care',
  my_state: 'reported',
  edit_revision: 0,
}

function Address() {
  const l = useLocation()
  return <output data-testid="address">{l.pathname + l.search}</output>
}
const open = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard/psa-review']}>
      <Address />
      <Routes>
        <Route path="/dashboard/psa-review" element={<PsaReviewHome />} />
        <Route path="/dashboard/psa-review/:id" element={<p>Question page</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  vi.resetAllMocks()
  api.listBatches.mockResolvedValue({ batches: [BATCH] })
  api.listItems.mockResolvedValue({ items: [ITEM], total: 60, page: 1, page_size: 50 })
})

describe('reviewer list page', () => {
  it('shows progress for each import, and the questions', async () => {
    open()
    expect(await screen.findByText('10 checked · 2 reported · 48 to do')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progress in run-7' })).toHaveAttribute('value', '12')
    expect(await screen.findByRole('link', { name: 'PSA-CAL-0001' })).toHaveAttribute('href', '/dashboard/psa-review/v1')
    expect(screen.getByRole('cell', { name: 'Reported by you' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Elderly care' })).toBeInTheDocument()
  })

  it('Continue opens the first question still to do', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Question page')).toBeInTheDocument()
    expect(api.listItems).toHaveBeenLastCalledWith({ batch: 'b1', state: 'to_do', page_size: 1 })
    expect(screen.getByTestId('address')).toHaveTextContent('/dashboard/psa-review/v1?batch=b1&state=to_do')
  })

  it('filters are kept in the address and passed on to each question', async () => {
    open()
    for (const [label, value, query] of [
      ['Section', 'CAL', { section: 'CAL' }],
      ['Setting', 'elderly_care', { setting: 'elderly_care' }],
      ['High-risk group', 'opioids', { high_risk: 'opioids' }],
      ['My progress', 'to_do', { state: 'to_do' }],
    ]) {
      fireEvent.change(await screen.findByLabelText(label), { target: { value } })
      await waitFor(() => expect(api.listItems.mock.lastCall[0]).toMatchObject(query))
    }
    expect(screen.getByRole('link', { name: 'PSA-CAL-0001' })).toHaveAttribute(
      'href',
      '/dashboard/psa-review/v1?section=CAL&setting=elderly_care&high_risk=opioids&state=to_do'
    )
  })

  it('pages through long lists', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(api.listItems.mock.lastCall[0]).toMatchObject({ page: 2 }))
  })

  it('says when there is nothing to review', async () => {
    api.listBatches.mockResolvedValue({ batches: [] })
    open()
    expect(await screen.findByText('There are no PSA questions to review.')).toBeInTheDocument()
  })
})
