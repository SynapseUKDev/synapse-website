import React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import PsaNavigator from '../../src/dashboard/psa/shell/PsaNavigator.jsx'

const ACTIVE = [
  { position: 1, section_label: 'Prescribing', state: 'answered', flagged: false },
  { position: 2, section_label: 'Calculation Skills', state: 'unanswered', flagged: false },
  { position: 3, section_label: 'Prescription Review', state: 'answered', flagged: true },
]
const RELEASED = [
  { position: 1, section_label: 'Prescribing', state: 'partial', flagged: false },
  { position: 2, section_label: 'Calculation Skills', state: 'correct', flagged: false },
  { position: 3, section_label: 'Prescription Review', state: 'incorrect', flagged: true },
]

describe('PsaNavigator', () => {
  it('during an active Exam shows no result marks and "Marks hidden"', () => {
    const { container } = render(
      <PsaNavigator navigator={ACTIVE} current={1} examActive summary={{ total: 3, answered: 2, flagged: 1, marks_earned: null }} />
    )
    expect(screen.getByText('Marks hidden')).toBeInTheDocument()
    const ticks = [...container.querySelectorAll('.tick')].map((t) => t.textContent)
    expect(ticks.every((t) => t === '•')).toBe(true)
    expect(container.textContent).not.toMatch(/[✓½×]/)
  })

  it('labels buttons "3. Prescription Review, answered, flagged"', () => {
    render(<PsaNavigator navigator={ACTIVE} current={1} examActive summary={{ total: 3, answered: 2, flagged: 1 }} />)
    expect(screen.getByRole('button', { name: '3. Prescription Review, answered, flagged' })).toBeInTheDocument()
  })

  it('shows result marks after release', () => {
    const { container } = render(
      <PsaNavigator
        navigator={RELEASED}
        current={1}
        examActive={false}
        summary={{ total: 3, completed: 3, flagged: 1, marks_earned: 8, marks_available: 16 }}
      />
    )
    expect([...container.querySelectorAll('.tick')].map((t) => t.textContent)).toEqual(['½', '✓', '×'])
    expect(screen.getByText('8 / 16')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1. Prescribing, partial marks' })).toBeInTheDocument()
  })
})
