import { useEffect, useRef, useState } from 'react'
import ImageCredit from './ImageCredit'
import './ImageCarousel.css'

const SWIPE_PX = 40

function Figure({ image, side }) {
  return (
    <figure className={`fc2-card__figure fc2-card__figure--${side}`}>
      <img className="fc2-card__media" src={image.url} alt={image.alt || ''} loading="lazy" />
      <figcaption className="fc2-card__credit">
        <ImageCredit image={image} className="fc2-card__credit-line" />
      </figcaption>
    </figure>
  )
}

/**
 * A card side's images ({url, alt, attribution, license, sourceUrl}[] in order). None → nothing; one → a
 * plain figure; several → one image at a time with previous/next buttons (hidden on phones, where a
 * swipe does it), a counter, dots and the current image's credit. Wraps around. ←/→ act only while
 * the carousel has focus, so the session's reveal and 1/2/3 keys keep working. A new `resetKey`
 * (the card id) starts again at image 1.
 */
export default function ImageCarousel({ images, label, resetKey, side = 'front' }) {
  const list = (images ?? []).filter((i) => i?.url)
  const n = list.length
  const [state, setState] = useState({ key: resetKey, index: 0 })
  const index = state.key === resetKey ? Math.min(state.index, Math.max(n - 1, 0)) : 0
  const pointerX = useRef(null)
  const sectionRef = useRef(null)
  const next = list[(index + 1) % Math.max(n, 1)]

  useEffect(() => {
    if (n < 2 || !next?.url || typeof Image === 'undefined') return
    const pre = new Image()
    pre.src = next.url
  }, [n, next?.url])

  if (n === 0) return null
  if (n === 1) return <Figure image={list[0]} side={side} />

  const go = (k) => setState({ key: resetKey, index: (k + n) % n })
  // A clicked arrow or dot would keep focus, and Space on it would click again instead of revealing the
  // answer (StudySession ignores keys on controls). The section is not a control, and ←/→ work there.
  const pick = (k) => {
    go(k)
    sectionRef.current?.focus()
  }
  const current = list[index]

  function onKeyDown(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    e.stopPropagation()
    go(index + (e.key === 'ArrowRight' ? 1 : -1))
  }

  function onPointerUp(e) {
    const start = pointerX.current
    pointerX.current = null
    if (start == null) return
    const dx = e.clientX - start
    if (Math.abs(dx) < SWIPE_PX) return
    go(index + (dx < 0 ? 1 : -1))
  }

  return (
    <section
      ref={sectionRef}
      className={`fc2-carousel fc2-carousel--${side}`}
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div
        className="fc2-carousel__stage"
        data-testid="fc2-carousel-stage"
        onPointerDown={(e) => (pointerX.current = e.clientX)}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (pointerX.current = null)}
      >
        <div role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${n}`} className="fc2-carousel__slide">
          <img
            key={current.id ?? current.url}
            className="fc2-card__media fc2-carousel__img"
            src={current.url}
            alt={current.alt || ''}
            loading="lazy"
            draggable={false}
          />
        </div>
        <button type="button" className="fc2-carousel__arrow fc2-carousel__arrow--prev" aria-label="Previous image" onClick={() => pick(index - 1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <button type="button" className="fc2-carousel__arrow fc2-carousel__arrow--next" aria-label="Next image" onClick={() => pick(index + 1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
        <span className="fc2-carousel__counter" data-testid="fc2-carousel-counter" aria-live="polite">
          {`${index + 1} / ${n}`}
        </span>
      </div>
      <div className="fc2-carousel__dots">
        {list.map((image, k) => (
          <button
            key={image.id ?? k}
            type="button"
            className="fc2-carousel__dot"
            aria-label={`Show image ${k + 1}`}
            aria-current={k === index ? 'true' : undefined}
            onClick={() => pick(k)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="fc2-card__credit">
        <ImageCredit image={current} className="fc2-card__credit-line" />
      </div>
    </section>
  )
}
