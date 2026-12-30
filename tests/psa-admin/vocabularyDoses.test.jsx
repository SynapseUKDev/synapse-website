import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const api = vi.hoisted(() => ({
  listVocabVersions: vi.fn(),
  vocabEntries: vi.fn(),
  importVocabulary: vi.fn(),
  exportVocabulary: vi.fn(),
  importPrescribing: vi.fn(),
}))
vi.mock('../../src/dashboard/admin/psa/psaAdminApi', () => api)

import PsaVocabulary from '../../src/dashboard/admin/psa/PsaVocabulary.jsx'

const BASE = {
  version: 'drugs-2026-12',
  status: 'active',
  products: 420,
  route: 9,
  frequency: 12,
  duration: 0,
}
const COUNTS = {
  products: 420,
  products_with_doses: 420,
  doses_added: 1700,
  durations_added: 14,
  warnings: [],
}
const csv = (text, name) => {
  const f = new File([text], name, { type: 'text/csv' })
  f.text = async () => text
  return f
}

let panel
beforeEach(async () => {
  vi.clearAllMocks()
  api.listVocabVersions.mockResolvedValue({ versions: [BASE] })
  api.vocabEntries.mockResolvedValue({
    items: [
      {
        id: 'amlodipine',
        name: 'Amlodipine',
        aliases: [],
        active: true,
        dose_choices: [
          { id: 'amlodipine_5_mg', label: '5 mg' },
          { id: 'amlodipine_10_mg', label: '10 mg' },
        ],
      },
      {
        id: 'warfarin',
        name: 'Warfarin',
        aliases: [],
        active: true,
        dose_choices: [],
      },
    ],
  })
  render(<PsaVocabulary />)
  panel = within(await screen.findByRole('region', { name: 'Upload doses and durations' }))
  await panel.findByRole('option', { name: 'drugs-2026-12' })
})
afterEach(() => vi.restoreAllMocks())

const create = () => panel.getByRole('button', { name: 'Create version' })
const check = () => panel.getByRole('button', { name: 'Check files' })
const fill = (doses = 'product_id,dose_id,dose_label\namlodipine,amlodipine_5_mg,5 mg') => {
  fireEvent.change(panel.getByLabelText('Build on version'), {
    target: { value: 'drugs-2026-12' },
  })
  fireEvent.change(panel.getByLabelText('Name for the new version'), {
    target: { value: 'drugs-2027-01' },
  })
  fireEvent.change(panel.getByLabelText('Dose file'), {
    target: { files: [csv(doses, 'doses.csv')] },
  })
}

describe('doses in the vocabulary page', () => {
  it('shows the doses of each medicine', async () => {
    const row = (await screen.findByText('Amlodipine')).closest('tr')
    expect(within(row).getByText('5 mg, 10 mg')).toBeInTheDocument()
  })

  it('downloads one version for the question generator', async () => {
    const names = []
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      names.push(this.download)
    })
    api.exportVocabulary.mockResolvedValue({ format: 'psa-vocab-export-1' })
    fireEvent.click(screen.getByRole('button', { name: 'Download export of drugs-2026-12' }))
    await waitFor(() => expect(names).toEqual(['psa_vocabulary_drugs-2026-12.json']))
  })

  it('warns that the new version is the one learners search', () => {
    expect(panel.getByText(/becomes the one learners search/)).toBeInTheDocument()
  })

  it('keeps Create off until the files pass, then sends exactly what was checked', async () => {
    api.importPrescribing.mockResolvedValue({
      ...COUNTS,
      version: 'drugs-2027-01',
    })
    expect(check()).toBeDisabled()
    fill()
    expect(create()).toBeDisabled()
    fireEvent.click(check())
    expect(await panel.findByText('Files passed.')).toBeInTheDocument()
    fireEvent.click(create())
    expect(await panel.findByText(/Created drugs-2027-01: 1700 doses and 14 durations/)).toBeInTheDocument()
    const [first, second] = api.importPrescribing.mock.calls.map(([b]) => b)
    expect(first.dry_run).toBe(true)
    expect(second).toEqual({ ...first, dry_run: false })
    expect(create()).toBeDisabled()
  })

  it.each([
    [
      'a file',
      () =>
        fireEvent.change(panel.getByLabelText('Duration file'), {
          target: { files: [csv('x', 'd.csv')] },
        }),
    ],
    [
      'the name',
      () =>
        fireEvent.change(panel.getByLabelText('Name for the new version'), {
          target: { value: 'other' },
        }),
    ],
  ])('turns Create off again when %s changes after the check', async (_what, change) => {
    api.importPrescribing.mockResolvedValue({
      ...COUNTS,
      version: 'drugs-2027-01',
    })
    fill()
    fireEvent.click(check())
    await waitFor(() => expect(create()).toBeEnabled())
    change()
    expect(create()).toBeDisabled()
  })

  it('lists each problem with its file and line', async () => {
    api.importPrescribing.mockRejectedValue(
      Object.assign(new Error('The files have 1 problem.'), {
        details: {
          problems: [{ file: 'doses', line: 7, message: 'Unknown medicine "foo".' }],
        },
      })
    )
    fill()
    fireEvent.click(check())
    const row = (await panel.findByText('Unknown medicine "foo".')).closest('tr')
    expect(row.textContent).toBe('Dose file7Unknown medicine "foo".')
    expect(create()).toBeDisabled()
  })

  it('refuses files over the size limit without sending them', async () => {
    fill('x'.repeat(1_000_001))
    fireEvent.click(check())
    expect((await panel.findByRole('alert')).textContent).toMatch(/Split the dose file/)
    expect(api.importPrescribing).not.toHaveBeenCalled()
  })
})
