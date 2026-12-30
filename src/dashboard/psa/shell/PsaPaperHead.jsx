import React, { forwardRef } from 'react'
import Icon from '../icons'

/** Paper head (T075): "external_id · Section 0k / 08", focusable h1, marks pill, Flag, prev/next. */
const PsaPaperHead = forwardRef(function PsaPaperHead(
  { externalId, sectionNumber, sectionLabel, maximumMarks, flagged, onFlag, onPrev, onNext, canPrev, canNext, onTool, preview = false },
  titleRef
) {
  return (
    <div className="paperhead">
      <div className="identityblock">
        <div className="metaline">
          <span className="itemid">{externalId}</span>
          <span className="mini-dot" aria-hidden="true" />
          <span>Section {String(sectionNumber).padStart(2, '0')} / 08</span>
        </div>
        <div className="titleline">
          <h1 tabIndex={-1} ref={titleRef}>
            {sectionLabel}
          </h1>
          <span className="markpill">{maximumMarks} marks</span>
        </div>
      </div>
      {preview ? null : (
        <div className="papercontrols">
          {onTool ? (
            <div className="toolgroup">
              <button type="button" className="tool" onClick={(e) => onTool('formulary', e)} aria-label="BNF and BNF for Children">
                <Icon name="book" />
                <span>BNF</span>
              </button>
              <button type="button" className="tool" onClick={(e) => onTool('calculator', e)} aria-label="Open calculator">
                <Icon name="calc" />
                <span>Calculator</span>
              </button>
              <button type="button" className="tool" onClick={(e) => onTool('textsize', e)} aria-label="Adjust text size and theme">
                <b aria-hidden="true">Aa</b>
                <span>Text size</span>
              </button>
              <button type="button" className="tool" onClick={(e) => onTool('report', e)} aria-label="Report a problem with this question">
                <Icon name="info" />
                <span>Report</span>
              </button>
            </div>
          ) : null}
          <div className="movegroup">
            {onFlag ? (
              <button type="button" className="flag tool" aria-pressed={!!flagged} onClick={onFlag}>
                <Icon name="flag" />
                <span>{flagged ? 'Flagged' : 'Flag'}</span>
              </button>
            ) : null}
            <button type="button" className="step" onClick={onPrev} disabled={!canPrev} aria-label="Previous question" title="Previous question">
              <Icon name="prev" />
            </button>
            <button type="button" className="step" onClick={onNext} disabled={!canNext} aria-label="Next question" title="Next question">
              <Icon name="next" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
})

export default PsaPaperHead
