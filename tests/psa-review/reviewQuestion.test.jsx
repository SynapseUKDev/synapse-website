import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { REVIEW, SBA } from './fixtures'

const api = vi.hoisted(() => ({
  getQuestion: vi.fn(),
  scoreAnswer: vi.fn(),
  markChecked: vi.fn(),
  undoCheck: vi.fn(),
  reportProblem: vi.fn(),
  listComments: vi.fn(),
}))
vi.mock('../../src/dashboard/psa-review/psaReviewApi', () => api)

import PsaReviewQuestion from '../../src/dashboard/psa-review/PsaReviewQuestion.jsx'

const failWith = (code) => Object.assign(new Error(code), { code })

function Address() {
  const l = useLocation()
  return <output data-testid="address">{l.pathname + l.search}</output>
}

function open(path = '/dashboard/psa-review/v1?state=to_do') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Address />
      <Routes>
        <Route element={<Outlet context={{ user: { username: 'rev' } }} />}>
          <Route path="/dashboard/psa-review/:versionId" element={<PsaReviewQuestion />} />
          <Route path="/dashboard/psa-review" element={<p>List page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}
const click = (name) => fireEvent.click(screen.getByRole('button', { name }))
async function answer() {
  await screen.findByText('Which fixture option is best?')
  fireEvent.click(screen.getByRole('radio', { name: /Bravo/ }))
  click('Submit answer')
}

beforeEach(() => {
  vi.resetAllMocks()
  api.getQuestion.mockResolvedValue(SBA)
  api.scoreAnswer.mockResolvedValue(REVIEW)
  api.markChecked.mockResolvedValue({ checked: true })
  api.undoCheck.mockResolvedValue({ checked: false })
  api.listComments.mockResolvedValue({ comments: [] })
  api.reportProblem.mockResolvedValue({ report_id: 'r', status: 'open' })
})

describe('reviewer question page', () => {
  it('shows the question with a banner, Report, and Previous and Next, but no answer', async () => {
    open()
    expect(await screen.findByText('Fixture case text.')).toBeInTheDocument()
    expect(screen.getByText("Under review. Learners can't see this question.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Report a problem/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous question' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next question' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: /Flag/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'No problems' })).toBeNull()
    expect(api.getQuestion.mock.calls[0].slice(0, 2)).toEqual(['v1', { state: 'to_do' }])
  })

  it('asks for a complete answer before sending it', async () => {
    open()
    await screen.findByText('Fixture case text.')
    click('Submit answer')
    expect(screen.getByRole('alert')).toHaveTextContent('Complete your answer')
    expect(api.scoreAnswer).not.toHaveBeenCalled()
  })

  it('after marking shows the key, feedback and mark scheme, and moves the focus there', async () => {
    open()
    await answer()
    const region = await screen.findByRole('region', { name: 'Question review' })
    expect(region).toHaveFocus()
    for (const text of ['Correct: 2 of 2 marks', 'Detailed text.', 'Alpha feedback.', 'Correct answer: Bravo (2 marks).'])
      expect(within(region).getByText(text)).toBeInTheDocument()
    expect(within(region).queryByRole('button', { name: 'Discussion' })).toBeNull()
    expect(api.scoreAnswer).toHaveBeenCalledWith('v1', { response: { option_id: 'b' }, editRevision: 3 })
  })

  it('No problems checks the question and opens the next one in the same list', async () => {
    open()
    await answer()
    fireEvent.click(await screen.findByRole('button', { name: 'No problems' }))
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/dashboard/psa-review/v2?state=to_do'))
    expect(api.markChecked).toHaveBeenCalledWith('v1', 3)
    expect(await screen.findByRole('button', { name: 'Submit answer' })).toBeInTheDocument()
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
  })

  it('the last question stays open, and its check can be undone', async () => {
    api.getQuestion.mockResolvedValue({ ...SBA, next_id: null })
    open()
    await answer()
    fireEvent.click(await screen.findByRole('button', { name: 'No problems' }))
    expect(await screen.findByText(/last question in this list/)).toBeInTheDocument()
    expect(screen.getByText('Checked by you')).toBeInTheDocument()
    click('Undo check')
    expect(await screen.findByText('To do')).toBeInTheDocument()
  })

  it('Try again unlocks the answer', async () => {
    open()
    await answer()
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(screen.queryByRole('region', { name: 'Question review' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: /Alpha/ })).toBeEnabled()
  })

  it('sends a report with the revision that was read', async () => {
    open()
    await answer()
    fireEvent.click(await screen.findByRole('button', { name: 'Report' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Poor feedback or explanation' }))
    click('Send report')
    expect(await screen.findByText(/Your report has been sent/)).toBeInTheDocument()
    expect(api.reportProblem).toHaveBeenCalledWith('v1', { reason: 'poor_feedback', details: undefined, editRevision: 3 })
    expect(screen.getByText('Reported by you')).toBeInTheDocument()
  })

  it('says when no rule covers the answer, and still shows the key', async () => {
    api.scoreAnswer.mockResolvedValue({
      ...REVIEW,
      state: 'pending_review',
      outcome: null,
      status_text: 'No rule for this answer',
      no_rule_for_answer: true,
      field_outcomes: [{ field: 'route', label: 'Route', outcome: 'not_judged', explanation: 'Route feedback.' }],
    })
    open()
    await answer()
    expect(
      await screen.findByText(/The mark scheme has no rule for this answer\. If it is a reasonable answer, please report it\./)
    ).toBeInTheDocument()
    expect(screen.getByText('Best answer:').parentElement).toHaveTextContent('Bravo')
    expect(screen.getByText('Route: not judged.')).toBeInTheDocument()
    expect(screen.queryByText(/Awaiting marking/)).toBeNull()
  })

  it.each(['marking', 'checking'])('says when the question changed before %s, and Reload starts again', async (when) => {
    if (when === 'marking') api.scoreAnswer.mockRejectedValue(failWith('REVIEW_ITEM_CHANGED'))
    else api.markChecked.mockRejectedValue(failWith('REVIEW_ITEM_CHANGED'))
    open()
    await answer()
    if (when === 'checking') fireEvent.click(await screen.findByRole('button', { name: 'No problems' }))
    const message = (await screen.findByText('This question was edited while you were reading it.')).parentElement
    expect(message).toHaveFocus()
    api.getQuestion.mockResolvedValue({ ...SBA, edit_revision: 4 })
    click('Reload')
    await waitFor(() => expect(api.getQuestion).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByText(/was edited/)).toBeNull())
    api.scoreAnswer.mockResolvedValue(REVIEW)
    await answer()
    expect(api.scoreAnswer).toHaveBeenLastCalledWith('v1', { response: { option_id: 'b' }, editRevision: 4 })
  })

  it('says when the question is no longer under review, with a link back', async () => {
    api.getQuestion.mockRejectedValue(failWith('NOT_UNDER_REVIEW'))
    open()
    expect(await screen.findByText('This question is no longer under review.')).toHaveFocus()
    fireEvent.click(screen.getByRole('link', { name: 'Back to PSA review' }))
    expect(screen.getByText('List page')).toBeInTheDocument()
  })
})
