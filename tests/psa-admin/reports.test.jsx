import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { PWS, REV, SBA } from '../psa-review/fixtures'

const api = vi.hoisted(() => ({
  listReports: vi.fn(),
  getReport: vi.fn(),
  updateReport: vi.fn(),
  previewVersion: vi.fn(),
  listImports: vi.fn(),
  undoImport: vi.fn(),
  searchVocab: vi.fn(),
  quarantineVersion: vi.fn(),
}))
vi.mock('../../src/dashboard/admin/psa/psaAdminApi', () => api)

import PsaImport from '../../src/dashboard/admin/psa/PsaImport.jsx'
import PsaReports from '../../src/dashboard/admin/psa/PsaReports.jsx'

const REPORT = {
  id: 'r1',
  item_id: 'i1',
  item_version_id: 'v1',
  latest_version_id: 'v2',
  external_id: 'PSA-MAN-0001',
  item_type: 'MAN',
  reason: 'poor_feedback',
  details: 'Too short.',
  status: 'open',
  is_serious: false,
  serious_count: 0,
  held: false,
  live: false,
  reporter: { name: 'Sam', role: 'reviewer' },
  resolved_by: null,
  changed_since_reported: true,
  resolution_note: null,
  created_at: '2026-12-20T10:00:00Z',
}
const KEY = {
  mark_scheme: { secret_field: 'raw' },
  mark_scheme_summary: ['Correct answer: Bravo (2 marks).'],
  feedback: { overall: 'Overall reasoning.', per_option: { a: 'Alpha is wrong here.' }, worked_steps: ['Step one.'] },
  references: [{ reference_id: 'ref', title: 'Fixture reference', url: 'https://example.org/x', publisher: 'Fixture' }],
}
const report = (over = {}) => {
  const r = { ...REPORT, ...over }
  api.getReport.mockResolvedValue({ report: r, history: [], usage: { attempts: 0 } })
  api.listReports.mockResolvedValue({ reports: [r], total: 1 })
}

function Address() {
  const l = useLocation()
  return <output data-testid="address">{l.search}</output>
}
const open = (search = '?tab=psa&psa=reports&report=r1') =>
  render(
    <MemoryRouter initialEntries={[`/dashboard/admin${search}`]}>
      <Address />
      <PsaReports />
    </MemoryRouter>
  )

beforeEach(() => {
  vi.resetAllMocks()
  api.listImports.mockResolvedValue({ batches: [] })
  api.updateReport.mockResolvedValue({})
  api.searchVocab.mockResolvedValue({ items: [] })
  api.previewVersion.mockResolvedValue({ ...SBA, ...KEY })
  report()
})

describe('PSA reports', () => {
  it('starts with unresolved reports, and shows who reported and what changed', async () => {
    open('')
    expect(await screen.findByRole('cell', { name: 'Sam · Reviewer' })).toBeInTheDocument()
    expect(api.listReports.mock.lastCall[0]).toMatchObject({ status: 'unresolved', page: 1 })
    expect(screen.getByRole('cell', { name: 'Poor feedback' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Yes' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Not live' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open report on PSA-MAN-0001' }))
    expect(screen.getByTestId('address')).toHaveTextContent('?tab=psa&psa=reports&report=r1')
  })

  it('sends the filters', async () => {
    open('')
    fireEvent.change(await screen.findByLabelText('Reported by'), { target: { value: 'reviewer' } })
    fireEvent.change(screen.getByLabelText('Section'), { target: { value: 'CAL' } })
    fireEvent.change(screen.getByLabelText('Question number'), { target: { value: 'cal-0012%' } })
    await waitFor(() =>
      expect(api.listReports.mock.lastCall[0]).toMatchObject({ reporter_role: 'reviewer', section: 'CAL', q: 'cal-0012' })
    )
  })

  it('shows the whole question, key and feedback without raw JSON', async () => {
    const { container } = open()
    expect(await screen.findByText('Fixture case text.')).toBeInTheDocument()
    for (const text of [
      'Which fixture option is best?',
      'Alpha',
      'Correct answer: Bravo (2 marks).',
      'Overall reasoning.',
      'Alpha is wrong here.',
      'Step one.',
    ])
      expect(screen.getByText(text)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/secret_field|\{"/)
    expect(api.previewVersion).toHaveBeenCalledWith('v1', 'private')
  })

  it('shows the chart and both tasks of a Prescription Review', async () => {
    api.previewVersion.mockResolvedValue({ ...REV, ...KEY, feedback: { per_row: { r1: { A: 'Row feedback.' } } } })
    open()
    for (const text of ['Fixture chart case.', 'Fixture question A?', 'Fixture question B?', 'Row feedback.', 'Fixturol 1 unit, question A'])
      expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getAllByText(/Testamycin/).length).toBeGreaterThan(0)
  })

  it('shows the prescription form', async () => {
    api.previewVersion.mockResolvedValue({ ...PWS, ...KEY })
    open()
    expect(await screen.findByText('Write one fixture prescription.')).toBeInTheDocument()
    expect(screen.getByText('Regular medicines')).toBeInTheDocument()
  })

  it('links to the newest version in the editor, and back to this report', async () => {
    open()
    expect(await screen.findByRole('link', { name: 'Edit question' })).toHaveAttribute(
      'href',
      '/dashboard/admin/psa/items/i1?v=v2&report=r1'
    )
  })

  it.each([
    ['Resolve as valid', 'resolved_valid'],
    ['Dismiss: not valid', 'resolved_invalid'],
    ['Dismiss: duplicate', 'duplicate'],
  ])('%s saves the status with the note', async (name, status) => {
    open()
    fireEvent.change(await screen.findByLabelText('Note (optional)'), { target: { value: ' Fixed it. ' } })
    fireEvent.click(screen.getByRole('button', { name }))
    await waitFor(() => expect(api.updateReport).toHaveBeenCalledWith('r1', { status, resolution_note: 'Fixed it.' }))
  })

  it('a closed report can only be re-opened, and keeps its note', async () => {
    report({ status: 'resolved_invalid', resolution_note: 'Key is right.', resolved_by: 'Alex' })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Re-open' }))
    expect(screen.queryByRole('button', { name: 'Resolve as valid' })).toBeNull()
    await waitFor(() => expect(api.updateReport).toHaveBeenCalledWith('r1', { status: 'open', resolution_note: 'Key is right.' }))
  })

  it('offers Hide only for live questions', async () => {
    open()
    await screen.findByRole('button', { name: 'Resolve as valid' })
    expect(screen.queryByRole('button', { name: 'Hide from learners' })).toBeNull()
  })

  it('offers Hide for a live question', async () => {
    report({ live: true })
    open()
    expect(await screen.findByRole('button', { name: 'Hide from learners' })).toBeInTheDocument()
  })
})

describe('imports with reports', () => {
  const run = async (confirmed) => {
    api.listImports.mockResolvedValue({
      batches: [
        {
          id: 'b1',
          status: 'applied',
          created_at: '2026-12-20T10:00:00Z',
          review: { under_review: 5, checked: 3, unchecked: 2, reported: 1 },
        },
      ],
    })
    api.undoImport.mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'IMPORT_HAS_REPORTS', details: { reports: 7, questions: 4 } })
    )
    vi.spyOn(window, 'prompt').mockReturnValue('Bad run')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(confirmed)
    render(<PsaImport />, { wrapper: MemoryRouter })
    expect(await screen.findByText('3 checked · 2 unchecked · 1 reported')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/7 report\(s\) on 4 of these questions/)))
  }

  it('undo asks again with the number of reports, then goes ahead', async () => {
    await run(true)
    await waitFor(() => expect(api.undoImport).toHaveBeenLastCalledWith('b1', 'Bad run', { confirmReports: true }))
  })

  it('undo stops when the second question is refused', async () => {
    await run(false)
    expect(api.undoImport).toHaveBeenCalledTimes(1)
  })
})
