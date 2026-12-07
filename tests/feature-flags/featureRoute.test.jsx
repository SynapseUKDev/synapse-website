import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation, useOutletContext } from 'react-router-dom'
import FeatureRoute from '../../src/featureFlags/FeatureRoute.jsx'

vi.mock('../../src/components/loading/LoadingScreen.jsx', () => ({ default: () => <div>Loading…</div> }))

function Layout({ features }) {
  return <Outlet context={{ user: { id: 'u1' }, features }} />
}

function DashboardProbe() {
  const location = useLocation()
  return <div data-testid="dashboard">{`${location.pathname}${location.search}`}</div>
}

function PsaPage() {
  const ctx = useOutletContext()
  return <div>PSA page for {ctx.user.id}</div>
}

function renderAt(path, features) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<Layout features={features} />}>
          <Route index element={<DashboardProbe />} />
          <Route element={<FeatureRoute flag="psa" />}>
            <Route path="psa" element={<PsaPage />} />
          </Route>
          <Route path="mock" element={<FeatureRoute flag="mock_exams"><div>Mock page</div></FeatureRoute>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

describe('<FeatureRoute>', () => {
  it('redirects to /dashboard?unavailable=<flag> when the flag is disabled', () => {
    renderAt('/dashboard/psa', { psa: false })
    expect(screen.getByTestId('dashboard')).toHaveTextContent('/dashboard?unavailable=psa')
  })

  it('renders nested routes with the layout context passed through when enabled', () => {
    renderAt('/dashboard/psa', { psa: true })
    expect(screen.getByText('PSA page for u1')).toBeInTheDocument()
  })

  it('renders children when enabled', () => {
    renderAt('/dashboard/mock', { mock_exams: true })
    expect(screen.getByText('Mock page')).toBeInTheDocument()
  })

  it('treats a missing key as off for new features and on for established ones', () => {
    renderAt('/dashboard/psa', {})
    expect(screen.getByTestId('dashboard')).toHaveTextContent('unavailable=psa')
  })

  it('shows the loading screen while /me features are still loading', () => {
    renderAt('/dashboard/mock', null)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
  })

  it('established flag falls back to enabled when the key is missing', () => {
    renderAt('/dashboard/mock', {})
    expect(screen.getByText('Mock page')).toBeInTheDocument()
  })
})
