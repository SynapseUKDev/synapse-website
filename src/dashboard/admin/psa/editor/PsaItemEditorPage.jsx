import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import LoadingScreen from '../../../../components/loading/LoadingScreen'
import '../../Admin.css'
import * as api from '../psaAdminApi'
import { TABS, TYPE_LABELS, createEmptyRecord, formToRecord, issueCountsByTab, recordToForm, setIn } from './psaItemFormModel'
import CaseTaskSection from './sections/CaseTaskSection'
import { CalAnswerSection, PwsAnswerSection, RevAnswerSection, SbaAnswerSection } from './sections/AnswerSections'
import { CalMarkingSection, PwsMarkingSection, RevMarkingSection, SbaMarkingSection } from './sections/MarkingSections'
import FeedbackSection from './sections/FeedbackSection'
import TagsRefsSection from './sections/TagsRefsSection'
import ImagesSection from './sections/ImagesSection'
import SelfTestsSection from './sections/SelfTestsSection'
import HistorySection from './sections/HistorySection'
import JsonSection from './sections/JsonSection'
import PsaEditorPreview from './PsaEditorPreview'
import PsaValidationList from './PsaValidationList'
import { conflictMessage } from './editorText'

/**
 * PSA item editor (T151; ui-contract "Item editor page"). Tabs on the left, sticky preview /
 * Try marking / issues on the right. Saves send expected_revision; a conflict never discards the
 * form. Live versions open read-only; Edit creates the next draft version.
 */
export default function PsaItemEditorPage() {
  const { itemId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const ctx = useOutletContext() || {}
  const caps = ctx.user?.capabilities || {}
  const allowed = !!(caps.can_manage_psa || caps.is_admin || ctx.user?.is_admin)
  const isNew = !itemId
  const newType = searchParams.get('type')
  // Set when the editor was opened from a report, and kept while moving between versions.
  const reportId = searchParams.get('report')
  const reportQuery = reportId ? `&report=${encodeURIComponent(reportId)}` : ''

  const [item, setItem] = useState(null)
  const [version, setVersion] = useState(null)
  const [form, setForm] = useState(null)
  const [issues, setIssues] = useState([])
  const [tab, setTab] = useState('case')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState('')
  const [previewResponse, setPreviewResponse] = useState({})

  const load = useCallback(async () => {
    setError('')
    setConflict('')
    try {
      if (isNew) {
        if (!TYPE_LABELS[newType]) throw new Error('Choose an item type.')
        const { external_id } = await api.nextExternalId(newType)
        setForm(recordToForm(createEmptyRecord(newType, external_id)))
        setVersion(null)
        setItem(null)
        setIssues([])
        return
      }
      const detail = await api.getItem(itemId)
      setItem(detail)
      const chosen =
        searchParams.get('v') ||
        detail.versions.find((v) => v.is_open_draft)?.version_id ||
        detail.current_live_version_id ||
        detail.versions[0]?.version_id
      const v = await api.getVersion(chosen)
      setVersion(v)
      setForm(recordToForm(v.record))
      setIssues(v.validation?.issues || [])
      setDirty(false)
    } catch (e) {
      setError(e.message)
    }
  }, [isNew, newType, itemId, searchParams])

  useEffect(() => {
    if (allowed) load()
  }, [load, allowed])

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const readOnly = !!version?.published_at
  const onSet = useCallback(
    (path, value) => {
      if (readOnly) return
      setForm((f) => setIn(f, path, value))
      setDirty(true)
      setMessage('')
    },
    [readOnly]
  )

  const counts = useMemo(() => issueCountsByTab(issues), [issues])

  const save = async () => {
    setBusy(true)
    setError('')
    setConflict('')
    setMessage('')
    const record = formToRecord(form)
    try {
      if (!version) {
        const out = await api.createItem(record)
        setIssues(out.validation?.issues || [])
        setDirty(false)
        navigate(`/dashboard/admin/psa/items/${out.item_id}?v=${out.version_id}`, { replace: true })
        return
      }
      const out = await api.saveVersion(version.version_id, version.edit_revision, record)
      setVersion((v) => ({ ...v, edit_revision: out.edit_revision }))
      setIssues(out.validation?.issues || [])
      setDirty(false)
      setMessage(out.validation?.passed ? 'Draft saved. Validation passes.' : `Draft saved with ${out.validation?.issues?.length || 0} issue(s).`)
    } catch (e) {
      if (e.code === 'PSA_DRAFT_CONFLICT') setConflict(conflictMessage(e.details))
      else if (e.code === 'VALIDATION_FAILED' && e.details?.issues) {
        setIssues(e.details.issues.map((i) => ({ code: 'SCHEMA', ...i })))
        setError(e.message)
      } else setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const check = async () => {
    setBusy(true)
    try {
      const out = await api.validateVersion(version?.version_id, formToRecord(form))
      setIssues(out.validation.issues)
      setMessage(out.validation.passed ? 'Validation passes.' : `${out.validation.issues.length} issue(s).`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const applyJson = async (record) => {
    const out = await api.validateVersion(version?.version_id, record)
    setForm(recordToForm(record))
    setIssues(out.validation.issues)
    setDirty(true)
    setMessage(out.validation.passed ? 'JSON applied. Validation passes. Save to keep it.' : `JSON applied with ${out.validation.issues.length} issue(s). Save to keep it.`)
  }

  const removeDraft = async () => {
    if (!window.confirm('Delete this draft? This cannot be undone.')) return
    setBusy(true)
    try {
      let out
      try {
        out = await api.deleteVersion(version.version_id)
      } catch (e) {
        if (e.code !== 'DRAFT_HAS_REPORTS') throw e
        const text = `This draft has ${e.details?.reports ?? 'some'} report(s). Delete it and move the reports to the audit log?`
        if (!window.confirm(text)) return
        out = await api.deleteVersion(version.version_id, { confirmReports: true })
      }
      if (out.item_deleted) navigate('/dashboard/admin', { replace: true })
      else navigate(`/dashboard/admin/psa/items/${itemId}`, { replace: true })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const startEdit = async () => {
    setBusy(true)
    try {
      const out = await api.openDraft(itemId)
      navigate(`/dashboard/admin/psa/items/${itemId}?v=${out.version_id}${reportQuery}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // Publish like the question bank: one confirm. Unsaved changes are saved first. If earlier
  // attempts used the old version, a second confirm offers to re-mark them (Cancel keeps scores).
  const publish = async () => {
    if (!window.confirm(`Publish v${form.version_number}? Learners will see it straight away.`)) return
    const affected = version?.affected_attempts || 0
    const regrade =
      affected > 0 &&
      window.confirm(`${affected} earlier attempt(s) used the old version. Re-mark them against this one? Cancel keeps their scores as they are.`)
        ? 'rescore'
        : 'none'
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (dirty) {
        const out = await api.saveVersion(version.version_id, version.edit_revision, formToRecord(form))
        setVersion((v) => ({ ...v, edit_revision: out.edit_revision }))
        setIssues(out.validation?.issues || [])
        setDirty(false)
        if (!out.validation?.passed) {
          setError('Saved, but fix the issues listed before publishing.')
          return
        }
      }
      await api.publishVersion(version.version_id, { regrade })
      await load()
      setMessage(regrade === 'rescore' ? `Published and re-marked ${affected} earlier attempt(s).` : 'Published. Learners now see this version.')
    } catch (e) {
      if (e.code === 'PSA_DRAFT_CONFLICT') setConflict(conflictMessage(e.details))
      else setError(e.message)
      if (e.details?.issues) setIssues(e.details.issues)
    } finally {
      setBusy(false)
    }
  }

  const goToIssue = ({ tab: nextTab, fieldId }) => {
    setTab(nextTab)
    setTimeout(() => {
      const el = fieldId ? document.getElementById(fieldId) || document.querySelector(`[id^="${fieldId}"]`) : null
      if (el && typeof el.focus === 'function') el.focus()
    }, 0)
  }

  if (!allowed) {
    return (
      <div className="admin">
        <div className="admin-alert">You need PSA admin access to edit PSA items.</div>
      </div>
    )
  }
  if (error && !form) {
    return (
      <div className="admin">
        <div className="admin-alert">{error}</div>
        <Link to="/dashboard/admin">Back to admin</Link>
      </div>
    )
  }
  if (!form) return <LoadingScreen message="Loading item..." inline />

  const type = form.item_type
  const itemLive = item && ['live', 'hidden_reported'].includes(item.status)
  const canPublish = version && !version.published_at && itemLive
  const versionNumber = form.version_number

  const sectionFor = () => {
    const p = { form, onSet, readOnly }
    if (tab === 'case') return <CaseTaskSection {...p} />
    if (tab === 'answer') {
      if (type === 'PWS') return <PwsAnswerSection {...p} />
      if (type === 'REV') return <RevAnswerSection {...p} />
      if (type === 'CAL') return <CalAnswerSection {...p} />
      return <SbaAnswerSection {...p} />
    }
    if (tab === 'marking') {
      if (type === 'PWS') return <PwsMarkingSection {...p} />
      if (type === 'REV') return <RevMarkingSection {...p} />
      if (type === 'CAL') return <CalMarkingSection {...p} />
      return <SbaMarkingSection {...p} />
    }
    if (tab === 'feedback') return <FeedbackSection {...p} />
    if (tab === 'tags') return <TagsRefsSection {...p} />
    if (tab === 'images')
      return (
        <ImagesSection
          key={version?.edit_revision}
          versionId={version?.version_id}
          assets={form.assets || []}
          urls={version?.asset_urls || {}}
          revision={version?.edit_revision}
          readOnly={readOnly}
          onSaved={load}
        />
      )
    if (tab === 'selftests') return <SelfTestsSection {...p} versionId={version?.version_id} previewResponse={previewResponse} />
    if (tab === 'history') return <HistorySection item={item} currentVersionId={version?.version_id} />
    return <JsonSection key={`${version?.version_id}-${version?.edit_revision}`} form={form} readOnly={readOnly} onApply={applyJson} />
  }

  return (
    <div className="admin psa-ed">
      <div className="psa-ed-header">
        <div>
          <div className="admin__muted">
            <Link to="/dashboard/admin">Admin</Link> › PSA › {form.external_id}
            {reportId ? (
              <>
                {' · '}
                <Link
                  to={`/dashboard/admin?tab=psa&psa=reports${reportQuery}`}
                  onClick={(e) => {
                    if (dirty && !window.confirm('Leave without saving your changes?')) e.preventDefault()
                  }}
                >
                  Back to report
                </Link>
              </>
            ) : null}
          </div>
          <h1 className="admin__title">
            {form.external_id} <span className="psa-ed-type">{TYPE_LABELS[type]}</span>
          </h1>
          <p className="admin__muted">
            {version ? (version.published_at ? `Published v${versionNumber}` : `Draft v${versionNumber} · rev ${version.edit_revision}`) : 'New draft (not saved)'}
            {' · '}
            <span className={issues.length ? 'psa-ed-fail' : 'psa-ed-pass'}>
              Validation: {issues.length ? `${issues.length} issue${issues.length === 1 ? '' : 's'}` : 'passing'}
            </span>
            {dirty ? ' · Unsaved changes' : ''}
          </p>
        </div>
        <div className="psa-ed-rowactions">
          {readOnly ? (
            <button type="button" className="admin-btn-issue" onClick={startEdit} disabled={busy || item?.status === 'retired'}>
              Edit
            </button>
          ) : (
            <>
              {version ? (
                <button type="button" className="admin-btn-issue admin-btn-issue--danger" onClick={removeDraft} disabled={busy}>
                  Delete draft
                </button>
              ) : null}
              <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={check} disabled={busy}>
                Check
              </button>
              <button type="button" className="admin-btn-issue" onClick={save} disabled={busy}>
                {busy ? 'Saving…' : 'Save draft'}
              </button>
              {canPublish ? (
                <button type="button" className="admin-btn-issue" onClick={publish} disabled={busy}>
                  Publish
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {readOnly ? (
        <div className="admin-alert">
          This version is live. Edit creates draft v{versionNumber + 1}; students keep seeing v{versionNumber} until you publish.
        </div>
      ) : null}
      {!readOnly && version && !itemLive ? (
        <p className="admin__muted">
          Goes live through a launch batch. <Link to="/dashboard/admin">Open Admin → PSA → Launch</Link>
        </p>
      ) : null}
      {conflict ? (
        <div className="admin-alert" role="alert">
          {conflict}{' '}
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={load}>
            Reload
          </button>
        </div>
      ) : null}
      {error ? <div className="admin-alert" role="alert">{error}</div> : null}
      {message ? <div className="admin-alert admin-alert--success" role="status">{message}</div> : null}

      <div className="psa-ed-layout">
        <div className="psa-ed-main">
          <div className="admin-subtabs psa-ed-tabs" role="tablist" aria-label="Editor sections">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-active' : ''} onClick={() => setTab(key)}>
                {label}
                {counts[key] ? <span className="psa-ed-count" aria-label={`${counts[key]} issues`}>{counts[key]}</span> : null}
              </button>
            ))}
          </div>
          <div className="admin-card" role="tabpanel">
            {sectionFor()}
          </div>
        </div>
        <aside className="psa-ed-side">
          <PsaEditorPreview form={form} versionId={version?.version_id} response={previewResponse} onResponse={setPreviewResponse} />
          <PsaValidationList issues={issues} onGo={goToIssue} />
        </aside>
      </div>
    </div>
  )
}
