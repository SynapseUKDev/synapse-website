import React, { useEffect, useRef } from 'react'
import Icon from '../icons'

/**
 * Single dialog primitive (T099): a native <dialog>, modal when supported, that returns focus to
 * whatever opened it. Escape and the close button call onClose.
 */
export default function PsaDialog({ open, title, onClose, children, eyebrow = 'EduSynapse / Practice' }) {
  const ref = useRef(null)
  const opener = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open) {
      opener.current = document.activeElement
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal()
      } else {
        dialog.setAttribute('open', '')
      }
    } else if (dialog.open || dialog.hasAttribute('open')) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
      if (opener.current && typeof opener.current.focus === 'function') opener.current.focus()
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className="psa-dialog"
      aria-labelledby="psa-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose?.()
      }}
    >
      {open ? (
        <>
          <div className="dialogtop">
            <div>
              <span className="eyebrow">{eyebrow}</span>
              <h2 id="psa-dialog-title">{title}</h2>
            </div>
            <button type="button" className="close" onClick={onClose} aria-label="Close dialog">
              <Icon name="close" />
            </button>
          </div>
          <div className="psa-dialogbody">{children}</div>
        </>
      ) : null}
    </dialog>
  )
}
