import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

const psaApi = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  getCatalogFilters: vi.fn(),
  countAvailable: vi.fn(),
  createSession: vi.fn(),
  newIdempotencyKey: vi.fn(() => 'key-1'),
}))
vi.mock('../../src/dashboard/psa/psaApi', () => psaApi)
vi.mock('../../src/components/loading/LoadingScreen.jsx', () => ({ default: () => <div>Loading…</div> }))

import PsaDashboard from '../../src/dashboard/psa/PsaDashboard.jsx'
import PsaSetup from '../../src/dashboard/psa/PsaSetup.jsx'

const CODES = ['PWS', 'REV', 'MAN', 'COM', 'CAL', 'ADR', 'TDM', 'DAT']

function dashboard(extra = {}) {
  return {
    practice_mark: { awarded: 9, max: 12, percent: 75, basis: 'first_attempts' },
    coverage: { attempted: 2, total: 300 },
    review: { count: 1 },
    sections: CODES.map((code) => ({
      code,
      label: code,
      total: code === 'DAT' ? 0 : 30,
      attempted: code === 'PWS' || code === 'CAL' ? 1 : 0,
      awarded: 0,
      max: 0,
      percent: code === 'PWS' ? 70 : code === 'CAL' ? 100 : null,
      review: 0,
    })),
    resume: null,
    ...extra,
  }
}

function facets(total = 8) {
  return {
    total,
    item_types: CODES.map((code) => ({ code, label: code, count: code === 'CAL' ? 8 : 4 })),
    settings: [{ value: 'medicine', label: 'Medicine', count: total }],
    high_risk_groups: [{ value: 'opioids', label: 'Opioids', count: 2 }],
    length_presets: [5, 10, 20, 30, 60],
    length_cap: 60,
  }
}

function Where() {
  const l = useLocation()
  return <div data-testid="where">{l.pathname + l.search}</div>
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard/psa" element={<PsaDashboard />} />
        <Route path="/dashboard/psa/setup" element={<PsaSetup />} />
        <Route path="*" element={<Where />} />
      </Routes>
      <Where />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  window.scrollTo = vi.fn()
  psaApi.getDashboard.mockResolvedValue(dashboard())
  psaApi.getCatalogFilters.mockResolvedValue(facets())
  psaApi.countAvailable.mockResolvedValue({ available: 8, limiting_filter: null })
  psaApi.createSession.mockResolvedValue({ session_id: 's-new' })
})

describe('PSA Question Bank dashboard', () => {
  it('shows the worked-example figures and the eight sections in blueprint order', async () => {
    renderAt('/dashboard/psa')
    expect(await screen.findByText('75%')).toBeInTheDocument()
    expect(screen.getByText('9 of 12 marks earned')).toBeInTheDocument()
    expect(screen.getByText('2 / 300')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open review queue/ })).toBeInTheDocument()
    const cards = screen.getAllByRole('button', { name: /: practise this section/ }).map((b) => b.getAttribute('aria-label'))
    expect(cards.map((c) => c.split(':')[0])).toEqual([
      'Prescribing',
      'Prescription Review',
      'Planning Management',
      'Providing Information',
      'Calculation Skills',
      'Adverse Drug Reactions',
      'Drug Monitoring',
      'Data Interpretation',
    ])
    expect(screen.getByText('No questions available yet')).toBeInTheDocument()
    expect(screen.getAllByText('Not yet attempted').length).toBeGreaterThan(0)
    expect(screen.getByRole('progressbar', { name: 'Prescribing coverage' })).toHaveAttribute('aria-valuetext', '1 of 30 questions attempted')
  })

  it('first visit: a dash, zero attempted and "Start your first mixed set"', async () => {
    psaApi.getDashboard.mockResolvedValue(
      dashboard({ practice_mark: { awarded: 0, max: 0, percent: null }, coverage: { attempted: 0, total: 300 }, review: { count: 0 } })
    )
    renderAt('/dashboard/psa')
    expect(await screen.findByText('Start your first mixed set')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('0 / 300')).toBeInTheDocument()
  })

  it('shows the resume strip with mode and answered count', async () => {
    psaApi.getDashboard.mockResolvedValue(
      dashboard({ resume: { session_id: 's6', mode: 'tutor', strategy: 'mixed', summary: { answered: 6, total: 10 } } })
    )
    renderAt('/dashboard/psa')
    expect(await screen.findByText('Resume mixed practice')).toBeInTheDocument()
    expect(screen.getByText('Tutor mode · 6 of 10 answered')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Resume set' })).toHaveAttribute('href', '/dashboard/psa/session/s6')
  })

  it('Start mixed set starts one untimed Tutor set of up to 10, even on a double click', async () => {
    let resolve
    psaApi.createSession.mockReturnValue(new Promise((r) => (resolve = r)))
    renderAt('/dashboard/psa')
    const btn = await screen.findByRole('button', { name: 'Start mixed set' })
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(psaApi.createSession).toHaveBeenCalledTimes(1)
    expect(psaApi.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'tutor', strategy: 'mixed', length: 10, timer_seconds: null, idempotency_key: 'key-1' })
    )
    resolve({ session_id: 's-new' })
    await waitFor(() => expect(screen.getAllByTestId('where')[0]).toHaveTextContent('/dashboard/psa/session/s-new'))
  })

  it('a section card opens setup with that section selected', async () => {
    renderAt('/dashboard/psa')
    fireEvent.click(await screen.findByRole('button', { name: 'Calculation Skills: practise this section' }))
    expect(await screen.findByText('PSA Practice Setup')).toBeInTheDocument()
    await waitFor(() => expect(psaApi.countAvailable).toHaveBeenCalledWith(expect.objectContaining({ item_types: ['CAL'] }), expect.anything()))
    // Selection visible in the form and the summary.
    expect(screen.getAllByText('Calculation Skills').length).toBeGreaterThanOrEqual(2)
  })
})

describe('PSA Practice Setup', () => {
  it('Build a set opens Custom; with eight matching it selects 8 and enables Start', async () => {
    renderAt('/dashboard/psa/setup?type=custom')
    expect(await screen.findByRole('button', { name: /Custom/, pressed: true })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Number of questions')).toHaveValue('8'))
    expect(screen.getByText('8 questions available')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start set' })).toBeEnabled()
  })

  it('a zero-match filter disables Start and explains; a matching one re-enables it', async () => {
    renderAt('/dashboard/psa/setup?type=custom')
    await waitFor(() => expect(screen.getByLabelText('Number of questions')).toHaveValue('8'))
    psaApi.countAvailable.mockResolvedValue({ available: 0, limiting_filter: 'high_risk_groups' })
    fireEvent.click(screen.getByRole('checkbox', { name: /Opioids/ }))
    expect(await screen.findByText(/No questions match these filters/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start set' })).toBeDisabled()
    psaApi.countAvailable.mockResolvedValue({ available: 8, limiting_filter: null })
    fireEvent.click(screen.getByRole('checkbox', { name: /Opioids/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start set' })).toBeEnabled())
  })

  it('an oversized entry shows the maximum and a "Use 8" action', async () => {
    renderAt('/dashboard/psa/setup?type=custom')
    await waitFor(() => expect(screen.getByLabelText('Number of questions')).toHaveValue('8'))
    fireEvent.change(screen.getByLabelText('Number of questions'), { target: { value: '20' } })
    expect(screen.getByText(/Only 8 questions match/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start set' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Use 8' }))
    expect(screen.getByLabelText('Number of questions')).toHaveValue('8')
    expect(screen.getByRole('button', { name: 'Start set' })).toBeEnabled()
  })

  it('starts one session with the chosen mode and timer', async () => {
    renderAt('/dashboard/psa/setup?type=custom&section=CAL')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start set' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /^Exam/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Timed' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start set' }))
    await waitFor(() =>
      expect(psaApi.createSession).toHaveBeenCalledWith(
        expect.objectContaining({ mode: 'exam', strategy: 'custom', length: 8, timer_seconds: 960, filters: expect.objectContaining({ item_types: ['CAL'] }) })
      )
    )
  })
})
