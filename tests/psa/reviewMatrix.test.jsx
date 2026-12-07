import React, { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PrescriptionReviewMatrix from '../../src/dashboard/psa/renderers/PrescriptionReviewMatrix.jsx'

const ROWS = [
  { row_id: 'rx_1', medicine: 'Fixturol', dose: '10 units', route: 'Oral', frequency: 'Twice daily' },
  { row_id: 'rx_2', medicine: 'Testamycin', dose: '1 unit', route: 'Oral', frequency: 'Once daily' },
  { row_id: 'rx_3', medicine: 'Placebex', dose: '5 units', route: 'Oral', frequency: 'At night' },
]
const TASKS = { A: { text: 'One', required_selection_count: 1 }, B: { text: 'Two', required_selection_count: 2 } }

function Harness() {
  const [value, setValue] = useState({ task_a_row_ids: [], task_b_row_ids: [] })
  const [msg, setMsg] = useState('')
  return (
    <>
      <PrescriptionReviewMatrix rows={ROWS} tasks={TASKS} value={value} onChange={setValue} onValidation={setMsg} />
      <p data-testid="msg">{msg}</p>
      <p data-testid="value">{JSON.stringify(value)}</p>
    </>
  )
}

describe('PrescriptionReviewMatrix', () => {
  it('labels each checkbox "<medicine>, column A/B"', () => {
    render(<Harness />)
    expect(screen.getByRole('checkbox', { name: 'Fixturol, column A' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Placebex, column B' })).toBeInTheDocument()
  })

  it('reads the counts line "A: x of n · B: y of m"', () => {
    render(<Harness />)
    expect(screen.getByText('A: 0 of 1 · B: 0 of 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testamycin, column B' }))
    expect(screen.getByText('A: 0 of 1 · B: 1 of 2')).toBeInTheDocument()
  })

  it('refuses an extra tick with the cap message and leaves the other column unchanged', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fixturol, column B' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fixturol, column A' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testamycin, column A' }))
    expect(screen.getByTestId('msg')).toHaveTextContent(
      'Column A allows 1 selection. Untick a row in that column before choosing another.'
    )
    expect(screen.getByRole('checkbox', { name: 'Testamycin, column A' })).not.toBeChecked()
    expect(JSON.parse(screen.getByTestId('value').textContent)).toEqual({ task_a_row_ids: ['rx_1'], task_b_row_ids: ['rx_1'] })
  })

  it('a row may be ticked in both columns', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Placebex, column A' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Placebex, column B' }))
    expect(screen.getByRole('checkbox', { name: 'Placebex, column A' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Placebex, column B' })).toBeChecked()
  })
})
