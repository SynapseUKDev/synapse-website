import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const api = vi.hoisted(() => ({
  listLaunchBatches: vi.fn(),
  getLaunchBatch: vi.fn(),
  listImports: vi.fn(async () => ({ batches: [] })),
  createLaunchBatch: vi.fn(),
  validateLaunchBatch: vi.fn(),
  activateLaunchBatch: vi.fn(async () => ({ activated: 300 })),
  rollbackLaunchBatch: vi.fn(),
  getCoverage: vi.fn(),
}))
vi.mock('../../src/dashboard/admin/psa/psaAdminApi', () => api)

import PsaLaunch from '../../src/dashboard/admin/psa/PsaLaunch.jsx'

const REPORT = {
  passed: true,
  checked_at: '2026-12-07T09:00:00Z',
  totals: { items: 300, marks: 1000 },
  sections: [{ code: 'PWS', count: 40, target: 40, marks: 400, ok: true }],
  settings: [{ setting: 'medicine', count: 60, floor: 40, ok: true }],
  high_risk: [{ group: 'opioids', count: 20, min: 20, ok: true }],
  adr_subtypes: [{ subtype: 'A', count: 10, target: 10, ok: true }],
  pws_forms: [{ form: 'general_practice', count: 10, ok: true }],
  cal_families: [{ family: 'bsa', count: 6, ok: true }],
  rev_rows: { total: 320, min: 300, ok: true },
  completeness: { ok: true },
  original_content: { ok: true },
  gaps: [],
}

function batch(overrides = {}) {
  return {
    id: 'b1',
    name: 'Launch 1',
    status: 'validated',
    item_version_ids: Array(300).fill('v'),
    coverage_passed: true,
    coverage_report: REPORT,
    allow_partial: false,
    clinical_release_note: null,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listLaunchBatches.mockResolvedValue({
    allow_partial_available: false,
    batches: [
      {
        id: 'b1',
        name: 'Launch 1',
        status: 'validated',
        item_count: 300,
        coverage_passed: true,
        gap_count: 0,
      },
    ],
  })
  api.getLaunchBatch.mockResolvedValue(batch())
})

describe('launch screen', () => {
  it('activates with one confirm and no typing', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<PsaLaunch />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
    expect(await screen.findByText(/Every Appendix D rule is met/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(confirm).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(api.activateLaunchBatch).toHaveBeenCalledWith('b1', { unchecked: [], reported: [] }))
    confirm.mockRestore()
  })

  it('does nothing when the confirm is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<PsaLaunch />, { wrapper: MemoryRouter })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Activate' }))
    expect(api.activateLaunchBatch).not.toHaveBeenCalled()
    confirm.mockRestore()
  })

  it('shows coverage gaps as a warning but still lets you activate', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.listLaunchBatches.mockResolvedValue({
      batches: [
        {
          id: 'b1',
          name: 'Fixtures',
          status: 'draft',
          item_count: 8,
          coverage_passed: false,
          gap_count: 2,
        },
      ],
    })
    api.getLaunchBatch.mockResolvedValue(
      batch({
        status: 'draft',
        coverage_passed: false,
        coverage_report: {
          ...REPORT,
          passed: false,
          totals: { items: 8, marks: 30 },
          rev_rows: { total: 16, min: 300, ok: false },
          gaps: [
            {
              rule: 'rev_rows',
              key: 'REV',
              have: 16,
              need: '≥ 300',
              message: '',
            },
          ],
        },
      })
    )
    render(<PsaLaunch />, { wrapper: MemoryRouter })
    expect(await screen.findByText('✗ 2 gap(s)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(await screen.findByText(/1 gap\(s\) to fix/)).toBeInTheDocument()
    expect(screen.getAllByText('✗ Short').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(confirm.mock.calls[0][0]).toMatch(/Coverage has not passed/)
    await waitFor(() => expect(api.activateLaunchBatch).toHaveBeenCalledWith('b1', { unchecked: [], reported: [] }))
    confirm.mockRestore()
  })

  describe('questions reviewers have not checked, or have reported', () => {
    const LISTS = {
      unchecked: [{ item_version_id: 'v3', item_id: 'i3', external_id: 'PSA-MAN-0003' }],
      reported: [{ item_version_id: 'v2', item_id: 'i2', external_id: 'PSA-MAN-0002', open_reports: 1 }],
    }
    const openBatch = async () => {
      api.getLaunchBatch.mockResolvedValue(batch({ review_summary: LISTS }))
      render(<PsaLaunch />, { wrapper: MemoryRouter })
      fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
      expect(await screen.findByRole('link', { name: 'PSA-MAN-0003' })).toHaveAttribute('href', '/dashboard/admin/psa/items/i3?v=v3')
      expect(screen.getByRole('link', { name: 'PSA-MAN-0002' })).toBeInTheDocument()
    }

    it('are listed with links, and Cancel activates nothing', async () => {
      await openBatch()
      fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
      expect(screen.getByRole('alertdialog')).toHaveTextContent('1 question(s) have not been checked and 1 have open reports')
      expect(screen.getByRole('alertdialog')).toHaveFocus()
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(api.activateLaunchBatch).not.toHaveBeenCalled()
    })

    it('Activate anyway sends exactly the questions that were shown', async () => {
      await openBatch()
      fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
      fireEvent.click(screen.getByRole('button', { name: 'Activate anyway' }))
      await waitFor(() => expect(api.activateLaunchBatch).toHaveBeenCalledWith('b1', { unchecked: ['v3'], reported: ['v2'] }))
    })

    it('warns again when something new was reported in the meantime', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      api.activateLaunchBatch.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'REVIEW_WARNING', details: LISTS }))
      render(<PsaLaunch />, { wrapper: MemoryRouter })
      fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Activate' }))
      expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'PSA-MAN-0002' })).toBeInTheDocument()
      window.confirm.mockRestore()
    })

    it('an active batch shows the saved counts', async () => {
      api.getLaunchBatch.mockResolvedValue(batch({ status: 'active', review_summary: { unchecked_count: 4, reported_count: 2 } }))
      render(<PsaLaunch />, { wrapper: MemoryRouter })
      fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
      expect(await screen.findByText(/When this went live: 4 unchecked, 2 with open/)).toBeInTheDocument()
    })
  })
})
