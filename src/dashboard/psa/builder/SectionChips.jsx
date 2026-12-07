import React from 'react'
import ChipGroup from './ChipGroup'

/** The eight PSA sections with live counts. */
export default function SectionChips({ itemTypes = [], selected, onChange }) {
  return (
    <ChipGroup
      legend="Sections"
      options={itemTypes.map((t) => ({ value: t.code, label: t.label, count: t.count }))}
      selected={selected}
      onChange={onChange}
    />
  )
}
