import React from 'react'
import PsaTaskPanel from './PsaTaskPanel'
import TextBlock from '../TextBlock'
import NumericCalculation from '../renderers/NumericCalculation'
import PrescriptionForm from '../renderers/PrescriptionForm'
import PrescriptionReviewMatrix from '../renderers/PrescriptionReviewMatrix'
import SingleBestAnswer from '../renderers/SingleBestAnswer'

/** The question text, and both column tasks for a Prescription Review. Outside a set: reviewers and admins. */
export function PsaTasks({ content = {} }) {
  const { task, tasks } = content
  return (
    <>
      {task ? <PsaTaskPanel title="Question" text={task.lead_in} hint={task.hint} /> : null}
      {['A', 'B'].map((k) =>
        tasks?.[k] ? (
          <PsaTaskPanel
            key={k}
            blockId={`task:${k}`}
            title={`Question ${k}`}
            text={tasks[k].text}
            hint={`Tick ${tasks[k].required_selection_count} in column ${k}.`}
          />
        ) : null
      )}
    </>
  )
}

/** The learner answer component for a question, outside a set. `vocabApi` replaces the learner vocabulary routes. */
export default function PsaAnswerArea({
  question,
  name,
  value,
  onChange,
  onValidation,
  onCalculator,
  vocabApi,
  prescriberName,
  locked = false,
}) {
  const content = question.candidate_content || {}
  if (question.item_type === 'PWS') {
    return (
      <PrescriptionForm
        content={content}
        vocabVersion={question.vocab_version}
        value={value}
        onChange={onChange}
        locked={locked}
        prescriberName={prescriberName}
        api={vocabApi}
      />
    )
  }
  if (question.item_type === 'REV') {
    return (
      <TextBlock id="chart">
        <PrescriptionReviewMatrix
          rows={content.prescriptions || []}
          tasks={content.tasks}
          value={value}
          onChange={onChange}
          onValidation={onValidation}
          locked={locked}
        />
      </TextBlock>
    )
  }
  if (question.item_type === 'CAL') {
    return (
      <NumericCalculation
        unitDisplay={content.unit_display}
        roundingInstruction={content.rounding_instruction}
        value={value.value || ''}
        onChange={onChange}
        locked={locked}
        onCalculator={onCalculator}
      />
    )
  }
  return (
    <TextBlock id="options">
      <SingleBestAnswer
        name={name}
        options={content.options || []}
        value={value.option_id}
        onChange={onChange}
        locked={locked}
        label="Answer options"
      />
    </TextBlock>
  )
}
