import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, test, vi } from 'vitest'
import FlashcardsV2 from '../../src/dashboard/osce/FlashcardsV2'
import { track } from '../../src/usage/client.js'
import { EVENTS } from '../../src/usage/catalog.js'
import { card, mockFetch } from './fetchMock'

vi.mock('../../src/usage/client.js', () => ({ track: vi.fn() }))

const ADMIN = { id: 'u1', capabilities: { can_manage_osce: true } }
const LEARNER = { id: 'u2', capabilities: {} }

const TOPICS = {
  specialties: [
    {
      id: 's1',
      name: 'Rheumatology',
      topics: [
        { id: 't1', name: 'Gout', liveCount: 3, approvedCount: 2 },
        { id: 't2', name: 'Lupus', liveCount: 1, approvedCount: 0 },
      ],
    },
  ],
}

/** What a learner gets: only live cards, as cardCount. */
const LEARNER_TOPICS = {
  specialties: [
    {
      id: 's1',
      name: 'Rheumatology',
      topics: [
        { id: 't1', name: 'Gout', cardCount: 3 },
        { id: 't2', name: 'Lupus', cardCount: 1 },
      ],
    },
  ],
}

function renderPage(user) {
  return render(
    <MemoryRouter initialEntries={['/fc']}>
      <Routes>
        <Route element={<Outlet context={{ user }} />}>
          <Route path="/fc" element={<FlashcardsV2 />} />
          <Route path="/dashboard/question-bank" element={<div>QUESTION BANK HOME</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

/** Default API: topics + stats; per-test overrides by pathname. */
function api(overrides = {}) {
  return mockFetch((url, init, call) => {
    const h = overrides[url.pathname]
    if (h) return h(url, call)
    if (url.pathname === '/flashcards/v2/topics') return [200, url.searchParams.has('preview') ? TOPICS : LEARNER_TOPICS]
    if (url.pathname === '/flashcards/v2/srs/stats') return [200, { due_count: 1, seen_count: 1, next_due_at: null }]
    return [404, { error: 'unmocked', code: 'NOT_FOUND' }]
  })
}

async function selectGout() {
  fireEvent.click(await screen.findByRole('button', { name: /Rheumatology/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: /Gout/ }))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('access', () => {
  test('a learner who gets 403 sees the coming-soon message, not an empty deck', async () => {
    const m = api({ '/flashcards/v2/topics': () => [403, { error: 'Forbidden', code: 'FORBIDDEN' }] })
    renderPage(LEARNER)
    expect(await screen.findByText(/new flashcards are coming soon/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Start/ })).toBeNull()
    expect(m.callsTo('/flashcards/v2/topics')[0].url.searchParams.has('preview')).toBe(false)
  })

  test('admins call with preview=1 and see Live / Approved counts; learners see card counts', async () => {
    const m = api()
    const { unmount } = renderPage(ADMIN)
    fireEvent.click(await screen.findByRole('button', { name: /Rheumatology/ }))
    expect(screen.getByText('Live 3 / Approved 5')).toBeInTheDocument()
    expect(m.callsTo('/flashcards/v2/topics')[0].url.searchParams.get('preview')).toBe('1')
    unmount()

    const m2 = api({
      '/flashcards/v2/topics': () => [200, { specialties: [{ ...TOPICS.specialties[0], topics: [{ id: 't1', name: 'Gout', cardCount: 3 }] }] }],
    })
    renderPage(LEARNER)
    fireEvent.click(await screen.findByRole('button', { name: /Rheumatology/ }))
    expect(screen.getByRole('checkbox', { name: /Gout/ })).toBeInTheDocument()
    expect(screen.getByText('3 cards')).toBeInTheDocument()
    expect(screen.queryByText(/Live \d|Approved|Manage/)).toBeNull()
    expect(m2.callsTo('/flashcards/v2/topics')[0].url.searchParams.has('preview')).toBe(false)
  })
})

describe('picker states', () => {
  test('shows a loading state while topics load', async () => {
    let release
    api({ '/flashcards/v2/topics': () => new Promise((r) => (release = () => r([200, LEARNER_TOPICS]))) })
    renderPage(LEARNER)
    expect(await screen.findByText(/Loading topics/)).toBeInTheDocument()
    await act(async () => release())
    expect(await screen.findByRole('button', { name: /Rheumatology/ })).toBeInTheDocument()
  })

  test('a learner with no live cards (200, empty topics) sees the coming-soon block, not an error', async () => {
    api({ '/flashcards/v2/topics': () => [200, { specialties: [] }] })
    renderPage(LEARNER)
    expect(await screen.findByText(/new flashcards are coming soon/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: /Start/ })).toBeNull()
  })

  test('an admin with nothing approved yet sees the empty state, not coming soon', async () => {
    api({ '/flashcards/v2/topics': () => [200, { specialties: [] }] })
    renderPage(ADMIN)
    expect(await screen.findByText(/No flashcards are available yet/)).toBeInTheDocument()
  })

  test('shows an error with retry, and retry reloads the topics', async () => {
    let fail = true
    const m = api({
      '/flashcards/v2/topics': () => (fail ? [500, { error: 'Internal error', code: 'INTERNAL' }] : [200, LEARNER_TOPICS]),
    })
    renderPage(LEARNER)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/could not load/i)
    fail = false
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }))
    expect(await screen.findByRole('button', { name: /Rheumatology/ })).toBeInTheDocument()
    expect(m.callsTo('/flashcards/v2/topics')).toHaveLength(2)
  })
})

describe('modes', () => {
  const cardsHandler = (url) =>
    url.searchParams.get('topic_id') === 't1'
      ? [200, { cards: [card('a'), card('b'), card('c')], nextCursor: null }]
      : [200, { cards: [], nextCursor: null }]

  test('Free studies every card of the selected topics', async () => {
    const m = api({ '/flashcards/v2/cards': cardsHandler })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    expect(await screen.findByText('Question a?')).toBeInTheDocument()
    expect(screen.getByText('0 of 3 cards done')).toBeInTheDocument()
    expect(m.callsTo('/flashcards/v2/cards')[0].url.searchParams.get('topic_id')).toBe('t1')
  })

  test('New excludes cards in /srs/seen', async () => {
    api({
      '/flashcards/v2/cards': cardsHandler,
      '/flashcards/v2/srs/seen': () => [200, { seen: ['a', 'c'], nextCursor: null }],
    })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /New/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    expect(await screen.findByText('Question b?')).toBeInTheDocument()
    expect(screen.getByText('0 of 1 cards done')).toBeInTheDocument()
  })

  test('New is capped at 20 cards', async () => {
    const many = Array.from({ length: 30 }, (_, i) => card(`n${i}`))
    api({
      '/flashcards/v2/cards': () => [200, { cards: many, nextCursor: null }],
      '/flashcards/v2/srs/seen': () => [200, { seen: [], nextCursor: null }],
    })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /New/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    expect(await screen.findByText('0 of 20 cards done')).toBeInTheDocument()
  })

  test('Due studies only the cards /srs/due returns for the selected topics', async () => {
    const m = api({
      '/flashcards/v2/cards': cardsHandler,
      '/flashcards/v2/srs/due': () => [200, { due: [{ card_id: 'c', next_due_at: '2026-01-01' }], nextCursor: null }],
    })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Due/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    expect(await screen.findByText('Question c?')).toBeInTheDocument()
    expect(screen.getByText('0 of 1 cards done')).toBeInTheDocument()
    expect(m.callsTo('/flashcards/v2/srs/due')[0].url.searchParams.get('topic_id')).toBe('t1')
  })

  test('Due lists only topics with due cards, with their due counts', async () => {
    const m = api({
      '/flashcards/v2/cards': cardsHandler,
      '/flashcards/v2/srs/due-topics': () => [200, { topics: [{ topicId: 't2', dueCount: 4 }], truncated: false }],
      '/flashcards/v2/srs/due': () => [200, { due: [], nextCursor: null }],
    })
    renderPage(LEARNER)
    await selectGout() // Gout has nothing due
    fireEvent.click(screen.getByRole('tab', { name: /Due/ }))
    expect(screen.queryByRole('checkbox', { name: /Gout/ })).toBeNull()
    expect(screen.getByText('4 due')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start/ })).toBeDisabled() // the hidden Gout selection does not count

    fireEvent.click(screen.getByRole('checkbox', { name: /Lupus/ }))
    expect(screen.getByText('4 cards due')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start studying/ })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    await waitFor(() => expect(m.callsTo('/flashcards/v2/srs/due')).toHaveLength(1))
    expect(m.callsTo('/flashcards/v2/srs/due')[0].url.searchParams.get('topic_id')).toBe('t2')

    // Free study still lists every topic.
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    expect(screen.getByRole('checkbox', { name: /Gout/ })).toBeChecked()
  })

  test('Due says nothing is due when no topic has due cards', async () => {
    api({ '/flashcards/v2/srs/due-topics': () => [200, { topics: [], truncated: false }] })
    renderPage(LEARNER)
    fireEvent.click(await screen.findByRole('tab', { name: /Due/ }))
    expect(await screen.findByText(/Nothing is due right now/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rheumatology/ })).toBeNull()
  })

  test('an empty deck explains itself instead of starting', async () => {
    api({
      '/flashcards/v2/cards': cardsHandler,
      '/flashcards/v2/srs/due': () => [200, { due: [], nextCursor: null }],
    })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Due/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    expect(await screen.findByText(/No cards are due/)).toBeInTheDocument()
  })

  test('a failed start shows the error and keeps the picker', async () => {
    api({ '/flashcards/v2/cards': () => [500, { error: 'Internal error', code: 'INTERNAL' }] })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not start/i))
    expect(screen.getByRole('checkbox', { name: /Gout/ })).toBeChecked()
  })
})

describe('search, sort and filter', () => {
  const TWO_SPECIALTIES = {
    specialties: [
      LEARNER_TOPICS.specialties[0],
      { id: 's2', name: 'Cardiology', topics: [{ id: 't3', name: 'Angina', cardCount: 2 }] },
    ],
  }
  const twoSpecialties = () => api({ '/flashcards/v2/topics': () => [200, TWO_SPECIALTIES] })
  const specialtyNames = () =>
    screen.getAllByRole('button', { expanded: false }).flatMap((b) => b.textContent.match(/Cardiology|Rheumatology/) ?? [])

  test('search lists matching topics opened, and a hidden selection still counts', async () => {
    twoSpecialties()
    renderPage(LEARNER)
    await selectGout()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search topics' }), { target: { value: 'angi' } })
    expect(screen.getByRole('checkbox', { name: /Angina/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rheumatology/ })).toBeNull()
    expect(screen.getByText('1 topic selected')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start studying/ })).toBeEnabled()
  })

  test('a search with no match says so, and Clear brings the list back', async () => {
    twoSpecialties()
    renderPage(LEARNER)
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search topics' }), { target: { value: 'zzz' } })
    expect(screen.getByText(/No topics match/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByRole('button', { name: /Cardiology/ })).toBeInTheDocument()
  })

  test('sort Z–A reverses the specialties', async () => {
    twoSpecialties()
    renderPage(LEARNER)
    await screen.findByRole('button', { name: /Cardiology/ })
    expect(specialtyNames()).toEqual(['Cardiology', 'Rheumatology'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort specialties' }), { target: { value: 'za' } })
    expect(specialtyNames()).toEqual(['Rheumatology', 'Cardiology'])
  })

  test('the Selected filter lists only selected topics; learners get no admin filter', async () => {
    twoSpecialties()
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    expect(screen.queryByRole('checkbox', { name: /not live/ })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selected topics only' }))
    expect(screen.queryByRole('button', { name: /Cardiology/ })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /Lupus/ })).toBeNull()
    expect(screen.getByRole('checkbox', { name: /Gout/ })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Filter, 1 active' })).toBeInTheDocument()
  })
})

describe('access (the server decides who may study)', () => {
  test('a non-admin blocked by the server sees the coming-soon message, not an error', async () => {
    api({ '/flashcards/v2/topics': () => [403, { error: 'Forbidden', code: 'FORBIDDEN' }] })
    renderPage(LEARNER)
    expect(await screen.findByText(/new flashcards are coming soon/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Retry/ })).toBeNull()
  })

  test('a non-admin the server allows loads the picker without any admin label or preview', async () => {
    const m = api()
    renderPage(LEARNER)
    expect(await screen.findByRole('button', { name: /Rheumatology/ })).toBeInTheDocument()
    expect(screen.queryByText(/admin preview/i)).toBeNull()
    expect(screen.queryByText(/beta/i)).toBeNull()
    expect(m.callsTo('/flashcards/v2/topics')[0].url.searchParams.has('preview')).toBe(false)
  })

  test('admins get preview and Live / Approved counts with the admin label (no beta wording)', async () => {
    const m = api()
    renderPage(ADMIN)
    fireEvent.click(await screen.findByRole('button', { name: /Rheumatology/ }))
    expect(screen.getByText('Live 1 / Approved 1')).toBeInTheDocument()
    expect(m.callsTo('/flashcards/v2/topics')[0].url.searchParams.get('preview')).toBe('1')
    expect(screen.getByText('Admin view — includes approved cards that are not live yet')).toBeInTheDocument()
    expect(screen.queryByText(/beta/i)).toBeNull()
  })
})

describe('leaving mid-session', () => {
  const cardsHandler = () => [200, { cards: [card('a'), card('b')], nextCursor: null }]
  async function startAndRateFirst(record) {
    api({ '/flashcards/v2/cards': cardsHandler, '/flashcards/v2/srs/record': record })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    await screen.findByText('Question a?')
    fireEvent.keyDown(document.body, { key: ' ' })
    fireEvent.keyDown(document.body, { key: '2' })
  }

  test('back with a failed rating routes to the summary instead of dropping it', async () => {
    await startAndRateFirst(() => [500, { error: 'x', code: 'INTERNAL' }])
    await screen.findByText(/1 rating not saved/)
    fireEvent.click(screen.getByRole('button', { name: /Question Bank/ }))
    expect(await screen.findByText(/Session ended/)).toBeInTheDocument()
    expect(screen.queryByText('QUESTION BANK HOME')).toBeNull()
    expect(screen.getByText(/1 rating not saved/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Finish/ })).toBeDisabled()
  })

  test('back with a pending rating routes to the summary', async () => {
    await startAndRateFirst(() => new Promise(() => {}))
    await screen.findByText(/Saving 1 rating/)
    fireEvent.click(screen.getByRole('button', { name: /Question Bank/ }))
    expect(await screen.findByText(/Session ended/)).toBeInTheDocument()
    expect(screen.queryByText('QUESTION BANK HOME')).toBeNull()
  })

  test('back with everything saved leaves normally', async () => {
    await startAndRateFirst(() => [200, { success: true, next_due_at: 'x', interval_days: 1, repetitions: 1 }])
    await screen.findByText('Question b?')
    await waitFor(() => expect(screen.queryByText(/Saving/)).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: /Question Bank/ }))
    expect(await screen.findByText('QUESTION BANK HOME')).toBeInTheDocument()
  })
})

describe('usage analytics', () => {
  afterEach(() => track.mockClear())

  test('tracks session started with the deck size and completed once the deck is finished', async () => {
    const saved = () => [200, { success: true, next_due_at: 'x', interval_days: 3, repetitions: 1 }]
    api({ '/flashcards/v2/cards': () => [200, { cards: [card('a'), card('b')], nextCursor: null }], '/flashcards/v2/srs/record': saved })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    await screen.findByText('Question a?')
    expect(track).toHaveBeenCalledWith(EVENTS.FLASHCARDS_SESSION_STARTED, { card_count: 2 })
    expect(track).not.toHaveBeenCalledWith(EVENTS.FLASHCARDS_SESSION_COMPLETED, expect.anything())

    for (const id of ['a', 'b']) {
      await screen.findByText(`Question ${id}?`)
      fireEvent.keyDown(document.body, { key: ' ' })
      fireEvent.keyDown(document.body, { key: '3' })
    }
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith(EVENTS.FLASHCARDS_SESSION_COMPLETED, { card_count: 2 }),
    )
    expect(track.mock.calls.filter(([name]) => name === EVENTS.FLASHCARDS_SESSION_COMPLETED)).toHaveLength(1)
  })

  test('an abandoned session is not tracked as completed', async () => {
    const saved = () => [200, { success: true, next_due_at: 'x', interval_days: 3, repetitions: 1 }]
    api({ '/flashcards/v2/cards': () => [200, { cards: [card('a'), card('b')], nextCursor: null }], '/flashcards/v2/srs/record': saved })
    renderPage(LEARNER)
    await selectGout()
    fireEvent.click(screen.getByRole('tab', { name: /Free/ }))
    fireEvent.click(screen.getByRole('button', { name: /Start/ }))
    await screen.findByText('Question a?')
    fireEvent.click(screen.getByRole('button', { name: /Question Bank/ }))
    expect(await screen.findByText('QUESTION BANK HOME')).toBeInTheDocument()
    expect(track).not.toHaveBeenCalledWith(EVENTS.FLASHCARDS_SESSION_COMPLETED, expect.anything())
  })
})
