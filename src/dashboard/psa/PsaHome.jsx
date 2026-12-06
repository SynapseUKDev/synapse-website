import React from 'react'
import './psa.css'

/**
 * PSA landing page. Placeholder until the learner flow lands (tasks.md Phase 4, US1);
 * it exists now so the Staff only switch and test accounts can be tried end to end
 * (quickstart §4). Reachable only when GET /me → features.psa is true (FeatureRoute).
 */
export default function PsaHome() {
  return (
    <div className="qb psa-root">
      <h1 className="qb__title">PSA</h1>
      <p className="qb__subtitle">Prescribing Safety Assessment practice is coming soon.</p>
    </div>
  )
}
