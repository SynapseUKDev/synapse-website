import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { calcInput, initialCalc } from '../../src/dashboard/psa/calculator'
import PsaCalculator from '../../src/dashboard/psa/shell/PsaCalculator.jsx'
import PsaFormularyDialog from '../../src/dashboard/psa/shell/PsaFormularyDialog.jsx'
import NumericCalculation from '../../src/dashboard/psa/renderers/NumericCalculation.jsx'

const run = (keys) => keys.reduce((c, k) => calcInput(c, k), initialCalc()).v

describe('calculator', () => {
  it('evaluates in entry order, with no precedence', () => {
    expect(run(['2', '+', '3', '×', '4', '='])).toBe('20')
    expect(run(['1', '0', '÷', '4', '='])).toBe('2.5')
    expect(run(['5', '÷', '0', '='])).toBe('Error')
    expect(run(['1', '2', '⌫'])).toBe('1')
    expect(run(['7', '±'])).toBe('-7')
    expect(run(['0', '.', '1', '+', '0', '.', '2', '='])).toBe('0.3')
  })

  it('accepts keyboard input', () => {
    render(<PsaCalculator open onClose={() => {}} />)
    const display = screen.getByTestId('calc-display')
    for (const key of ['1', '2', '*', '3', 'Enter']) fireEvent.keyDown(display, { key })
    expect(display).toHaveTextContent('36')
  })
})

function Harness() {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  return (
    <>
      <NumericCalculation unitDisplay="mL" value={value} onChange={(v) => setValue(v.value)} onCalculator={() => setOpen(true)} />
      <PsaCalculator open={open} onClose={() => setOpen(false)} />
    </>
  )
}

describe('tool dialogs', () => {
  it('return focus to the opener and keep the draft value', () => {
    render(<Harness />)
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: '12.5' } })
    const opener = screen.getByRole('button', { name: 'Calculator' })
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('heading', { name: 'Calculator' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
    expect(document.activeElement).toBe(opener)
    expect(screen.getByLabelText('Answer')).toHaveValue('12.5')
  })

  it('the formulary keeps your place and shows no guidance links in Exam mode', () => {
    const { rerender } = render(<PsaFormularyDialog open examActive onClose={() => {}} />)
    expect(screen.getByText('Your place is kept and the timer continues.')).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['https://bnf.nice.org.uk/', 'https://bnfc.nice.org.uk/'])
    for (const l of links) {
      expect(l).toHaveAttribute('target', '_blank')
      expect(l.getAttribute('rel')).toContain('noopener')
    }
    expect(screen.queryByText(/guidance it was written from/)).toBeNull()
    rerender(<PsaFormularyDialog open examActive={false} onClose={() => {}} />)
    expect(screen.getByText(/guidance it was written from/)).toBeInTheDocument()
  })
})
