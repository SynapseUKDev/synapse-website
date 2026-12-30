import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminReviewComments from '../AdminReviewComments'
import PsaItems from './PsaItems'
import PsaImport from './PsaImport'
import PsaLaunch from './PsaLaunch'
import PsaReports from './PsaReports'
import PsaAdjudication from './PsaAdjudication'
import PsaVocabulary from './PsaVocabulary'

const SUBTABS = [
  ['items', 'Items'],
  ['import', 'Import'],
  ['launch', 'Launch'],
  ['reports', 'Reports'],
  ['comments', 'Review comments'],
  ['adjudication', 'Adjudication'],
  ['vocabulary', 'Vocabulary'],
]
const KEY = 'admin_psa_subtab'
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

function readSubtab() {
  try {
    // A link from an alert email, or from the editor back to a report: ?tab=psa&psa=reports&report=<id>
    const fromUrl = new URLSearchParams(window.location.search).get('psa')
    if (SUBTABS.some(([k]) => k === fromUrl)) return fromUrl
    const v = sessionStorage.getItem(KEY)
    return SUBTABS.some(([k]) => k === v) ? v : 'items'
  } catch {
    return 'items'
  }
}

/** Admin → PSA (T149, T173–T176). Sub-tab remembered in sessionStorage, like the question-bank admin. */
export default function AdminPsa() {
  const [sub, setSub] = useState(readSubtab)
  const [, setParams] = useSearchParams()
  const choose = (k) => {
    setSub(k)
    // Keep the address in step, or going back would open the section from an old link.
    setParams({ tab: 'psa', psa: k }, { replace: true })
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
      {sub === 'items' ? <PsaItems onImport={() => choose('import')} onLaunch={() => choose('launch')} /> : null}
      {sub === 'import' ? <PsaImport /> : null}
      {sub === 'launch' ? <PsaLaunch /> : null}
      {sub === 'reports' ? <PsaReports /> : null}
      {sub === 'comments' ? <AdminReviewComments API_BASE={API_BASE} defaultContentType="psa_question" /> : null}
      {sub === 'adjudication' ? <PsaAdjudication /> : null}
      {sub === 'vocabulary' ? <PsaVocabulary /> : null}
    </div>
  )
}
