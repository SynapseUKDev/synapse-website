import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PsaValidationList from '../../src/dashboard/admin/psa/editor/PsaValidationList.jsx'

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

describe('validation list', () => {
  it('groups issues by tab and reports the target field on click', () => {
    const onGo = vi.fn()
    render(
      <PsaValidationList
        issues={[
          { code: 'TYPE_RULE', path: '$.candidate_content.options', message: 'options out of order' },
          { code: 'REFERENCE', path: '$.references', message: 'references: at least one required' },
        ]}
        onGo={onGo}
      />
    )
    expect(screen.getByRole('heading', { name: 'Answer' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tags & refs' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /references: at least one required/ }))
    expect(onGo).toHaveBeenCalledWith({ tab: 'tags', fieldId: 'psa-f-references' })
  })
})

describe('editor tabs', () => {
  it('show issue counts and an issue click switches tab and focuses the field', async () => {
    const { MemoryRouter, Outlet, Route, Routes } = await import('react-router-dom')
    api.getItem.mockResolvedValue({ item_id: 'i', status: 'draft', current_live_version_id: null, versions: [{ version_id: 'v', version_number: 1, is_open_draft: true }], audit: [], holds: [] })
    api.getVersion.mockResolvedValue({
      version_id: 'v',
      item_id: 'i',
      edit_revision: 0,
      published_at: null,
      asset_urls: {},
      validation: { passed: false, issues: [{ code: 'TYPE_RULE', path: '$.candidate_content.options[1].text', message: 'fix option B' }] },
      record: {
        external_id: 'PSA-COM-0001',
        version_number: 1,
        item_type: 'COM',
        schema_version: 'psa-item-1.1',
        scorer_version: 'sba_v1',
        collection: 'practice',
        maximum_marks: 2,
        candidate_content: { case: { blocks: [{ kind: 'history', title: 'T', text: 'x' }] }, task: { lead_in: 'Q' }, options: ['a', 'b', 'c', 'd', 'e'].map((l) => ({ option_id: `opt_${l}`, text: l })) },
        taxonomy: { primary_setting: 'medicine', subtype: {} },
        mark_scheme: { correct_option_id: 'opt_a' },
        feedback: { overall: 'o', views: { quick: 'q', detailed: 'd' }, prompts: { what_mattered: 'w', where_to_check: 'c' } },
        provenance: {},
        self_test: [],
      },
    })
    const { default: PsaItemEditorPage } = await import('../../src/dashboard/admin/psa/editor/PsaItemEditorPage.jsx')
    render(
      <MemoryRouter initialEntries={['/dashboard/admin/psa/items/i']}>
        <Routes>
          <Route path="/dashboard" element={<Outlet context={{ user: { capabilities: { can_manage_psa: true } } }} />}>
            <Route path="admin/psa/items/:itemId" element={<PsaItemEditorPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
    const answerTab = await screen.findByRole('tab', { name: /Answer/ })
    expect(answerTab).toHaveTextContent('1')
    fireEvent.click(screen.getByRole('button', { name: /fix option B/ }))
    await new Promise((r) => setTimeout(r, 10))
    expect(screen.getByRole('tab', { name: /Answer/ })).toHaveAttribute('aria-selected', 'true')
    expect(document.activeElement?.id).toBe('psa-f-candidate_content-options-1-text')
  })
})
