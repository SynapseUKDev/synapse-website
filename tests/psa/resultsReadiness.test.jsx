import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const psaApi = vi.hoisted(() => ({ getResults: vi.fn() }))
vi.mock('../../src/dashboard/psa/psaApi', () => psaApi)
vi.mock('../../src/components/loading/LoadingScreen.jsx', () => ({ default: () => <div>Loading…</div> }))

import PsaResults from '../../src/dashboard/psa/PsaResults.jsx'

function results(extra = {}) {
  return {
    session_id: 's1',
    status: 'submitted',
    mode: 'exam',
    totals: { awarded: 129, resolved_max: 200, pending_max: 0, excluded_max: 0, provisional: false, percent_resolved: 64.5 },
    by_section: [],
    positions: [{ position: 1, section_label: 'Prescribing', state: 'correct', awarded: 10, max: 10, released: true, adjusted: true }],
    readiness: null,
    adjustment_notice: null,
    ...extra,
  }
}

function renderAt() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/psa/results/s1']}>
      <Routes>
        <Route path="/dashboard/psa/results/:sessionId" element={<PsaResults />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('results: readiness, adjustments and disclaimer', () => {
  it('shows the band in words, the percent and the disclaimer when the server sends readiness', async () => {
    psaApi.getResults.mockResolvedValue(
      results({
        readiness: { band: 'borderline', percent: 64.5, config_version: '2026-11-v1', disclaimer: 'Indicative revision readiness only. Not a prediction.' },
      })
    )
    renderAt()
    expect(await screen.findByText('Indicative readiness')).toBeInTheDocument()
    expect(screen.getByText('Borderline')).toBeInTheDocument()
    expect(screen.getByText(/64.5% of 200 marks/)).toBeInTheDocument()
    expect(screen.getByText(/Indicative revision readiness only/)).toBeInTheDocument()
  })

  it('shows no readiness card when readiness is null, plus the product disclaimer and adjustment notice', async () => {
    psaApi.getResults.mockResolvedValue(results({ adjustment_notice: 'One or more questions in this set were corrected.' }))
    renderAt()
    expect(await screen.findByText('Set summary')).toBeInTheDocument()
    expect(screen.queryByText('Indicative readiness')).not.toBeInTheDocument()
    expect(screen.getByText(/not an official or endorsed Prescribing Safety Assessment/)).toBeInTheDocument()
    expect(screen.getByText('Marks updated after review')).toBeInTheDocument()
    expect(screen.getByText(/updated after review/, { selector: 'span' })).toBeInTheDocument()
  })
})
