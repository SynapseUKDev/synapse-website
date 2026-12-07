import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import NumericCalculation from '../../src/dashboard/psa/renderers/NumericCalculation.jsx'
import { isValidNumeric, NUMERIC_MESSAGE } from '../../src/dashboard/psa/psaText'
import { submitBlocker } from '../../src/dashboard/psa/completeness'

describe('NumericCalculation', () => {
  it('uses a decimal keyboard and links the fixed unit', () => {
    render(<NumericCalculation unitDisplay="mL" value="" onChange={() => {}} />)
    const input = screen.getByLabelText('Answer')
    expect(input).toHaveAttribute('inputmode', 'decimal')
    const unit = screen.getByText('mL')
    expect(input.getAttribute('aria-describedby')).toContain(unit.id)
  })

  it('shows the rounding instruction above the input', () => {
    render(<NumericCalculation unitDisplay="mg" roundingInstruction="Give your answer to 1 decimal place." value="" onChange={() => {}} />)
    expect(screen.getByText('Give your answer to 1 decimal place.')).toBeInTheDocument()
  })

  it('"5mL" shows the validation message', () => {
    render(<NumericCalculation unitDisplay="mL" value="5mL" onChange={() => {}} />)
    expect(screen.getByText(NUMERIC_MESSAGE)).toBeInTheDocument()
    expect(screen.getByLabelText('Answer')).toHaveAttribute('aria-invalid', 'true')
  })

  it('passes a malformed value through so it can be saved as a draft', () => {
    const onChange = vi.fn()
    render(<NumericCalculation unitDisplay="mL" value="" onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: '5mL' } })
    expect(onChange).toHaveBeenCalledWith({ value: '5mL' })
  })

  it('blocks a Tutor submit of a malformed value', () => {
    expect(submitBlocker('CAL', {}, { value: '5mL' })).toBe(NUMERIC_MESSAGE)
    expect(submitBlocker('CAL', {}, { value: '12.5' })).toBe('')
  })

  it('matches the server grammar', () => {
    for (const ok of ['1', '1.0', '0.5', '.5', '12.']) expect(isValidNumeric(ok)).toBe(true)
    for (const bad of ['-1', '1e3', '1,000', ' 1', '5mL', '']) expect(isValidNumeric(bad)).toBe(false)
  })
})
