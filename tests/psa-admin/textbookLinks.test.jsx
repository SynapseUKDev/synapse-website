import React from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const api = vi.hoisted(() => ({ listImports: vi.fn(), exportTextbookAnchors: vi.fn() }))
vi.mock('../../src/dashboard/admin/psa/psaAdminApi', () => api)

import PsaImport from '../../src/dashboard/admin/psa/PsaImport.jsx'

const FILE = { format: 'psa-anchors-export-1', skipped: 2, anchors: [{ anchor: 'asthma', label: 'Asthma' }] }
let saved

beforeEach(() => {
  saved = []
  api.listImports.mockResolvedValue({ batches: [] })
  URL.createObjectURL = vi.fn((blob) => {
    saved.push(blob)
    return 'blob:x'
  })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    saved.push(this.download)
  })
})
afterEach(() => vi.restoreAllMocks())

const open = () =>
  render(
    <MemoryRouter>
      <PsaImport />
    </MemoryRouter>
  )

it('downloads the textbook links file and says how many were left out', async () => {
  api.exportTextbookAnchors.mockResolvedValue(FILE)
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Download textbook links' }))
  expect(await screen.findByText(/Downloaded 1 links\. 2 left out/)).toBeTruthy()
  expect(saved[1]).toBe('psa_textbook_anchors.json')
  expect(saved[0].size).toBe(JSON.stringify(FILE, null, 2).length)
})

it('shows the problem when the download fails', async () => {
  api.exportTextbookAnchors.mockRejectedValue(new Error('You need PSA admin access.'))
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Download textbook links' }))
  expect((await screen.findByRole('alert')).textContent).toBe('You need PSA admin access.')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download textbook links' }).disabled).toBe(false))
})
