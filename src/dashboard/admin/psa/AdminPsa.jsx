import React, { useState } from 'react'
import PsaItems from './PsaItems'
import PsaImport from './PsaImport'

const SUBTABS = [
  ['items', 'Items'],
  ['import', 'Import'],
  ['launch', 'Launch'],
  ['reports', 'Reports'],
  ['adjudication', 'Adjudication'],
  ['vocabulary', 'Vocabulary'],
]
const KEY = 'admin_psa_subtab'

function readSubtab() {
  try {
    const v = sessionStorage.getItem(KEY)
    return SUBTABS.some(([k]) => k === v) ? v : 'items'
  } catch {
    return 'items'
  }
}

/** Admin → PSA (T149). Sub-tab remembered in sessionStorage, like the question-bank admin. */
export default function AdminPsa() {
  const [sub, setSub] = useState(readSubtab)
  const choose = (k) => {
    setSub(k)
    try {
      sessionStorage.setItem(KEY, k)
    } catch {
      // A preference only.
    }
  }
  return (
    <div className="psa-admin">
      <div className="admin-subtabs" role="tablist" aria-label="PSA admin sections">
        {SUBTABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={sub === k} className={sub === k ? 'is-active' : ''} onClick={() => choose(k)}>
            {label}
          </button>
        ))}
      </div>
      {sub === 'items' ? <PsaItems onImport={() => choose('import')} /> : null}
      {sub === 'import' ? <PsaImport /> : null}
      {['launch', 'reports', 'adjudication', 'vocabulary'].includes(sub) ? (
        <div className="admin-card">
          <p className="admin__muted">
            {sub === 'launch'
              ? 'Launch batches (validate coverage, activate, roll back) arrive with report handling in the next phase.'
              : sub === 'vocabulary'
                ? 'Vocabulary versions are managed by migration for now (starter-2026-11). Editing arrives with report handling.'
                : 'Report handling, withdrawals and adjudication arrive in the next phase (US10).'}
          </p>
        </div>
      ) : null}
    </div>
  )
}
