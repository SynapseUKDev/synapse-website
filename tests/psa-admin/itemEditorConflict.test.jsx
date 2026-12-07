import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { conflictMessage } from '../../src/dashboard/admin/psa/editor/editorText'

const api = vi.hoisted(() => ({
  getItem: vi.fn(),
  getVersion: vi.fn(),
  saveVersion: vi.fn(),
  validateVersion: vi.fn(),
  scorePreview: vi.fn(),
  searchVocab: vi.fn(async () => ({ items: [] })),
  searchAnchors: vi.fn(async () => ({ items: [] })),
}))
vi.mock('../../src/dashboard/admin/psa/psaAdminApi', () => api)
vi.mock('../../src/components/loading/LoadingScreen', () => ({ default: () => <div>Loading…</div> }))

import PsaItemEditorPage from '../../src/dashboard/admin/psa/editor/PsaItemEditorPage.jsx'

const RECORD = {
  external_id: 'PSA-MAN-0001',
  version_number: 1,
  item_type: 'MAN',
  schema_version: 'psa-item-1.1',
  scorer_version: 'sba_v1',
  collection: 'practice',
  maximum_marks: 2,
  candidate_content: {
    case: { blocks: [{ kind: 'presenting_complaint', title: 'Presentation', text: 'A case.' }] },
    task: { lead_in: 'What next?' },
    options: ['a', 'b', 'c', 'd', 'e'].map((l) => ({ option_id: `opt_${l}`, text: `Option ${l}` })),
  },
  taxonomy: { primary_setting: 'medicine', conditions: [], presentations: [], drugs: [], therapeutic_groups: [], high_risk_groups: [], subtype: {} },
  references: [],
  textbook_links: [],
  assets: [],
  provenance: { original_content: true, author_id: 'a', source_note: 'b', reference_checked_at: '2026-12-01' },
  mark_scheme: { correct_option_id: 'opt_a' },
  feedback: { overall: 'x', views: { quick: 'q', detailed: 'd' }, prompts: { what_mattered: 'w', where_to_check: 'c' } },
  self_test: [],
}

function renderEditor() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/admin/psa/items/item-1?v=ver-1']}>
      <Routes>
        <Route path="/dashboard" element={<Outlet context={{ user: { capabilities: { can_manage_psa: true } } }} />}>
          <Route path="admin/psa/items/:itemId" element={<PsaItemEditorPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  api.getItem.mockResolvedValue({ item_id: 'item-1', status: 'draft', current_live_version_id: null, versions: [{ version_id: 'ver-1', version_number: 1, is_open_draft: true }], audit: [], holds: [] })
  api.getVersion.mockResolvedValue({
    version_id: 'ver-1',
    item_id: 'item-1',
    record: RECORD,
    edit_revision: 7,
    validation: { passed: false, issues: [{ code: 'REFERENCE', path: '$.references', message: 'references: at least one required' }, { code: 'TYPE_RULE', path: '$.candidate_content.options', message: 'options must be in alphabetical order' }] },
    published_at: null,
    asset_urls: {},
  })
})

describe('item editor', () => {
  it('a 409 conflict shows the message and keeps the form', async () => {
    api.saveVersion.mockRejectedValue(Object.assign(new Error('conflict'), { code: 'PSA_DRAFT_CONFLICT', details: { current_revision: 8, updated_by_name: 'Dr Admin' } }))
    renderEditor()
    const lead = await screen.findByLabelText('Lead-in')
    fireEvent.change(lead, { target: { value: 'Edited lead-in' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText(/Someone else saved this draft \(rev 8 by Dr Admin\)/)).toBeInTheDocument()
    expect(screen.getByLabelText('Lead-in')).toHaveValue('Edited lead-in')
    expect(api.saveVersion).toHaveBeenCalledWith('ver-1', 7, expect.objectContaining({ external_id: 'PSA-MAN-0001' }))
  })

  it('conflictMessage formats the revision and editor', () => {
    expect(conflictMessage({ current_revision: 3, updated_by: 'u1' })).toBe(
      'Someone else saved this draft (rev 3 by u1). Reload to see their changes, or copy your JSON first.'
    )
  })
})
