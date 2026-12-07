import { useState } from 'react'
import ImageCredit from '../../flashcards-v2/ImageCredit'
import { sideImages } from '../../flashcards-v2/sideImages'
import ImageForm from './ImageForm'
import { removeCardImage, reorderCardImages, updateCardImage, uploadCardMedia } from './flashcardsV2AdminApi'

const MAX_IMAGES = 5
// sql/120: a new cover (image 1) bumps the card's content version, which restarts learner progress.
const COVER_WARNING = 'Changing the cover image means learners start this card again.'

const SIDES = [
  { side: 'front', label: 'Front images', hint: 'The first one is the cover image' },
  { side: 'back', label: 'Back images', hint: 'Shown with the answer' },
]

export { ImageCredit }

/** The card after an image write: versions, state and lists from the server's answer. */
function applyAnswer(card, r) {
  const isLive = r.isLive ?? card.isLive
  return {
    ...card,
    media: r.media,
    mediaVersion: r.mediaVersion ?? card.mediaVersion,
    contentVersion: r.contentVersion ?? card.contentVersion,
    qaStatus: r.qaStatus ?? card.qaStatus,
    isLive,
    isPublished: isLive,
  }
}

function moved(list, from, to) {
  const next = list.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function SideImages({ card, side, label, hint, onChange, onStale }) {
  const images = sideImages(card.media, side)
  // null | {kind: 'add'} | {kind: 'edit', image} | {kind: 'remove', image}
  const [panel, setPanel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const expectedMediaVersion = card.mediaVersion ?? 0
  const required = side === 'front' && card.isMediaRequired
  const live = !!(card.isLive ?? card.isPublished)

  async function run(action) {
    setBusy(true)
    setError(null)
    try {
      const r = (await action()) ?? {}
      setPanel(null)
      // The lists are re-read after the write; without them the owner reloads the card.
      if (!('media' in r)) onStale?.({ kind: 'stale' })
      else onChange?.(applyAnswer(card, r))
    } catch (e) {
      if (e?.kind === 'stale') onStale?.(e)
      else setError(e)
    } finally {
      setBusy(false)
    }
  }

  const add = (values) => run(() => uploadCardMedia(card.id, { ...values, side, expectedMediaVersion }))
  const edit = (image, values) => run(() => updateCardImage(card.id, image.id, { ...values, expectedMediaVersion }))
  const remove = (image) => run(() => removeCardImage(card.id, image.id, { expectedMediaVersion }))
  const move = (from, to) =>
    run(() =>
      reorderCardImages(card.id, {
        side,
        assetIds: moved(images, from, to).map((i) => i.id),
        expectedMediaVersion,
      }),
    )

  const open = (next) => {
    setError(null)
    setPanel(next)
  }

  return (
    <section aria-label={`${label} ${card.semanticKey ?? card.id}`} className="fcv2a-slot">
      <div className="fcv2a-images__head">
        <p className="fcv2a-diag__title">
          {`${label}${required ? ' (required)' : ''}`} <span className="fcv2a-muted">{`${images.length} / ${MAX_IMAGES}`}</span>
        </p>
        <span className="fcv2a-muted">{hint}</span>
      </div>

      {images.length === 0 ? (
        <p className="fcv2a-muted">{required ? 'No front image yet — this card needs one before it can be approved.' : 'No images.'}</p>
      ) : (
        <ol className="fcv2a-images">
          {images.map((image, k) => {
            const name = image.alt || `image ${k + 1}`
            return (
              <li key={image.id} className="fcv2a-images__row">
                <span className="fcv2a-images__pos">{k + 1}</span>
                <img src={image.url} alt={image.alt || ''} loading="lazy" className="fcv2a-images__thumb" />
                <div className="fcv2a-images__text">
                  <span className="fcv2a-images__alt">{image.alt || '(no alt text)'}</span>
                  <ImageCredit image={image} />
                </div>
                <div className="fcv2a-images__order">
                  <button
                    type="button"
                    className="admin-btn-issue admin-btn-issue--ghost"
                    aria-label={`Move ${name} up`}
                    title={live && k === 1 ? COVER_WARNING : undefined}
                    onClick={() => move(k, k - 1)}
                    disabled={busy || k === 0}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="admin-btn-issue admin-btn-issue--ghost"
                    aria-label={`Move ${name} down`}
                    title={live && k === 0 && images.length > 1 ? COVER_WARNING : undefined}
                    onClick={() => move(k, k + 1)}
                    disabled={busy || k === images.length - 1}
                  >
                    ↓
                  </button>
                </div>
                <button
                  type="button"
                  className="admin-btn-issue admin-btn-issue--ghost"
                  aria-label={`Edit ${name}`}
                  onClick={() => open({ kind: 'edit', image })}
                  disabled={busy}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="admin-btn-issue admin-btn-issue--danger"
                  aria-label={`Remove ${name}`}
                  onClick={() => open({ kind: 'remove', image })}
                  disabled={busy}
                >
                  Remove
                </button>
              </li>
            )
          })}
        </ol>
      )}

      {!panel && images.length < MAX_IMAGES && (
        <div className="fcv2a-row">
          <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => open({ kind: 'add' })} disabled={busy}>
            {`Add ${side} image`}
          </button>
        </div>
      )}

      {panel?.kind === 'remove' && (
        <div className="fcv2a-media__confirm" role="group" aria-label={`Confirm removing ${panel.image.alt || 'this image'}`}>
          {required && images.length === 1 && (
            <p className="fcv2a-text-warn">Without a front image this card goes back to Needs attention and is taken off live.</p>
          )}
          {live && images[0]?.id === panel.image.id && <p className="fcv2a-text-warn">{COVER_WARNING}</p>}
          <div className="fcv2a-row">
            <button type="button" className="admin-btn-issue admin-btn-issue--danger" onClick={() => remove(panel.image)} disabled={busy}>
              {busy ? 'Removing…' : 'Confirm remove'}
            </button>
            <button type="button" className="admin-btn-issue admin-btn-issue--ghost" onClick={() => setPanel(null)} disabled={busy}>
              Keep image
            </button>
          </div>
        </div>
      )}

      {panel?.kind === 'add' && <ImageForm side={side} busy={busy} onSubmit={add} onCancel={() => setPanel(null)} />}
      {panel?.kind === 'edit' && (
        <ImageForm
          key={panel.image.id}
          side={side}
          busy={busy}
          withFile={false}
          initial={panel.image}
          onSubmit={(values) => edit(panel.image, values)}
          onCancel={() => setPanel(null)}
        />
      )}

      {error && (
        <div role="alert" className="admin-alert">
          {`${error.message || 'The image could not be saved.'}${error.code ? ` (${error.code})` : ''}`}
        </div>
      )}
    </section>
  )
}

/**
 * Front and back images of one card (backend flashcardsV2MediaRoutes.ts, sql/120): per side an ordered
 * list of up to 5 images with move up/down, Edit (text only) and Remove, and Add while there is room.
 * Every write sends the card's mediaVersion; on success onChange gets the card with the server's lists,
 * versions and state applied (no refetch needed).
 *
 * card: AdminCardDto (mediaVersion; media = {frontImages, backImages, ...} | null); onChange(nextCard);
 * onStale(error) on a 409 MEDIA_STALE_VERSION, or when the answer came back without the lists — the
 * owner refetches the card and says so ("This card changed — reloaded").
 */
export default function CardImagesControl({ card, onChange, onStale }) {
  return (
    <section aria-label={`Images ${card.semanticKey ?? card.id}`} className="fcv2a-media">
      <p className="fcv2a-diag__title">Images</p>
      <div className="fcv2a-slots">
        {SIDES.map(({ side, label, hint }) => (
          <SideImages key={side} card={card} side={side} label={label} hint={hint} onChange={onChange} onStale={onStale} />
        ))}
      </div>
    </section>
  )
}
