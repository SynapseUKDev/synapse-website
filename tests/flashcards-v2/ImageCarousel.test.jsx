import React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import ImageCarousel from '../../src/dashboard/flashcards-v2/ImageCarousel'
import StudyCard from '../../src/dashboard/flashcards-v2/StudyCard'
import { sideImages } from '../../src/dashboard/flashcards-v2/sideImages'
import { card } from './fetchMock'

const img = (n, extra = {}) => ({
  id: `i${n}`,
  url: `https://cdn.test/${n}.png`,
  alt: `Image ${n} alt`,
  attribution: `Credit ${n}`,
  license: null,
  sourceUrl: null,
  position: n,
  ...extra,
})
const three = [img(1), img(2), img(3)]

const counter = () => screen.getByTestId('fc2-carousel-counter').textContent
const shownImages = () => screen.getAllByRole('img').filter((el) => el.tagName === 'IMG')

describe('ImageCarousel', () => {
  test('renders nothing for no images', () => {
    const { container } = render(<ImageCarousel images={[]} label="Question images" resetKey="c1" />)
    expect(container).toBeEmptyDOMElement()
  })

  test('one image: a plain figure, no carousel controls', () => {
    render(<ImageCarousel images={[img(1)]} label="Question images" resetKey="c1" />)
    expect(screen.getByAltText('Image 1 alt')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Question images' })).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('Credit 1')).toBeInTheDocument()
  })

  test('several images: one shown at a time with a counter and its own credit', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    const region = screen.getByRole('region', { name: 'Question images' })
    expect(region).toHaveAttribute('aria-roledescription', 'carousel')
    expect(shownImages()).toHaveLength(1)
    expect(screen.getByAltText('Image 1 alt')).toBeInTheDocument()
    expect(counter()).toBe('1 / 3')
    expect(screen.getByText('Credit 1')).toBeInTheDocument()
    expect(screen.queryByText('Credit 2')).toBeNull()
    expect(within(region).getByRole('group', { name: '1 of 3' })).toHaveAttribute('aria-roledescription', 'slide')
  })

  test('next and previous wrap around', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    expect(counter()).toBe('2 / 3')
    expect(screen.getByAltText('Image 2 alt')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }))
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }))
    expect(counter()).toBe('3 / 3')
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    expect(counter()).toBe('1 / 3')
  })

  test('dots pick an image and mark the current one', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Show image 3' }))
    expect(counter()).toBe('3 / 3')
    expect(screen.getByRole('button', { name: 'Show image 3' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'Show image 1' })).not.toHaveAttribute('aria-current', 'true')
  })

  test('arrow keys move it only while it has focus', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(counter()).toBe('1 / 3')
    const region = screen.getByRole('region', { name: 'Question images' })
    fireEvent.keyDown(region, { key: 'ArrowRight' })
    expect(counter()).toBe('2 / 3')
    fireEvent.keyDown(region, { key: 'ArrowLeft' })
    fireEvent.keyDown(region, { key: 'ArrowLeft' })
    expect(counter()).toBe('3 / 3')
  })

  test('other keys pass through (rating 1/2/3, reveal)', () => {
    let seen = null
    const onKey = (e) => (seen = e.key)
    window.addEventListener('keydown', onKey)
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    fireEvent.keyDown(screen.getByRole('region', { name: 'Question images' }), { key: '2' })
    window.removeEventListener('keydown', onKey)
    expect(seen).toBe('2')
  })

  test('clicking an arrow or a dot leaves focus on the carousel, so Space still reveals', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    const region = screen.getByRole('region', { name: 'Question images' })
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }))
    expect(document.activeElement).toBe(region)
    fireEvent.click(screen.getByRole('button', { name: 'Show image 3' }))
    expect(document.activeElement).toBe(region)
  })

  test('a new card starts at image 1, even when the old index is out of range', () => {
    const { rerender } = render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Show image 3' }))
    rerender(<ImageCarousel images={[img(7), img(8)]} label="Question images" resetKey="c2" />)
    expect(counter()).toBe('1 / 2')
    expect(screen.getByAltText('Image 7 alt')).toBeInTheDocument()
  })

  test('swipe left goes to the next image, a small move does not', () => {
    render(<ImageCarousel images={three} label="Question images" resetKey="c1" />)
    const stage = screen.getByTestId('fc2-carousel-stage')
    fireEvent.pointerDown(stage, { clientX: 200, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 190, pointerId: 1 })
    expect(counter()).toBe('1 / 3')
    fireEvent.pointerDown(stage, { clientX: 200, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 100, pointerId: 1 })
    expect(counter()).toBe('2 / 3')
    fireEvent.pointerDown(stage, { clientX: 100, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 200, pointerId: 1 })
    expect(counter()).toBe('1 / 3')
  })
})

describe('StudyCard images', () => {
  test('sideImages prefers the lists and falls back to the cover of an older backend', () => {
    expect(sideImages({ front: img(1), frontImages: three }, 'front')).toEqual(three)
    expect(sideImages({ front: img(1), back: null }, 'front')).toEqual([img(1)])
    expect(sideImages({ front: img(1), back: null }, 'back')).toEqual([])
    expect(sideImages(null, 'front')).toEqual([])
  })

  test('front carousel on the question; back images only once revealed', () => {
    const c = card('a', { media: { front: img(1), back: img(9), frontImages: three, backImages: [img(9)] } })
    const { rerender } = render(<StudyCard card={c} revealed={false} />)
    expect(screen.getByRole('region', { name: 'Question images' })).toBeInTheDocument()
    expect(screen.queryByAltText('Image 9 alt')).toBeNull()
    rerender(<StudyCard card={c} revealed />)
    expect(screen.getByAltText('Image 9 alt')).toBeInTheDocument()
  })
})
