import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import '../psa/psa.css'
import './PsaReview.css'
import { submitBlocker } from '../psa/completeness'
import { itemIntervals, readTextSize } from '../psa/psaText'
import PsaReviewPanel from '../psa/review/PsaReviewPanel'
import PsaAnswerArea, { PsaTasks } from '../psa/shell/PsaAnswerArea'
import PsaCalculator from '../psa/shell/PsaCalculator'
import PsaCasePanel from '../psa/shell/PsaCasePanel'
import PsaFormularyDialog from '../psa/shell/PsaFormularyDialog'
import PsaPaper from '../psa/shell/PsaPaper'
import PsaPaperFoot from '../psa/shell/PsaPaperFoot'
import PsaPaperHead from '../psa/shell/PsaPaperHead'
import PsaReferenceRangesDialog from '../psa/shell/PsaReferenceRangesDialog'
import PsaReportDialog from '../psa/shell/PsaReportDialog'
import PsaTextSizeDialog from '../psa/shell/PsaTextSizeDialog'
import TextBlock from '../psa/TextBlock'
import QuestionComments from './QuestionComments'
import * as api from './psaReviewApi'
import { reviewVocabApi } from './reviewVocabAdapter'
import { CHANGED_TEXT, filtersFrom, GONE_TEXT, NO_RULE_TEXT, REVIEW_BANNER, reviewPath, STATE_LABELS } from './reviewText'

/** One question as a reviewer sees it. Nothing is saved until they check or report it. */
function Question({ versionId, filters, onReload }) {
  const navigate = useNavigate()
  const { user } = useOutletContext() || {}
  const [q, setQ] = useState(null)
  const [response, setResponse] = useState({})
  const [review, setReview] = useState(null)
  // '' | 'changed' | 'gone' | 'failed'
  const [problem, setProblem] = useState('')
  const [validation, setValidation] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [textSize, setTextSize] = useState(readTextSize)
  const titleRef = useRef(null)
  const reviewRef = useRef(null)
  const problemRef = useRef(null)

  const fail = useCallback((e) => {
    if (e.code === 'REVIEW_ITEM_CHANGED') setProblem('changed')
    else if (e.code === 'NOT_UNDER_REVIEW') setProblem('gone')
    else return false
    return true
  }, [])

  useEffect(() => {
    const c = new AbortController()
    api
      .getQuestion(versionId, filters, { signal: c.signal })
      .then(setQ)
      .catch((e) => {
        if (e.name === 'AbortError' || fail(e)) return
        setProblem('failed')
        setValidation(e.message)
      })
    return () => c.abort()
    // The parent gives this component a new key for another question, other filters or a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (q) titleRef.current?.focus()
  }, [q])
  useEffect(() => {
    if (review) reviewRef.current?.focus()
  }, [review])
  useEffect(() => {
    if (problem) problemRef.current?.focus()
  }, [problem])

  const run = async (action) => {
    setBusy(true)
    setValidation('')
    try {
      await action()
    } catch (e) {
      if (!fail(e)) setValidation(e.message || 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    const blocker = submitBlocker(q.item_type, q.candidate_content, response)
    if (blocker) {
      setValidation(blocker)
      return
    }
    run(async () => setReview(await api.scoreAnswer(versionId, { response, editRevision: q.edit_revision })))
  }

  const noProblems = () =>
    run(async () => {
      await api.markChecked(versionId, q.edit_revision)
      if (q.next_id) {
        navigate(reviewPath(q.next_id, filters))
        return
      }
      setQ((x) => ({ ...x, my_state: x.my_state === 'reported' ? 'reported' : 'checked' }))
      setNote('Checked. That was the last question in this list.')
    })

  const undo = () =>
    run(async () => {
      await api.undoCheck(versionId)
      setQ((x) => ({ ...x, my_state: 'to_do' }))
      setNote('Your check was removed.')
    })

  /** True when the question itself has changed or gone. */
  const commentFailed = useCallback(
    (e, text) => {
      if (fail(e)) return true
      setValidation(text)
      return false
    },
    [fail]
  )

  const revision = q?.edit_revision
  const reportApi = useMemo(
    () => ({
      reportProblem: async (id, { reason, details }) => {
        const out = await api.reportProblem(id, { reason, details, editRevision: revision })
        setQ((x) => ({ ...x, my_state: 'reported' }))
        return out
      },
    }),
    [revision]
  )

  const back = <Link to={reviewPath(null, filters)}>Back to PSA review</Link>
  if (problem === 'gone' || problem === 'failed') {
    return (
      <div className="psa-root psa-page">
        <p className="inset" role="alert" tabIndex={-1} ref={problemRef}>
          {problem === 'gone' ? GONE_TEXT : validation}
        </p>
        <div className="psa-rv-row">
          {problem === 'failed' ? (
            <button type="button" className="primary" onClick={onReload}>
              Try again
            </button>
          ) : null}
          {back}
        </div>
      </div>
    )
  }
  if (!q) return <LoadingScreen message="Loading question..." inline />

  const content = q.candidate_content || {}
  const go = (id) => id && navigate(reviewPath(id, filters))
  return (
    <div className={`psa-root psa-session${textSize === 1.15 ? ' psa-text-115' : textSize === 1.3 ? ' psa-text-130' : ''}`}>
      <div className="mainwrap">
        <div className="psa-rv-banner">
          <strong>{REVIEW_BANNER}</strong>
          <span className="psa-rv-row">
            <span>{STATE_LABELS[q.my_state]}</span>
            {q.my_state === 'checked' ? (
              <button type="button" className="quietbtn" onClick={undo} disabled={busy}>
                Undo check
              </button>
            ) : null}
            <button type="button" className="quietbtn" onClick={() => setDialog('ranges')}>
              Reference ranges
            </button>
            {back}
          </span>
        </div>
        {problem === 'changed' ? (
          <div className="psa-rv-banner" role="alert" tabIndex={-1} ref={problemRef}>
            <span>{CHANGED_TEXT}</span>
            <button type="button" className="primary" onClick={onReload}>
              Reload
            </button>
          </div>
        ) : null}
        <QuestionComments versionId={versionId} enabled={!problem} onError={commentFailed}>
          <PsaPaper
            head={
              <PsaPaperHead
                ref={titleRef}
                externalId={q.external_id}
                sectionNumber={q.section_number}
                sectionLabel={q.section_label}
                maximumMarks={q.maximum_marks}
                onPrev={() => go(q.previous_id)}
                onNext={() => go(q.next_id)}
                canPrev={!!q.previous_id}
                canNext={!!q.next_id}
                onTool={setDialog}
              />
            }
            left={
              <>
                <PsaCasePanel caseData={content.case} assets={q.assets} />
                <PsaTasks content={content} />
              </>
            }
            right={
              <PsaAnswerArea
                question={q}
                name={`psa-review-${versionId}`}
                value={response}
                onChange={(next) => {
                  setResponse(next)
                  setValidation('')
                }}
                onValidation={setValidation}
                onCalculator={() => setDialog('calculator')}
                vocabApi={reviewVocabApi}
                prescriberName={user?.username}
                locked={!!review || problem === 'changed'}
              />
            }
            review={
              review ? (
                <>
                  {review.no_rule_for_answer ? (
                    <div className="reviewbody">
                      <p className="inset">{NO_RULE_TEXT}</p>
                    </div>
                  ) : null}
                  <PsaReviewPanel review={review} options={content.options} rows={content.prescriptions} initialTab="Detailed" />
                  {review.mark_scheme_summary?.length ? (
                    <section className="reviewbody" aria-labelledby="psa-rv-scheme">
                      <TextBlock id="feedback:scheme">
                        <h3 id="psa-rv-scheme">How it is marked</h3>
                        <ul>
                          {review.mark_scheme_summary.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </TextBlock>
                    </section>
                  ) : null}
                </>
              ) : null
            }
            reviewRef={reviewRef}
            foot={
              review ? (
                <div className="psa-rv-actions psa-rv-row">
                  <button type="button" className="primary" onClick={noProblems} disabled={busy || !!problem}>
                    No problems
                  </button>
                  <button type="button" className="exit" onClick={() => setDialog('report')}>
                    Report
                  </button>
                  <button
                    type="button"
                    disabled={!!problem}
                    onClick={() => {
                      setReview(null)
                      setNote('')
                    }}
                  >
                    Try again
                  </button>
                  <span role="status">{note}</span>
                </div>
              ) : (
                <PsaPaperFoot statusText={note} actionLabel="Submit answer" onAction={submit} busy={busy} disabled={!!problem} />
              )
            }
            validation={validation}
          />
        </QuestionComments>
      </div>
      <PsaCalculator open={dialog === 'calculator'} onClose={() => setDialog(null)} />
      <PsaFormularyDialog open={dialog === 'formulary'} onClose={() => setDialog(null)} />
      <PsaTextSizeDialog open={dialog === 'textsize'} onClose={() => setDialog(null)} size={textSize} onSize={setTextSize} />
      <PsaReferenceRangesDialog
        open={dialog === 'ranges'}
        onClose={() => setDialog(null)}
        itemIntervals={q.item_type === 'DAT' ? itemIntervals(content.case) : []}
      />
      <PsaReportDialog
        open={dialog === 'report'}
        onClose={() => setDialog(null)}
        itemVersionId={versionId}
        released={!!review}
        api={reportApi}
      />
    </div>
  )
}

/** Reviewer question page (spec 002, ui-contract). Keyed so that each question, or a reload, starts clean. */
export default function PsaReviewQuestion() {
  const { versionId } = useParams()
  const [params] = useSearchParams()
  const [loads, setLoads] = useState(0)
  return (
    <Question
      key={`${versionId}?${params}#${loads}`}
      versionId={versionId}
      filters={filtersFrom(params)}
      onReload={() => setLoads((n) => n + 1)}
    />
  )
}
