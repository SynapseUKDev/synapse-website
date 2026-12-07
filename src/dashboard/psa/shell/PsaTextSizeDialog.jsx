import React, { useEffect, useState } from 'react'
import PsaDialog from './PsaDialog'
import { getResolvedTheme, setPreference, subscribe } from '../../../theme'
import { TEXT_SIZE_KEY, TEXT_SIZES } from '../psaText'

/** Text size and theme (T117). Size is a UI preference stored locally; theme uses the platform setting. */
export default function PsaTextSizeDialog({ open, onClose, size, onSize }) {
  const [theme, setTheme] = useState(getResolvedTheme)
  useEffect(() => subscribe((t) => setTheme(t)), [])
  const choose = (v) => {
    onSize(v)
    try {
      localStorage.setItem(TEXT_SIZE_KEY, String(v))
    } catch {
      // A preference only.
    }
  }
  return (
    <PsaDialog open={open} title="Reading preferences" onClose={onClose}>
      <fieldset className="psa-cards">
        <legend>Text size</legend>
        <div className="chipline">
          {TEXT_SIZES.map((s) => (
            <label key={s.value} className={`psa-chip ${size === s.value ? 'is-on' : ''}`.trim()}>
              <input type="radio" name="psa-text-size" checked={size === s.value} onChange={() => choose(s.value)} />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="psa-cards">
        <legend>Theme</legend>
        <div className="chipline">
          {['light', 'dark'].map((t) => (
            <label key={t} className={`psa-chip ${theme === t ? 'is-on' : ''}`.trim()}>
              <input type="radio" name="psa-theme" checked={theme === t} onChange={() => setPreference(t)} />
              <span>{t === 'light' ? 'Light' : 'Dark'}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </PsaDialog>
  )
}
