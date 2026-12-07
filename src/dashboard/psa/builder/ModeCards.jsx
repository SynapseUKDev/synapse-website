import React from 'react'
import { OptionCards } from './StrategyCards'
import { MODES } from '../psaText'

export default function ModeCards({ value, onChange }) {
  return <OptionCards legend="Mode" name="psa-mode" options={MODES} value={value} onChange={onChange} />
}
