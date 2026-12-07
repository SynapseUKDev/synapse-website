import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import './psa.css'
import * as psaApi from './psaApi'
import { usePsaSession } from './usePsaSession'
import { useAutosave } from './useAutosave'
import { submitBlocker } from './completeness'
import PsaSessionBar from './shell/PsaSessionBar'
import PsaPaper from './shell/PsaPaper'
import PsaPaperHead from './shell/PsaPaperHead'
import PsaPaperFoot from './shell/PsaPaperFoot'
import PsaCasePanel from './shell/PsaCasePanel'
import PsaTaskPanel from './shell/PsaTaskPanel'
import PsaSidePanels from './shell/PsaSidePanels'
import PsaFinishDialog from './shell/PsaFinishDialog'
import PsaExitDialog from './shell/PsaExitDialog'
import SingleBestAnswer from './renderers/SingleBestAnswer'
import NumericCalculation from './renderers/NumericCalculation'
import PrescriptionReviewMatrix from './renderers/PrescriptionReviewMatrix'
import PrescriptionForm from './renderers/PrescriptionForm'
import PsaReviewPanel from './review/PsaReviewPanel'
import DiscussionDrawer from './review/DiscussionDrawer'
import PsaCalculator from './shell/PsaCalculator'
import PsaFormularyDialog from './shell/PsaFormularyDialog'
import PsaTextSizeDialog from './shell/PsaTextSizeDialog'
import PsaReferenceRangesDialog from './shell/PsaReferenceRangesDialog'
import PsaReportDialog from './shell/PsaReportDialog'
import { itemIntervals, readTextSize } from './psaText'

const SBA = new Set(['MAN', 'COM', 'ADR', 'TDM', 'DAT'])
const SBA_LABELS = {
  MAN: 'Management options',
  COM: 'Information options',
  ADR: 'Answer options',
  TDM: 'Monitoring options',
  DAT: 'Action options',
}

/**
 * The assessment shell (T081, T100; ui-contract "Screen: PsaSession"). Composes the session bar,
 * paper, renderer for the item type and side panels. The review box renders only from the server's
 * review payload; during an active Exam there is no review, no key and no correctness cue.
 */
export default function PsaSession() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const ctx = useOutletContext() || {}
  const s = usePsaSession(sessionId)
  const { view, payload, review, position, total } = s
  const [response, setResponse] = useState({})
  const [validation, setValidation] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [textSize, setTextSize] = useState(readTextSize)
  const titleRef = useRef(null)
  const reviewRef = useRef(null)

  const active = view?.status === 'active'
  const examActive = view?.mode === 'exam' && active
  const locked = !!payload?.locked || !active || !!payload?.withdrawn
  const isLast = position >= total

  // Reset the local answer whenever a different position (or a reload) arrives.
  useEffect(() => {
    setResponse(payload?.draft?.response || {})
    setValidation('')
    // Only a new position or a reloaded revision replaces the local answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload?.item_version_id, payload?.position, payload?.draft?.revision])

  useEffect(() => {
    if (!s.loadingPosition) titleRef.current?.focus()
  }, [position, s.loadingPosition])

  const autosave = useAutosave({
    save: ({ response: r, revision }) =>
      psaApi.saveDraft(sessionId, position, { response: r, revision, itemVersionId: payload?.item_version_id }),
    initialRevision: payload?.draft?.revision || 0,
    locked,
    resetKey: `${position}:${payload?.item_version_id || ''}`,
    onStale: () => s.reloadPosition(),
    onClosed: () => s.reloadView(),
  })

  const onAnswer = useCallback(
    (next) => {
      if (locked) return
      setResponse(next)
      setValidation('')
      autosave.schedule(next)
    },
    [locked, autosave]
  )

  const goTo = useCallback(
    async (p) => {
      if (p < 1 || p > total || p === position) return
      await autosave.flush()
      s.goTo(p)
    },
    [autosave, s, total, position]
  )

  const finish = useCallback(async () => {
    setBusy(true)
    try {
      await autosave.flush()
      await s.finalise()
      navigate(`/dashboard/psa/session/${sessionId}/results`)
    } catch (e) {
      setValidation(e?.message || 'Could not finish the set. Try again.')
    } finally {
      setBusy(false)
      setDialog(null)
    }
  }, [autosave, s, navigate, sessionId])

  const onExpire = useCallback(async () => {
    try {
      await autosave.flush()
    } catch {
      // The deadline has passed: the server keeps what was last saved.
    }
    navigate(`/dashboard/psa/session/${sessionId}/results`)
  }, [autosave, navigate, sessionId])

  const mainAction = useMemo(() => {
    if (!view || !payload) return null
    if (payload.locked || !active) return isLast ? 'View set summary' : 'Next question'
    if (view.mode === 'tutor') return 'Submit answer'
    return isLast ? 'Finish set' : 'Save and continue'
  }, [view, payload, active, isLast])

  const onMain = async () => {
    if (mainAction === 'Next question') return goTo(position + 1)
    if (mainAction === 'View set summary') {
      await autosave.flush()
      return navigate(`/dashboard/psa/session/${sessionId}/results`)
    }
    if (mainAction === 'Save and continue') return goTo(position + 1)
    if (mainAction === 'Finish set') return setDialog('finish')
    // Tutor submit
    const blocker = submitBlocker(payload.item_type, payload.candidate_content, response)
    if (blocker) {
      setValidation(blocker)
      return
    }
    setBusy(true)
    try {
      await autosave.flush()
      await s.submit(response)
      setTimeout(() => reviewRef.current?.focus(), 0)
    } catch (e) {
      const missing = e?.details?.missing
      setValidation(missing?.length ? `Complete your answer before submitting: ${missing.join(', ')}.` : e?.message || 'Could not submit.')
    } finally {
      setBusy(false)
    }
  }

  if (s.error && !view) {
    return (
      <div className="psa-root psa-page">
        <p className="validation" role="alert">
          {s.error.code === 'NOT_FOUND' ? 'This set could not be found.' : s.error.message}
        </p>
        <Link to="/dashboard/psa">Back to PSA Question Bank</Link>
      </div>
    )
  }
  if (!view) return <LoadingScreen message="Loading your set..." inline />

  const content = payload?.candidate_content || {}
  const tasks = []
  if (content.task) tasks.push(<PsaTaskPanel key="task" title="Question" text={content.task.lead_in} hint={content.task.hint} />)
  if (payload?.item_type === 'REV' && content.tasks) {
    tasks.push(<PsaTaskPanel key="A" title="Question A" text={content.tasks.A?.text} hint={`Tick ${content.tasks.A?.required_selection_count} in column A.`} />)
    tasks.push(<PsaTaskPanel key="B" title="Question B" text={content.tasks.B?.text} hint={`Tick ${content.tasks.B?.required_selection_count} in column B.`} />)
  }

  let renderer = null
  if (payload && !payload.withdrawn) {
    const t = payload.item_type
    if (t === 'PWS') {
      renderer = (
        <PrescriptionForm
          content={content}
          vocabVersion={payload.vocab_version}
          value={response}
          onChange={onAnswer}
          locked={locked}
          prescriberName={ctx.user?.username}
        />
      )
    } else if (t === 'REV') {
      renderer = (
        <PrescriptionReviewMatrix
          rows={content.prescriptions}
          tasks={content.tasks}
          value={response}
          onChange={onAnswer}
          onValidation={setValidation}
          locked={locked}
        />
      )
    } else if (t === 'CAL') {
      renderer = (
        <NumericCalculation
          unitDisplay={content.unit_display}
          roundingInstruction={content.rounding_instruction}
          value={response.value || ''}
          onChange={onAnswer}
          locked={locked}
          onCalculator={() => setDialog('calculator')}
        />
      )
    } else if (SBA.has(t)) {
      renderer = (
        <SingleBestAnswer
          name={`psa-${sessionId}-${position}`}
          options={content.options}
          value={response.option_id}
          onChange={onAnswer}
          locked={locked}
          label={SBA_LABELS[t]}
        />
      )
    }
  }

  const statusText = payload?.locked ? 'Response locked' : !active ? 'Set finished' : autosave.statusText
  const done = view.summary?.answered || 0

  return (
    <div className={`psa-root psa-session${textSize === 1.15 ? ' psa-text-115' : textSize === 1.3 ? ' psa-text-130' : ''}`}>
      <div className="mainwrap">
        <PsaSessionBar
          position={position}
          total={total}
          mode={view.mode}
          finished={!active}
          deadlineAt={active ? view.deadline_at : null}
          clockOffsetMs={s.clockOffsetMs}
          onExit={() => setDialog('exit')}
          onExpire={onExpire}
        />
        <div className="layout">
          <div className="workspace">
            {!payload || s.loadingPosition ? (
              <section className="paper" aria-busy="true">
                <LoadingScreen message="Loading question..." inline />
              </section>
            ) : payload.withdrawn ? (
              <section className="paper">
                <div className="pad">
                  <h1 tabIndex={-1} ref={titleRef}>
                    Question {position}
                  </h1>
                  <p className="inset">{payload.message}</p>
                </div>
                <PsaPaperFoot
                  statusText=""
                  actionLabel={isLast ? (examActive ? 'Finish set' : 'View set summary') : 'Next question'}
                  onAction={() => (isLast ? (examActive ? setDialog('finish') : navigate(`/dashboard/psa/session/${sessionId}/results`)) : goTo(position + 1))}
                />
              </section>
            ) : (
              <PsaPaper
                head={
                  <PsaPaperHead
                    ref={titleRef}
                    externalId={payload.external_id}
                    sectionNumber={payload.section_number}
                    sectionLabel={payload.section_label}
                    maximumMarks={payload.maximum_marks}
                    flagged={payload.flagged}
                    onFlag={async () => {
                      await autosave.flush()
                      s.toggleFlag()
                    }}
                    onPrev={() => goTo(position - 1)}
                    onNext={() => goTo(position + 1)}
                    canPrev={position > 1}
                    canNext={position < total}
                    onTool={(name) => setDialog(name)}
                  />
                }
                left={
                  <>
                    <PsaCasePanel caseData={content.case} assets={payload.assets} />
                    {tasks}
                  </>
                }
                right={renderer}
                review={
                  !examActive && review ? (
                    <PsaReviewPanel
                      review={review}
                      options={content.options}
                      rows={content.prescriptions}
                      onDiscussion={() => setDialog('discussion')}
                      onReport={() => setDialog('report')}
                    />
                  ) : null
                }
                reviewRef={reviewRef}
                foot={<PsaPaperFoot statusText={statusText} actionLabel={mainAction} onAction={onMain} busy={busy} />}
                validation={validation}
              />
            )}
          </div>
          <PsaSidePanels view={view} current={position} onJump={goTo} onFinish={() => setDialog('finish')} onRanges={() => setDialog('ranges')} />
        </div>
      </div>
      <PsaFinishDialog open={dialog === 'finish'} done={done} total={total} busy={busy} onConfirm={finish} onClose={() => setDialog(null)} />
      <PsaCalculator open={dialog === 'calculator'} onClose={() => setDialog(null)} />
      <PsaFormularyDialog open={dialog === 'formulary'} onClose={() => setDialog(null)} examActive={examActive} />
      <PsaTextSizeDialog open={dialog === 'textsize'} onClose={() => setDialog(null)} size={textSize} onSize={setTextSize} />
      <PsaReferenceRangesDialog
        open={dialog === 'ranges'}
        onClose={() => setDialog(null)}
        itemIntervals={payload?.item_type === 'DAT' ? itemIntervals(content.case) : []}
      />
      <PsaReportDialog
        open={dialog === 'report'}
        onClose={() => setDialog(null)}
        itemVersionId={payload?.item_version_id}
        sessionId={sessionId}
        position={position}
        released={!!payload?.result_released}
      />
      <DiscussionDrawer open={dialog === 'discussion'} onClose={() => setDialog(null)} itemVersionId={payload?.item_version_id} />
      <PsaExitDialog
        open={dialog === 'exit'}
        mode={view.mode}
        onClose={() => setDialog(null)}
        onLeave={async () => {
          await autosave.flush()
          navigate('/dashboard/psa')
        }}
      />
    </div>
  )
}
