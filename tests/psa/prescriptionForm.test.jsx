import React, { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import PrescriptionForm from '../../src/dashboard/psa/renderers/PrescriptionForm.jsx'

const PRODUCTS = [
  { id: 'paracetamol', name: 'Paracetamol', dose_choices: [{ id: 'p_1g', label: '1 g' }, { id: 'p_500mg', label: '500 mg' }] },
  { id: 'amoxicillin', name: 'Amoxicillin', dose_choices: [{ id: 'a_500mg', label: '500 mg' }] },
]
const CHOICES = {
  route: [
    { id: 'oral', label: 'Oral', aliases: ['PO'] },
    { id: 'intramuscular', label: 'Intramuscular', aliases: ['IM'] },
    { id: 'intravenous', label: 'Intravenous', aliases: ['IV'] },
  ],
  frequency: [
    { id: 'twice_daily', label: 'Twice daily', aliases: ['BD'] },
    { id: 'once_daily', label: 'Once daily', aliases: ['OD'] },
  ],
  duration: [],
}

function makeApi() {
  return {
    getChoices: vi.fn(async ({ kind }) => ({ items: CHOICES[kind] })),
    searchProducts: vi.fn(async ({ q }) => ({ items: PRODUCTS.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())) })),
    getProductsByIds: vi.fn(async ({ ids }) => ({ items: PRODUCTS.filter((p) => ids.includes(p.id)) })),
  }
}

const CONTENT = { form_type: 'hospital_regular', fixed_fields: {}, editable_fields: ['product', 'dose', 'route', 'frequency'] }

function Harness({ api, onValue }) {
  const [value, setValue] = useState({})
  return (
    <PrescriptionForm
      content={CONTENT}
      vocabVersion="v1"
      value={value}
      api={api}
      onChange={(v) => {
        setValue(v)
        onValue(v)
      }}
    />
  )
}

async function pickMedicine(name) {
  const input = screen.getByRole('combobox', { name: 'Medicine' })
  fireEvent.change(input, { target: { value: name.slice(0, 4) } })
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300))
  })
  fireEvent.click(await screen.findByRole('option', { name }))
}

async function pickChoice(label, option) {
  const input = screen.getByRole('combobox', { name: label })
  fireEvent.focus(input)
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('PrescriptionForm', () => {
  it('Appendix G: route and frequency survive a medicine change; dose clears only if unavailable', async () => {
    const api = makeApi()
    const values = []
    render(<Harness api={api} onValue={(v) => values.push(v)} />)
    await pickMedicine('Paracetamol')
    await pickChoice('Dose', '500 mg')
    await pickChoice('Route', 'Intramuscular (IM)')
    await pickChoice('Frequency', 'Twice daily (BD)')
    expect(values.at(-1)).toEqual({ product_id: 'paracetamol', dose_choice_id: 'p_500mg', route_id: 'intramuscular', frequency_id: 'twice_daily' })

    await pickMedicine('Amoxicillin')
    expect(values.at(-1)).toEqual({ product_id: 'amoxicillin', route_id: 'intramuscular', frequency_id: 'twice_daily' })

    await pickChoice('Route', 'Oral (PO)')
    expect(values.at(-1)).toEqual({ product_id: 'amoxicillin', route_id: 'oral', frequency_id: 'twice_daily' })
  })

  it('opening a field shows its full list; typing filters only that field', async () => {
    const api = makeApi()
    render(<Harness api={api} onValue={() => {}} />)
    const route = screen.getByRole('combobox', { name: 'Route' })
    fireEvent.focus(route)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))
    fireEvent.change(route, { target: { value: 'IV' } })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Intravenous (IV)'])
    fireEvent.keyDown(route, { key: 'Escape' })
    const freq = screen.getByRole('combobox', { name: 'Frequency' })
    fireEvent.focus(freq)
    expect(screen.getAllByRole('option')).toHaveLength(2)
  })

  it('supports ArrowDown + Enter and announces "No matching choice"', async () => {
    const api = makeApi()
    const values = []
    render(<Harness api={api} onValue={(v) => values.push(v)} />)
    const freq = screen.getByRole('combobox', { name: 'Frequency' })
    fireEvent.focus(freq)
    await screen.findAllByRole('option')
    fireEvent.keyDown(freq, { key: 'ArrowDown' })
    fireEvent.keyDown(freq, { key: 'Enter' })
    expect(values.at(-1)).toEqual({ frequency_id: 'once_daily' })
    fireEvent.focus(freq)
    fireEvent.change(freq, { target: { value: 'zzz' } })
    expect(await screen.findByText('No matching choice')).toBeInTheDocument()
  })

  it('needs three letters before searching medicines', async () => {
    const api = makeApi()
    render(<Harness api={api} onValue={() => {}} />)
    const input = screen.getByRole('combobox', { name: 'Medicine' })
    fireEvent.change(input, { target: { value: 'pa' } })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300))
    })
    expect(api.searchProducts).not.toHaveBeenCalled()
    expect(screen.getByText('Type at least three letters')).toBeInTheDocument()
  })

  it('the dose is disabled until a medicine is chosen and nothing shows correctness', async () => {
    const api = makeApi()
    const { container } = render(<Harness api={api} onValue={() => {}} />)
    expect(screen.getByRole('combobox', { name: 'Dose' })).toBeDisabled()
    expect(container.querySelector('.scoreGood, .scoreWrong, .scorePartial')).toBeNull()
    expect(screen.getByText('Prescriber')).toBeInTheDocument()
  })
})
