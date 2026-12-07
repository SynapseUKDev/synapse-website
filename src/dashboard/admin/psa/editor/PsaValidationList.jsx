import React from 'react'
import { TABS, issuePathToField } from './psaItemFormModel'

/** Issues grouped by tab (T157). Clicking an issue switches tab and focuses its field. */
export default function PsaValidationList({ issues = [], onGo }) {
  if (!issues.length) return <p className="admin__muted psa-ed-ok">No validation issues.</p>
  const groups = TABS.map(([tab, label]) => ({
    tab,
    label,
    items: issues.filter((i) => issuePathToField(i.path).tab === tab),
  })).filter((g) => g.items.length)
  return (
    <div className="psa-ed-issues">
      <h3>
        Issues ({issues.length})
      </h3>
      {groups.map((g) => (
        <div key={g.tab}>
          <h4>{g.label}</h4>
          <ul>
            {g.items.map((issue, i) => (
              <li key={`${issue.path}-${i}`}>
                <button type="button" className="psa-ed-issue" onClick={() => onGo(issuePathToField(issue.path))}>
                  <span className="psa-ed-issuecode">{issue.code}</span> {issue.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
