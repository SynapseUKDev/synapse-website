import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import SingleBestAnswer from '../../src/dashboard/psa/renderers/SingleBestAnswer.jsx'

const OPTIONS = [
  { option_id: 'opt_c', text: 'Zebra option' },
  { option_id: 'opt_a', text: 'Apple option' },
  { option_id: 'opt_e', text: 'Mango option' },
  { option_id: 'opt_b', text: 'Banana option' },
  { option_id: 'opt_d', text: 'Cherry option' },
]

describe('SingleBestAnswer', () => {
  it('renders a radiogroup of five options lettered A–E in stored order', () => {
    render(<SingleBestAnswer name="q1" options={OPTIONS} onChange={() => {}} label="Management options" />)
    const group = screen.getByRole('radiogroup', { name: 'Management options' })
    const radios = screen.getAllByRole('radio')
    expect(group).toBeInTheDocument()
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
      'A. Zebra option',
      'B. Apple option',
      'C. Mango option',
      'D. Banana option',
      'E. Cherry option',
    ])
  })

  it('reports the option_id as the selected value', () => {
    const onChange = vi.fn()
    render(<SingleBestAnswer name="q1" options={OPTIONS} onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: 'D. Banana option' }))
    expect(onChange).toHaveBeenCalledWith({ option_id: 'opt_b' })
  })

  it('shows the stored choice and disables every option when locked', () => {
    render(<SingleBestAnswer name="q1" options={OPTIONS} value="opt_e" locked onChange={() => {}} />)
    expect(screen.getByRole('radio', { name: 'C. Mango option' })).toBeChecked()
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled()
  })

  it('has no correctness styling', () => {
    const { container } = render(<SingleBestAnswer name="q1" options={OPTIONS} value="opt_e" onChange={() => {}} />)
    expect(container.querySelector('.scoreGood, .scoreWrong, .scorePartial')).toBeNull()
  })
})
