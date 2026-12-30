import React from 'react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import PsaReviewRoute from '../../src/dashboard/psa-review/PsaReviewRoute.jsx'
import { getDashboardNavItems } from '../../src/dashboard/sidebar/dashboardNavConfig'

const open = (capabilities) =>
  render(
    <MemoryRouter initialEntries={['/dashboard/psa-review']}>
      <Routes>
        <Route path="/dashboard" element={<Outlet context={{ user: { capabilities }, features: { psa: false } }} />}>
          <Route index element={<p>Dashboard</p>} />
          <Route element={<PsaReviewRoute />}>
            <Route path="psa-review" element={<p>Review area</p>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>
  )

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]))

describe('the review area is for reviewers only', () => {
  it('opens for reviewers while PSA is off', () => {
    open({ can_review: true })
    expect(screen.getByText('Review area')).toBeInTheDocument()
  })

  it.each([[{}], [{ is_admin: true, can_manage_psa: true }]])('sends %j to the dashboard', (capabilities) => {
    open(capabilities)
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    expect(getDashboardNavItems({ capabilities }, { psa: true }).map((i) => i.id)).not.toContain('psa-review')
  })

  it('no learner PSA file uses the reviewer routes', () => {
    const learner = files('src/dashboard/psa').filter((f) => /\.jsx?$/.test(f))
    expect(learner.length).toBeGreaterThan(20)
    for (const f of learner) expect(readFileSync(f, 'utf8'), f).not.toMatch(/reviewer\/psa|psa-review/)
  })
})
