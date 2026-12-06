import { useOutletContext } from 'react-router-dom'
import { isFeatureEnabled } from './registry'

/**
 * Feature booleans from the DashboardLayout outlet context (GET /me → features).
 * `features` is null until /me has loaded. `enabled(key)` falls back per lifecycle
 * when a key is missing: new features hidden, established features shown.
 */
export function useFeatures() {
  const ctx = useOutletContext()
  const features = ctx?.features ?? null
  return {
    features,
    loading: features === null,
    enabled: (key) => isFeatureEnabled(features, key),
  }
}
