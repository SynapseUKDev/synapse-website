import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import PsaCasePanel from '../../src/dashboard/psa/shell/PsaCasePanel.jsx'
import { PWS, REV, REVIEW, SBA } from './fixtures'

const api = vi.hoisted(() => ({
  getQuestion: vi.fn(),
  scoreAnswer: vi.fn(),
  markChecked: vi.fn(),
  undoCheck: vi.fn(),
  reportProblem: vi.fn(),
  listComments: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  vocabularyProducts: vi.fn(),
  vocabularyChoices: vi.fn(),
}))
vi.mock('../../src/dashboard/psa-review/psaReviewApi', () => api)

import PsaReviewQuestion from '../../src/dashboard/psa-review/PsaReviewQuestion.jsx'

const SAVED = {
  id: 'c1',
  quote: 'case text',
  start_offset: 8,
  end_offset: 17,
  block_id: 'case:1',
  comment_text: 'Too vague.',
  status: 'pending',
}

async function open(question = SBA) {
  api.getQuestion.mockResolvedValue(question)
  const view = render(
    <MemoryRouter initialEntries={['/dashboard/psa-review/v1']}>
      <Routes>
        <Route element={<Outlet context={{ user: { username: 'rev' } }} />}>
          <Route path="/dashboard/psa-review/:versionId" element={<PsaReviewQuestion />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
  await screen.findByRole('heading', { name: 'Your comments' })
  await waitFor(() => expect(api.listComments).toHaveBeenCalled())
  return view
}
const blocks = (root) => [...root.querySelectorAll('[data-review-block]')].map((b) => b.dataset.reviewBlock)
const marked = (root) => [...root.querySelectorAll('mark')].map((m) => m.textContent)

/** Selects part of the text of an element, as a mouse would. */
function select(element, from, to) {
  const range = document.createRange()
  range.setStart(element.firstChild, from)
  range.setEnd(element.firstChild, to)
  range.getBoundingClientRect = () => ({ top: 10, bottom: 20, left: 10, width: 50, height: 10 })
  const selection = window.getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
  fireEvent.mouseUp(document)
}
const write = (text) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
}

beforeEach(() => {
  vi.resetAllMocks()
  window.getSelection().removeAllRanges()
  api.listComments.mockResolvedValue({ comments: [] })
  api.scoreAnswer.mockResolvedValue(REVIEW)
  api.vocabularyChoices.mockResolvedValue({ items: [] })
  api.vocabularyProducts.mockResolvedValue({ items: [] })
})

describe('highlight comments on a PSA question', () => {
  it('saves a comment with the selected text and marks it', async () => {
    api.addComment.mockResolvedValue({ comment: SAVED })
    const { container } = await open()
    select(screen.getByText('Fixture case text.'), 8, 17)
    write('Too vague.')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Review comment' })).toBeNull())
    expect(api.addComment).toHaveBeenCalledWith('v1', {
      quote: 'case text',
      start_offset: 8,
      end_offset: 17,
      block_id: 'case:1',
      comment_text: 'Too vague.',
    })
    expect(marked(container)).toEqual(['case text'])
    expect(screen.getByText('Waiting for an admin')).toBeInTheDocument()
  })

  it('shows saved comments again, and they can be opened and deleted', async () => {
    api.listComments.mockResolvedValue({ comments: [SAVED] })
    api.deleteComment.mockResolvedValue(null)
    const { container } = await open()
    await waitFor(() => expect(marked(container)).toEqual(['case text']))
    fireEvent.click(container.querySelector('mark'))
    const dialog = screen.getByRole('dialog', { name: 'Review comment' })
    expect(within(dialog).getByText('Too vague.')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(marked(container)).toEqual([]))
    expect(api.deleteComment).toHaveBeenCalledWith('c1')
    expect(screen.queryByText('Too vague.')).toBeNull()
  })

  it('does not mark the wrong words after an edit, but still lists the comment', async () => {
    api.listComments.mockResolvedValue({ comments: [{ ...SAVED, quote: 'older words', status: 'complete' }] })
    const { container } = await open()
    expect(await screen.findByText('Too vague.')).toBeInTheDocument()
    expect(screen.getByText('Dealt with')).toBeInTheDocument()
    expect(marked(container)).toEqual([])
  })

  it('a comment on the whole question needs no selection', async () => {
    api.addComment.mockResolvedValue({ comment: { ...SAVED, quote: null, start_offset: null, end_offset: null, block_id: null } })
    await open()
    const button = screen.getByRole('button', { name: 'Comment on the whole question' })
    fireEvent.click(button)
    screen.getByRole('button', { name: 'Close' }).focus()
    fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Review comment' })).toBeNull()
    fireEvent.click(button)
    write('Too vague.')
    expect(await screen.findByText('Too vague.')).toBeInTheDocument()
    expect(api.addComment.mock.calls[0][1]).toMatchObject({ quote: '', comment_text: 'Too vague.' })
    expect(button).toHaveFocus()
  })

  it('keeps the text when saving fails, and says so when the question is no longer under review', async () => {
    api.addComment.mockRejectedValueOnce(new Error('offline'))
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Comment on the whole question' }))
    write('Too vague.')
    expect(await screen.findByText('Your comment was not saved. Try again.')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('Too vague.')
    api.addComment.mockRejectedValueOnce(Object.assign(new Error(), { code: 'NOT_UNDER_REVIEW' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('This question is no longer under review.')).toBeInTheDocument()
  })

  it('names the parts of each question type, and the feedback when it changes', async () => {
    const { container, unmount } = await open()
    expect(blocks(container)).toEqual(['case:1', 'task', 'options'])
    fireEvent.click(screen.getByRole('radio', { name: /Bravo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }))
    await screen.findByRole('region', { name: 'Question review' })
    expect(blocks(container)).toEqual(expect.arrayContaining(['feedback:detailed', 'feedback:options', 'feedback:scheme']))
    select(screen.getByText('Detailed text.'), 0, 8)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quick' }))
    expect(screen.getByText('Quick text.')).toBeInTheDocument()
    expect(blocks(container)).toContain('feedback:quick')
    unmount()
    const rev = await open(REV)
    expect(blocks(rev.container)).toEqual(['case:1', 'task:A', 'task:B', 'chart'])
    rev.unmount()
    expect(blocks((await open(PWS)).container)).toEqual(['case:1', 'task'])
  })

  it('adds nothing to the learner page', () => {
    const { container } = render(<PsaCasePanel caseData={SBA.candidate_content.case} />)
    expect(screen.getByText('Fixture case text.')).toBeInTheDocument()
    expect(blocks(container)).toEqual([])
  })
})
