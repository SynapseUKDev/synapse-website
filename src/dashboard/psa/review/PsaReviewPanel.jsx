import React, { useState } from 'react'
import Icon from '../icons'
import Breakdown from './Breakdown'
import FeedbackRows from './FeedbackRows'
import TextBlock from '../TextBlock'

const TABS = ['Quick', 'Detailed', 'ELI5']
const OUTCOME_WORDS = { correct: 'correct', incorrect: 'incorrect', dangerous: 'unsafe', ineffective: 'ineffective', acceptable: 'acceptable', not_judged: 'not judged' }

function statusClass(review) {
  if (review.state === 'pending_review') return ''
  if (review.outcome === 'correct') return 'scoreGood'
  if (review.outcome === 'partial') return 'scorePartial'
  return 'scoreWrong'
}

function statusIcon(review) {
  if (review.state === 'pending_review') return 'clock'
  if (review.outcome === 'correct') return 'check'
  if (review.outcome === 'partial') return 'mark'
  return 'close'
}

/**
 * Review box (T080), rendered only from the server's released review payload. The status bar
 * always has words (FR-051); Quick / Detailed / ELI5 switch the explanation depth. Reviewers also get
 * the key when no rule covers their answer (`no_rule_for_answer`, spec 002).
 */
export default function PsaReviewPanel({ review, options = [], rows = [], onDiscussion, onReport, initialTab = 'Quick' }) {
  const [tab, setTab] = useState(initialTab)
  if (!review) return null
  const noRule = !!review.no_rule_for_answer
  const pending = review.state === 'pending_review' && !noRule
  const explanations = review.explanations || {}
  const letter = (id) => {
    const i = options.findIndex((o) => o.option_id === id)
    return i >= 0 ? String.fromCharCode(65 + i) : '?'
  }
  const rowName = (id) => rows.find((r) => r.row_id === id)?.medicine || id

  const optionRows = (review.option_feedback || []).map((o) => ({
    key: o.option_id,
    bubble: letter(o.option_id),
    good: review.expected?.option_id === o.option_id,
    heading: `${options.find((x) => x.option_id === o.option_id)?.text || ''}${review.expected?.option_id === o.option_id ? ' (best answer).' : '.'}`,
    text: o.text,
  }))
  const rowRows = (review.row_feedback || []).map((r) => ({
    key: `${r.row_id}-${r.task}`,
    bubble: r.task,
    heading: `${rowName(r.row_id)}:`,
    text: r.text,
  }))
  const fieldRows = (review.field_outcomes || []).map((f) => ({
    key: f.field,
    bubble: f.label?.[0] || '•',
    bubbleHidden: true,
    heading: `${f.label}: ${OUTCOME_WORDS[f.outcome] || f.outcome}.`,
    text: f.explanation || '',
  }))

  return (
    <>
      <div className="fbtop">
        <div className={`statustitle ${statusClass(review)}`.trim()}>
          <Icon name={statusIcon(review)} />
          {review.status_text}
        </div>
        {pending ? null : (
          <div className="seg" role="group" aria-label="Explanation detail">
            {TABS.map((t) => (
              <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="reviewbody">
        <p>
          <strong>Your response:</strong> {review.your_answer?.display}
        </p>
        {review.adjustment_note ? <p className="inset">{review.adjustment_note}</p> : null}
        {pending ? (
          <>
            <p className="inset">{review.pending_notice}</p>
            <Breakdown items={review.breakdown} pending />
          </>
        ) : tab === 'ELI5' ? (
          <>
            <TextBlock id="feedback:eli5">
              <h3>In plain English</h3>
              <p>{explanations.eli5}</p>
            </TextBlock>
          </>
        ) : (
          <>
            <TextBlock id={`feedback:${tab.toLowerCase()}`}>
              <h3>{review.item_type === 'CAL' ? 'Worked answer' : 'Reasoning'}</h3>
              <p>{tab === 'Detailed' ? explanations.detailed : explanations.quick}</p>
              {tab === 'Detailed' && review.reasoning ? <p>{review.reasoning}</p> : null}
            </TextBlock>
            <TextBlock id="feedback:answer">
              {review.item_type === 'CAL' && review.expected ? (
                <>
                  {review.expected.steps?.length ? (
                    <ol>
                      {review.expected.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  ) : null}
                  <p>
                    <b>Expected:</b> {review.expected.value} {review.expected.unit}. The final number earns the marks; the steps
                    are for learning.
                  </p>
                </>
              ) : review.expected?.display ? (
                <p>
                  <b>{review.item_type === 'PWS' ? 'Example of a full-marks prescription:' : review.item_type === 'REV' ? 'Expected:' : 'Best answer:'}</b>{' '}
                  {review.expected.display}
                </p>
              ) : null}
            </TextBlock>
            {!noRule && (review.item_type === 'PWS' || review.item_type === 'REV') ? <Breakdown items={review.breakdown} /> : null}
            {tab === 'Detailed' ? (
              <>
                <TextBlock id="feedback:options">
                  <FeedbackRows title="Why each option fits or does not" rows={optionRows} />
                </TextBlock>
                <TextBlock id="feedback:rows">
                  <FeedbackRows title="Row-by-row review" rows={rowRows} />
                </TextBlock>
                <TextBlock id="feedback:fields">
                  <FeedbackRows title="Field by field" rows={fieldRows} />
                </TextBlock>
              </>
            ) : null}
            <TextBlock id="feedback:prompts">
              {review.prompts?.what_mattered || review.prompts?.where_to_check ? (
                <dl className="entrylist">
                  {review.prompts.what_mattered ? (
                    <>
                      <dt>What mattered</dt>
                      <dd>{review.prompts.what_mattered}</dd>
                    </>
                  ) : null}
                  {review.prompts.where_to_check ? (
                    <>
                      <dt>Where to check</dt>
                      <dd>{review.prompts.where_to_check}</dd>
                    </>
                  ) : null}
                </dl>
              ) : null}
            </TextBlock>
            <TextBlock id="feedback:references">
              {review.references?.length ? (
                <>
                  <h3>References</h3>
                  <ul className="psa-references">
                    {review.references.map((r, i) => (
                      <li key={i}>
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noopener noreferrer">
                            {r.title}
                          </a>
                        ) : (
                          r.title
                        )}{' '}
                        <span className="small">
                          {r.publisher}
                          {r.section ? ` · ${r.section}` : ''}
                          {r.accessed_on ? ` · accessed ${r.accessed_on}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </TextBlock>
          </>
        )}
        {review.textbook_links?.length ? (
          <details className="topicbox">
            <summary>Textbook · {review.textbook_links[0].label}</summary>
            <ul>
              {review.textbook_links.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        {onDiscussion || onReport ? (
          <div className="dialogactions">
            {onDiscussion && review.discussion?.enabled !== false ? (
              <button type="button" className="quietbtn" onClick={onDiscussion}>
                Discussion
              </button>
            ) : null}
            {onReport ? (
              <button type="button" className="quietbtn" onClick={onReport}>
                Report a problem
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
