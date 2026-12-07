import { describe, expect, it } from 'vitest'
import backend from '../../src/featureFlags/backendRegistry.json'
import { FEATURE_FLAGS } from '../../src/featureFlags/registry.js'

// backendRegistry.json is written by `npm run featureflags:export` in synapse-backend.
describe('feature flag registry parity', () => {
  it('lists exactly the backend keys', () => {
    expect(FEATURE_FLAGS.map((f) => f.key).sort()).toEqual(backend.flags.map((f) => f.key).sort())
  })

  it('agrees with the backend on lifecycle, client routes and nav ids', () => {
    const byKey = Object.fromEntries(backend.flags.map((f) => [f.key, f]))
    for (const flag of FEATURE_FLAGS) {
      expect({ key: flag.key, lifecycle: flag.lifecycle, clientRoutes: flag.clientRoutes, navIds: flag.navIds }).toEqual(
        byKey[flag.key]
      )
    }
  })
})
