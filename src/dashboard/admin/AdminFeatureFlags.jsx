import React, { useCallback, useEffect, useState } from 'react'
import LoadingScreen from '../../components/loading/LoadingScreen'
import { listFeatureFlags, updateFeatureFlag } from './adminFeatureFlagsApi'

/**
 * Admin → Feature flags (specs/001 US11, contracts/feature-flags-api.md). Global admins only.
 * Off / Staff only / Everyone per feature, plus test accounts that can see a Staff only feature.
 * Every change asks for confirmation; turning an established feature Off or a new feature to
 * Everyone shows a stronger warning. Other servers pick changes up within 30 seconds.
 */

const STATES = [
  { value: 'off', label: 'Off' },
  { value: 'staff', label: 'Staff only' },
  { value: 'everyone', label: 'Everyone' },
]
const STATE_LABEL = Object.fromEntries(STATES.map((s) => [s.value, s.label]))
const MAX_ALLOWLIST = 200

function formatWhen(value) {
  if (!value) return ''
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  } catch {
    return String(value)
  }
}

function confirmMessage(flag, nextState) {
  const base = `Change "${flag.label}" from ${STATE_LABEL[flag.state]} to ${STATE_LABEL[nextState]}?`
  if (flag.lifecycle === 'established' && nextState === 'off') {
    return `${base}\n\nWarning: every learner will lose access to ${flag.label} straight away. Its pages and nav item disappear and its API returns 404.`
  }
  if (flag.lifecycle === 'new' && nextState === 'everyone') {
    return `${base}\n\nWarning: this releases ${flag.label} to every learner.`
  }
  return `${base}\n\nOther servers apply the change within 30 seconds.`
}

function AllowlistEditor({ flag, busy, onSave }) {
  const [emails, setEmails] = useState(() => flag.allowlist.map((a) => a.email).filter(Boolean))
  const [draft, setDraft] = useState('')
  const enabled = flag.state === 'staff'
  const stored = flag.allowlist.map((a) => a.email).filter(Boolean)
  const dirty = emails.join('\n') !== stored.join('\n')

  useEffect(() => {
    setEmails(flag.allowlist.map((a) => a.email).filter(Boolean))
  }, [flag.allowlist])

  const add = () => {
    const parts = draft
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
    if (parts.length === 0) return
    setEmails((prev) => [...new Set([...prev, ...parts])].slice(0, MAX_ALLOWLIST))
    setDraft('')
  }

  return (
    <div className="admin-flags__allowlist">
      <div className="admin-flags__chips">
        {emails.length === 0 && <span className="admin__muted">No test accounts</span>}
        {emails.map((email) => (
          <span key={email} className="admin-flags__chip">
            {email}
            {enabled && (
              <button
                type="button"
                aria-label={`Remove ${email}`}
                onClick={() => setEmails((prev) => prev.filter((e) => e !== email))}
                disabled={busy}
              >
                ×
              </button>
            )}
          </span>
        ))}
      </div>
      {enabled ? (
        <div className="admin-flags__allowlist-row">
          <input
            type="email"
            value={draft}
            placeholder="tester@example.ac.uk"
            aria-label={`Add a test account to ${flag.label}`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            disabled={busy || emails.length >= MAX_ALLOWLIST}
          />
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={add} disabled={busy || !draft.trim()}>
            Add
          </button>
          <button type="button" className="admin-btn-issue" onClick={() => onSave(emails)} disabled={busy || !dirty}>
            Save test accounts
          </button>
        </div>
      ) : (
        <p className="admin__muted admin-flags__hint">Test accounts only apply when the feature is set to Staff only.</p>
      )}
    </div>
  )
}

export default function AdminFeatureFlags() {
  const [flags, setFlags] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyKey, setBusyKey] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const body = await listFeatureFlags()
      setFlags(body.flags || [])
    } catch (e) {
      setError(e.message || 'Failed to load feature flags')
      setFlags((prev) => prev ?? [])
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const apply = async (flag, change, successText) => {
    setBusyKey(flag.key)
    setError('')
    setNotice('')
    try {
      const updated = await updateFeatureFlag(flag.key, change)
      setFlags((prev) => prev.map((f) => (f.key === flag.key ? updated : f)))
      setNotice(successText)
    } catch (e) {
      setError(e.message || 'Failed to update feature flag')
    } finally {
      setBusyKey(null)
    }
  }

  const changeState = (flag, nextState) => {
    if (nextState === flag.state) return
    if (!window.confirm(confirmMessage(flag, nextState))) return
    apply(flag, { state: nextState }, `${flag.label} is now ${STATE_LABEL[nextState]}.`)
  }

  const saveAllowlist = (flag, emails) => {
    const message = `Save ${emails.length} test account${emails.length === 1 ? '' : 's'} for "${flag.label}"? They will see it while it is Staff only.`
    if (!window.confirm(message)) return
    apply(flag, { state: flag.state, allowlistEmails: emails }, `Test accounts for ${flag.label} saved.`)
  }

  if (flags === null) return <LoadingScreen message="Loading feature flags..." inline />

  return (
    <div className="admin-flags">
      {error && <div className="admin-alert" role="alert">{error}</div>}
      {notice && <div className="admin-alert admin-alert--success" role="status">{notice}</div>}
      <p className="admin__muted">
        Off hides a feature from everyone. Staff only shows it to admins, content admins and the test accounts listed
        (reviewer accounts are not staff). Admin tools keep working whatever the setting.
      </p>
      <div className="admin-flags__list">
        {flags.map((flag) => {
          const busy = busyKey === flag.key
          return (
            <section key={flag.key} className="admin-card admin-flags__item" aria-label={flag.label}>
              <div className="admin-flags__head">
                <div>
                  <h3 className="admin-flags__name">
                    {flag.label}
                    <span className={`admin-flags__badge admin-flags__badge--${flag.lifecycle}`}>
                      {flag.lifecycle === 'new' ? 'New' : 'Established'}
                    </span>
                  </h3>
                  <p className="admin__muted admin-flags__desc">{flag.description}</p>
                </div>
                <div className="admin-flags__segmented" role="radiogroup" aria-label={`${flag.label} state`}>
                  {STATES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      role="radio"
                      aria-checked={flag.state === s.value}
                      className={flag.state === s.value ? `is-active is-${s.value}` : ''}
                      onClick={() => changeState(flag, s.value)}
                      disabled={busy}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <AllowlistEditor flag={flag} busy={busy} onSave={(emails) => saveAllowlist(flag, emails)} />
              <p className="admin__muted admin-flags__meta">
                {flag.updated_at
                  ? `Last changed ${formatWhen(flag.updated_at)}${flag.updated_by?.email ? ` by ${flag.updated_by.email}` : ''}`
                  : `Never changed (default: ${STATE_LABEL[flag.default_state]})`}
              </p>
            </section>
          )
        })}
      </div>
    </div>
  )
}
