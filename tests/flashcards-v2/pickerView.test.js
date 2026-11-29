import { describe, expect, test } from 'vitest'
import { SORTS, viewSpecialties } from '../../src/dashboard/flashcards-v2/pickerView'

const SPECIALTIES = [
  { id: 's2', name: 'Renal', topics: [{ id: 't3', name: 'Nephritis' }] },
  {
    id: 's1',
    name: 'Cardiology',
    topics: [
      { id: 't2', name: 'Pulmonary Embolism' },
      { id: 't1', name: 'Angina' },
      { id: 't4', name: 'Heart Failure' },
    ],
  },
]

const names = (list) => list.map((sp) => [sp.name, sp.topics.map((t) => t.name)])

describe('viewSpecialties', () => {
  test('A–Z by default, specialties and their topics', () => {
    expect(names(viewSpecialties(SPECIALTIES))).toEqual([
      ['Cardiology', ['Angina', 'Heart Failure', 'Pulmonary Embolism']],
      ['Renal', ['Nephritis']],
    ])
  })

  test('Z–A reverses both levels', () => {
    expect(names(viewSpecialties(SPECIALTIES, { sort: SORTS.ZA }))).toEqual([
      ['Renal', ['Nephritis']],
      ['Cardiology', ['Pulmonary Embolism', 'Heart Failure', 'Angina']],
    ])
  })

  test('Most topics puts the largest specialty first, ties A–Z', () => {
    const tied = [...SPECIALTIES, { id: 's3', name: 'Acute', topics: [{ id: 't5', name: 'Sepsis' }] }]
    expect(viewSpecialties(tied, { sort: SORTS.MOST }).map((sp) => sp.name)).toEqual(['Cardiology', 'Acute', 'Renal'])
  })

  test('a query matching a specialty name keeps all its topics, not narrowed', () => {
    const [sp, ...rest] = viewSpecialties(SPECIALTIES, { query: '  cardio ' })
    expect(rest).toEqual([])
    expect(sp.topics).toHaveLength(3)
    expect(sp.narrowed).toBe(false)
  })

  test('a query matching topic names keeps only those topics and marks the specialty narrowed', () => {
    const view = viewSpecialties(SPECIALTIES, { query: 'EMBOL' })
    expect(names(view)).toEqual([['Cardiology', ['Pulmonary Embolism']]])
    expect(view[0].narrowed).toBe(true)
  })

  test('keepTopic drops topics, and specialties left empty', () => {
    const view = viewSpecialties(SPECIALTIES, { keepTopic: (t) => t.id === 't1' })
    expect(names(view)).toEqual([['Cardiology', ['Angina']]])
  })

  test('no match gives an empty list and leaves the input untouched', () => {
    expect(viewSpecialties(SPECIALTIES, { query: 'zzz' })).toEqual([])
    expect(SPECIALTIES[1].topics.map((t) => t.id)).toEqual(['t2', 't1', 't4'])
  })
})
