import React, { useState } from 'react'
import '../../../psa/psa.css'
import PsaPaper from '../../../psa/shell/PsaPaper'
import PsaPaperHead from '../../../psa/shell/PsaPaperHead'
import PsaCasePanel from '../../../psa/shell/PsaCasePanel'
import PsaTaskPanel from '../../../psa/shell/PsaTaskPanel'
import SingleBestAnswer from '../../../psa/renderers/SingleBestAnswer'
import NumericCalculation from '../../../psa/renderers/NumericCalculation'
import PrescriptionReviewMatrix from '../../../psa/renderers/PrescriptionReviewMatrix'
import PrescriptionForm from '../../../psa/renderers/PrescriptionForm'
import { getResolvedTheme, setPreference } from '../../../../theme'
import { adminVocabApi } from './adminVocabAdapter'
import { SBA_TYPES, TYPE_LABELS } from './psaItemFormModel'
import PsaTryMarking from './PsaTryMarking'

const NUMBERS = { PWS: 1, REV: 2, MAN: 3, COM: 4, CAL: 5, ADR: 6, TDM: 7, DAT: 8 }

function MarkingView({ form }) {
  const t = form.item_type
  const ms = form.mark_scheme || {}
  const options = form.candidate_content?.options || []
  if (SBA_TYPES.has(t)) {
    const i = options.findIndex((o) => o.option_id === ms.correct_option_id)
    return <p>Correct option: {i >= 0 ? `${String.fromCharCode(65 + i)}. ${options[i].text}` : '—'}</p>
  }
  if (t === 'REV') {
    return (
      <ul>
        <li>A ({ms.task_a?.max} marks): {(ms.task_a?.keyed_row_ids || []).join(', ') || '—'}</li>
        <li>B ({ms.task_b?.max} marks): {(ms.task_b?.keyed_row_ids || []).join(', ') || '—'}</li>
      </ul>
    )
  }
  if (t === 'CAL') return <p>Accepted value: {ms.accepted_value || '—'} {ms.required_unit}</p>
  return (
    <ul>
      {(ms.product_rules || []).map((p, i) => (
        <li key={i}>
          {p.product_id}: drug marks {p.drug_marks}
        </li>
      ))}
      <li>{(ms.dosage_rules || []).length} dosage rule(s), {(ms.dangerous_or_ineffective_rules || []).length} unsafe rule(s)</li>
    </ul>
  )
}

/**
 * The editor's preview pane (T157): the real learner renderers in PsaPaper preview mode inside
 * .psa-root, a Candidate / Marking view switch, a theme toggle and Try marking.
 */
export default function PsaEditorPreview({ form, versionId, response, onResponse }) {
  const [view, setView] = useState('candidate')
  const [theme, setThemeState] = useState(getResolvedTheme)
  const cc = form.candidate_content || {}
  const t = form.item_type
  const tasks = [<PsaTaskPanel key="task" title="Question" text={cc.task?.lead_in} hint={cc.task?.hint} />]
  if (t === 'REV' && cc.tasks) {
    tasks.push(<PsaTaskPanel key="A" title="Question A" text={cc.tasks.A?.text} />)
    tasks.push(<PsaTaskPanel key="B" title="Question B" text={cc.tasks.B?.text} />)
  }
  let renderer = null
  if (t === 'PWS') {
    renderer = <PrescriptionForm content={cc} vocabVersion={form.mark_scheme?.vocab_version} value={response} onChange={onResponse} api={adminVocabApi} prescriberName="Preview" />
  } else if (t === 'REV') {
    renderer = <PrescriptionReviewMatrix rows={cc.prescriptions || []} tasks={cc.tasks} value={response} onChange={onResponse} />
  } else if (t === 'CAL') {
    renderer = <NumericCalculation unitDisplay={cc.unit_display} roundingInstruction={cc.rounding_instruction} value={response.value || ''} onChange={onResponse} />
  } else if (SBA_TYPES.has(t)) {
    renderer = <SingleBestAnswer name="psa-preview" options={cc.options || []} value={response.option_id} onChange={onResponse} label="Answer options" />
  }
  return (
    <div className="psa-ed-preview">
      <div className="psa-ed-previewbar">
        <div className="admin-subtabs" role="group" aria-label="Preview view">
          <button type="button" className={view === 'candidate' ? 'is-active' : ''} onClick={() => setView('candidate')}>
            Candidate
          </button>
          <button type="button" className={view === 'marking' ? 'is-active' : ''} onClick={() => setView('marking')}>
            Marking view
          </button>
        </div>
        <button
          type="button"
          className="admin-btn-issue admin-btn-issue--ghost"
          onClick={() => {
            const next = theme === 'dark' ? 'light' : 'dark'
            setPreference(next)
            setThemeState(next)
          }}
        >
          {theme === 'dark' ? 'Light' : 'Dark'} preview
        </button>
      </div>
      {view === 'marking' ? (
        <div className="admin-card">
          <MarkingView form={form} />
        </div>
      ) : (
        <div className="psa-root psa-ed-paper">
          <PsaPaper
            preview
            head={<PsaPaperHead preview externalId={form.external_id} sectionNumber={NUMBERS[t] || 1} sectionLabel={TYPE_LABELS[t]} maximumMarks={form.maximum_marks} />}
            left={
              <>
                <PsaCasePanel caseData={cc.case} />
                {tasks}
              </>
            }
            right={renderer}
          />
        </div>
      )}
      <h3>Try marking</h3>
      <p className="admin__muted">Answer in the preview, then mark it with the real scorer. No attempt is recorded.</p>
      <PsaTryMarking versionId={versionId} form={form} response={response} />
    </div>
  )
}
