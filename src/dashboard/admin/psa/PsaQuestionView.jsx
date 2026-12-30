import React from 'react'
import '../../psa/psa.css'
import PsaAnswerArea, { PsaTasks } from '../../psa/shell/PsaAnswerArea'
import PsaCasePanel from '../../psa/shell/PsaCasePanel'
import PsaPaper from '../../psa/shell/PsaPaper'
import PsaPaperHead from '../../psa/shell/PsaPaperHead'
import { adminVocabApi } from './editor/adminVocabAdapter'

const FIELD_LABELS = {
  product: 'Medicine',
  dose: 'Dose',
  route: 'Route',
  frequency: 'Frequency',
  duration: 'Duration',
  volume: 'Volume',
  rate: 'Rate',
}

/** Feedback for each option, chart row or form field, with the name a reader would know it by. */
function partFeedback(content, feedback) {
  const optionName = (id) => {
    const i = (content.options || []).findIndex((o) => o.option_id === id)
    return i < 0 ? id : `${String.fromCharCode(65 + i)}. ${content.options[i].text}`
  }
  // With the dose: a chart can list one medicine twice.
  const rowName = (id) => {
    const row = (content.prescriptions || []).find((r) => r.row_id === id)
    return row ? [row.medicine, row.dose].filter(Boolean).join(' ') : id
  }
  return [
    ...Object.entries(feedback.per_option || {}).map(([id, text]) => [optionName(id), text]),
    ...Object.entries(feedback.per_row || {}).flatMap(([id, parts]) =>
      Object.entries(parts || {}).map(([task, text]) => [`${rowName(id)}, question ${task}`, text])
    ),
    ...Object.entries(feedback.per_field || {}).map(([id, text]) => [FIELD_LABELS[id] ?? id, text]),
  ].filter(([, text]) => text)
}

/**
 * A whole question for admins (spec 002): the case, task and answer area through the learner
 * components, then the key, the mark scheme in plain words and the feedback. `question` is the
 * private preview of a version.
 */
export default function PsaQuestionView({ question }) {
  const content = question.candidate_content
  const feedback = question.feedback || {}
  const parts = partFeedback(content || {}, feedback)
  const explanations = [
    ['Reasoning', feedback.overall],
    ['Quick', feedback.views?.quick],
    ['Detailed', feedback.views?.detailed],
    ['ELI5', feedback.views?.eli5],
    ['What mattered', feedback.prompts?.what_mattered],
    ['Where to check', feedback.prompts?.where_to_check],
  ].filter(([, text]) => text)

  return (
    <div className="psa-gov-preview">
      {content ? (
        <div className="psa-root psa-ed-paper">
          <PsaPaper
            preview
            head={
              <PsaPaperHead
                preview
                externalId={question.external_id}
                sectionNumber={question.section_number}
                sectionLabel={question.section_label}
                maximumMarks={question.maximum_marks}
              />
            }
            left={
              <>
                <PsaCasePanel caseData={content.case} assets={question.assets} />
                <PsaTasks content={content} />
              </>
            }
            right={
              <PsaAnswerArea
                question={question}
                name={`psa-view-${question.external_id}`}
                value={{}}
                onChange={() => {}}
                vocabApi={adminVocabApi}
                prescriberName="Preview"
                locked
              />
            }
          />
        </div>
      ) : (
        <p className="admin-alert">This question can&apos;t be shown yet. Open it in the editor to fix it.</p>
      )}

      <h4>Answer and marking</h4>
      {question.mark_scheme_summary?.length ? (
        <ul>
          {question.mark_scheme_summary.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : (
        <p>The mark scheme can&apos;t be read yet. Open the editor to fix it.</p>
      )}
      {feedback.worked_steps?.length ? (
        <>
          <h4>Worked steps</h4>
          <ol>
            {feedback.worked_steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </>
      ) : null}

      <h4>Feedback</h4>
      <dl className="psa-gov-feedback">
        {[...explanations, ...parts].map(([name, text], i) => (
          <React.Fragment key={i}>
            <dt>{name}</dt>
            <dd>{text}</dd>
          </React.Fragment>
        ))}
      </dl>
      {question.references?.length ? (
        <>
          <h4>References</h4>
          <ul>
            {question.references.map((r) => (
              <li key={r.reference_id}>
                {/^https?:\/\//.test(r.url || '') ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}{' '}
                <span className="admin__muted">{[r.publisher, r.section].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}
