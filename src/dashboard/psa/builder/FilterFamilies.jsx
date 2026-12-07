import React from 'react'
import ChipGroup from './ChipGroup'

const ATTEMPT_LABELS = {
  unseen: 'Not yet attempted',
  incorrect: 'Incorrect',
  partial: 'Partial marks',
  correct: 'Correct',
  flagged: 'Flagged',
}

/** Settings, high-risk groups, conditions, drug groups and attempt status (OR within, AND across). */
export default function FilterFamilies({ facets, filters, onChange }) {
  const set = (key) => (values) => onChange({ ...filters, [key]: values })
  return (
    <>
      <ChipGroup
        legend="Clinical setting"
        options={(facets?.settings || []).map((s) => ({ value: s.value, label: s.label, count: s.count }))}
        selected={filters.settings}
        onChange={set('settings')}
      />
      <ChipGroup
        legend="High-risk medicines"
        options={(facets?.high_risk_groups || []).map((s) => ({ value: s.value, label: s.label, count: s.count }))}
        selected={filters.high_risk_groups}
        onChange={set('high_risk_groups')}
      />
      <ChipGroup
        legend="Conditions"
        options={(facets?.conditions || []).map((s) => ({ value: s.id, label: s.label, count: s.count }))}
        selected={filters.condition_ids}
        onChange={set('condition_ids')}
      />
      <ChipGroup
        legend="Drug groups"
        options={(facets?.therapeutic_groups || []).map((s) => ({ value: s.id, label: s.label, count: s.count }))}
        selected={filters.therapeutic_group_ids}
        onChange={set('therapeutic_group_ids')}
      />
      <ChipGroup
        legend="Your attempts"
        options={(facets?.attempt_states || []).map((s) => ({ value: s.value, label: ATTEMPT_LABELS[s.value] || s.value, count: s.count }))}
        selected={filters.attempt_state}
        onChange={set('attempt_state')}
      />
    </>
  )
}
