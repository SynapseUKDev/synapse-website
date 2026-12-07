import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import CardImagesControl from '../../src/dashboard/admin/flashcards-v2/CardImagesControl'
import ImageForm from '../../src/dashboard/admin/flashcards-v2/ImageForm'
import { validateImageForm } from '../../src/dashboard/admin/flashcards-v2/imageRules'
import { mockFetch } from './fetchMock'
import { CARDS_PATH, adminCard, image } from './adminFixtures'

const MEDIA_PATH = `${CARDS_PATH}/c1/media`
const pngFile = (name = 'ecg.png', size) => {
  const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, { type: 'image/png' })
  if (size) Object.defineProperty(file, 'size', { value: size })
  return file
}

const mediaCard = (extra = {}) =>
  adminCard('c1', 'gout:xray', {
    cardType: 'media',
    contentVersion: 4,
    qaStatus: 'media_pending',
    isMediaRequired: true,
    mediaRequirement: 'AP foot X-ray showing erosions',
    ...extra,
  })

function fill(form, { file = pngFile(), alt = 'AP radiograph of the right foot', attribution, license, sourceUrl } = {}) {
  fireEvent.change(within(form).getByLabelText(/image file/), { target: { files: file ? [file] : [] } })
  fireEvent.change(within(form).getByLabelText('Alt text'), { target: { value: alt } })
  if (attribution !== undefined) fireEvent.change(within(form).getByLabelText(/Attribution/), { target: { value: attribution } })
  if (license !== undefined) fireEvent.change(within(form).getByLabelText(/Licence/), { target: { value: license } })
  if (sourceUrl !== undefined) fireEvent.change(within(form).getByLabelText(/Source URL/), { target: { value: sourceUrl } })
}

afterEach(() => vi.restoreAllMocks())

describe('ImageForm', () => {
  test('alt help text; nothing is submitted until file, alt and source URL are valid', () => {
    const onSubmit = vi.fn()
    render(<ImageForm side="front" onSubmit={onSubmit} />)
    const form = screen.getByRole('form', { name: 'Front image form' })
    expect(within(form).getByLabelText('Alt text')).toHaveAccessibleDescription('Describe the image without naming the diagnosis')

    fireEvent.click(within(form).getByRole('button', { name: 'Upload front image' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Choose an image file.')
    expect(within(form).getByRole('alert')).toHaveTextContent('Alt text is required.')

    fill(form, { alt: '   ', sourceUrl: 'ftp://x.org/a.png' })
    fireEvent.click(within(form).getByRole('button', { name: 'Upload front image' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Alt text is required.')
    expect(within(form).getByRole('alert')).toHaveTextContent('Source URL must start with http:// or https://.')
    expect(onSubmit).not.toHaveBeenCalled()

    fill(form, { alt: ' An ECG ', attribution: ' Wikimedia ', license: 'CC BY 4.0', sourceUrl: 'https://x.org/a.png' })
    fireEvent.click(within(form).getByRole('button', { name: 'Upload front image' }))
    expect(onSubmit).toHaveBeenCalledWith({
      file: expect.any(File),
      alt: 'An ECG',
      attribution: 'Wikimedia',
      license: 'CC BY 4.0',
      sourceUrl: 'https://x.org/a.png',
    })
  })

  test('a file over the size limit is refused before upload, in the textbook upload wording', () => {
    const onSubmit = vi.fn()
    render(<ImageForm side="back" onSubmit={onSubmit} />)
    const form = screen.getByRole('form', { name: 'Back image form' })
    fill(form, { file: pngFile('huge.png', 9 * 1024 * 1024) })
    fireEvent.click(within(form).getByRole('button', { name: 'Upload back image' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('huge.png is larger than 8 MB. Resize or compress it and try again.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  test('validateImageForm length and type rules', () => {
    const file = pngFile()
    expect(validateImageForm({ file, alt: 'ok' })).toEqual([])
    expect(validateImageForm({ file, alt: 'a'.repeat(301) })).toEqual(['Alt text must be at most 300 characters.'])
    expect(validateImageForm({ file, alt: 'ok', attribution: 'a'.repeat(301), license: 'l'.repeat(101) })).toEqual([
      'Attribution must be at most 300 characters.',
      'Licence must be at most 100 characters.',
    ])
    expect(validateImageForm({ file: new File(['x'], 'a.gif', { type: 'image/gif' }), alt: 'ok' })).toEqual(['a.gif is not a PNG, JPEG or WebP image.'])
  })
})

describe('ImageForm without a file (edit)', () => {
  test('no file input; validates the text only; button says Save', () => {
    const onSubmit = vi.fn()
    render(<ImageForm side="front" withFile={false} initial={{ alt: 'Old alt', attribution: 'Dr A' }} onSubmit={onSubmit} />)
    const form = screen.getByRole('form', { name: 'Front image form' })
    expect(within(form).queryByLabelText(/image file/)).toBeNull()
    expect(within(form).getByLabelText('Alt text')).toHaveValue('Old alt')
    fireEvent.change(within(form).getByLabelText('Alt text'), { target: { value: ' New alt ' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save front image' }))
    expect(onSubmit).toHaveBeenCalledWith({ file: null, alt: 'New alt', attribution: 'Dr A', license: '', sourceUrl: '' })
  })

  test('validateImageForm skips the file when requireFile is false', () => {
    expect(validateImageForm({ alt: 'ok', requireFile: false })).toEqual([])
    expect(validateImageForm({ alt: 'ok' })).toEqual(['Choose an image file.'])
  })
})

const img = (n, extra = {}) => image({ id: `m${n}`, url: `https://cdn.example/${n}.png`, alt: `Image ${n}`, position: n, ...extra })
const withImages = (front, back = [], extra = {}) =>
  mediaCard({
    mediaVersion: 7,
    media: { front: front[0] ?? null, back: back[0] ?? null, frontImages: front, backImages: back },
    ...extra,
  })
/** The server's answer to an image write: versions, state and the re-read lists. */
const answer = (front, back = [], extra = {}) => ({
  cardId: 'c1',
  mediaVersion: 8,
  contentVersion: 5,
  qaStatus: 'validated',
  isLive: false,
  media: front.length || back.length ? { front: front[0] ?? null, back: back[0] ?? null, frontImages: front, backImages: back } : null,
  ...extra,
})

describe('CardImagesControl', () => {
  test('each side lists its images in order with a count out of 5', () => {
    render(<CardImagesControl card={withImages([img(1), img(2), img(3)], [img(9)])} />)
    const front = screen.getByRole('region', { name: 'Front images gout:xray' })
    expect(front).toHaveTextContent('3 / 5')
    const rows = within(front).getAllByRole('listitem')
    expect(rows.map((r) => within(r).getByRole('img').getAttribute('alt'))).toEqual(['Image 1', 'Image 2', 'Image 3'])
    expect(within(rows[0]).getByRole('button', { name: 'Move Image 1 up' })).toBeDisabled()
    expect(within(rows[2]).getByRole('button', { name: 'Move Image 3 down' })).toBeDisabled()
    expect(within(rows[1]).getByRole('button', { name: 'Move Image 2 up' })).toBeEnabled()
    expect(screen.getByRole('region', { name: 'Back images gout:xray' })).toHaveTextContent('1 / 5')
    expect(screen.queryByRole('button', { name: /Replace/ })).toBeNull()
  })

  test('Move down sends the whole new order with expectedMediaVersion, then applies the answer', async () => {
    const m = mockFetch(() => [200, answer([img(2), img(1), img(3)])])
    const onChange = vi.fn()
    render(<CardImagesControl card={withImages([img(1), img(2), img(3)])} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Move Image 1 down' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(m.calls[0].method).toBe('PUT')
    expect(m.calls[0].url.pathname).toBe(`${MEDIA_PATH}/order`)
    expect(m.calls[0].body).toEqual({ expectedMediaVersion: 7, side: 'front', assetIds: ['m2', 'm1', 'm3'] })
    expect(onChange.mock.calls[0][0]).toMatchObject({ mediaVersion: 8, contentVersion: 5, media: { frontImages: [{ id: 'm2' }, { id: 'm1' }, { id: 'm3' }] } })
  })

  test('adding appends with expectedMediaVersion; the Add button is gone at 5 images', async () => {
    const m = mockFetch(() => [201, { ...answer([img(1), img(2)]), side: 'front', asset: { id: 'm2' } }])
    const onChange = vi.fn()
    const { rerender } = render(<CardImagesControl card={withImages([img(1)])} onChange={onChange} />)
    const front = screen.getByRole('region', { name: 'Front images gout:xray' })
    fireEvent.click(within(front).getByRole('button', { name: 'Add front image' }))
    fill(within(front).getByRole('form'), { alt: 'Second view', attribution: 'Radiopaedia' })
    fireEvent.click(within(front).getByRole('button', { name: 'Upload front image' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    const form = m.calls[0].init.body
    expect(m.calls[0].url.pathname).toBe(MEDIA_PATH)
    expect(form.get('expectedMediaVersion')).toBe('7')
    expect(form.get('side')).toBe('front')
    expect(form.get('alt')).toBe('Second view')
    expect(onChange.mock.calls[0][0].media.frontImages).toHaveLength(2)

    rerender(<CardImagesControl card={withImages([img(1), img(2), img(3), img(4), img(5)])} onChange={onChange} />)
    const full = screen.getByRole('region', { name: 'Front images gout:xray' })
    expect(full).toHaveTextContent('5 / 5')
    expect(within(full).queryByRole('button', { name: 'Add front image' })).toBeNull()
  })

  test('Edit changes the text only (PATCH, no file)', async () => {
    const m = mockFetch(() => [200, answer([img(1, { alt: 'Renamed' })])])
    const onChange = vi.fn()
    render(<CardImagesControl card={withImages([img(1)])} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Image 1' }))
    const form = screen.getByRole('form', { name: 'Front image form' })
    expect(within(form).queryByLabelText(/image file/)).toBeNull()
    fireEvent.change(within(form).getByLabelText('Alt text'), { target: { value: 'Renamed' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save front image' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(m.calls[0].method).toBe('PATCH')
    expect(m.calls[0].url.pathname).toBe(`${MEDIA_PATH}/m1`)
    expect(m.calls[0].body).toMatchObject({ expectedMediaVersion: 7, alt: 'Renamed' })
  })

  test('removing the only front image of a required-image card warns; the answer takes it off live', async () => {
    const m = mockFetch(() => [200, answer([], [], { qaStatus: 'media_pending', isLive: false })])
    const onChange = vi.fn()
    render(<CardImagesControl card={withImages([img(1)], [], { qaStatus: 'validated', isLive: true, isPublished: true })} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Image 1' }))
    expect(screen.getByRole('group', { name: 'Confirm removing Image 1' })).toHaveTextContent(/goes back to Needs attention/)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm remove' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(m.calls[0].method).toBe('DELETE')
    expect(m.calls[0].url.pathname).toBe(`${MEDIA_PATH}/m1`)
    expect(m.calls[0].body).toEqual({ expectedMediaVersion: 7 })
    expect(onChange.mock.calls[0][0]).toMatchObject({ media: null, qaStatus: 'media_pending', isLive: false, isPublished: false })
  })

  test('on a live card, changing the cover warns that learners start this card again', () => {
    render(<CardImagesControl card={withImages([img(1), img(2), img(3)], [], { qaStatus: 'validated', isLive: true, isPublished: true })} />)
    const RESTART = /learners start this card again/
    expect(screen.getByRole('button', { name: 'Move Image 1 down' })).toHaveAttribute('title', expect.stringMatching(RESTART))
    expect(screen.getByRole('button', { name: 'Move Image 2 up' })).toHaveAttribute('title', expect.stringMatching(RESTART))
    expect(screen.getByRole('button', { name: 'Move Image 2 down' })).not.toHaveAttribute('title')
    fireEvent.click(screen.getByRole('button', { name: 'Remove Image 1' }))
    expect(screen.getByRole('group', { name: 'Confirm removing Image 1' })).toHaveTextContent(RESTART)
    fireEvent.click(screen.getByRole('button', { name: 'Keep image' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Image 2' }))
    expect(screen.getByRole('group', { name: 'Confirm removing Image 2' })).not.toHaveTextContent(RESTART)
  })

  test('no cover warning on a card that is not live', () => {
    render(<CardImagesControl card={withImages([img(1), img(2)])} />)
    expect(screen.getByRole('button', { name: 'Move Image 1 down' })).not.toHaveAttribute('title')
  })

  test('no warning when another front image is left', () => {
    render(<CardImagesControl card={withImages([img(1), img(2)])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Image 1' }))
    expect(screen.getByRole('group', { name: 'Confirm removing Image 1' })).not.toHaveTextContent(/Needs attention/)
  })

  test('a 409 MEDIA_STALE_VERSION goes to onStale; an answer without lists reloads too; other errors show their code', async () => {
    mockFetch(() => [409, { error: 'changed', code: 'MEDIA_STALE_VERSION', details: { mediaVersion: 9 } }])
    const onStale = vi.fn()
    const onChange = vi.fn()
    render(<CardImagesControl card={withImages([img(1), img(2)])} onStale={onStale} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Move Image 1 down' }))
    await waitFor(() => expect(onStale).toHaveBeenCalledTimes(1))
    expect(onStale.mock.calls[0][0]).toMatchObject({ kind: 'stale', details: { mediaVersion: 9 } })

    const { media, ...noLists } = answer([img(2), img(1)])
    void media
    mockFetch(() => [200, noLists])
    fireEvent.click(screen.getByRole('button', { name: 'Move Image 1 down' }))
    await waitFor(() => expect(onStale).toHaveBeenCalledTimes(2))
    expect(onChange).not.toHaveBeenCalled()

    mockFetch(() => [404, { error: 'gone', code: 'MEDIA_ASSET_NOT_FOUND' }])
    fireEvent.click(screen.getByRole('button', { name: 'Move Image 1 down' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That image was already removed; reload. (MEDIA_ASSET_NOT_FOUND)')
  })
})
