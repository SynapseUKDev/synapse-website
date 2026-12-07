import React from 'react'
import { Navigate, Outlet, useOutletContext } from 'react-router-dom'
import LoadingScreen from '../components/loading/LoadingScreen.jsx'
import { isFeatureEnabled } from './registry'

/**
 * Renders its children (or nested routes) only when `flag` is enabled for this user.
 * Otherwise it redirects to /dashboard?unavailable=<flag>, where the dashboard shows
 * "That area isn't available right now." The server enforces the same rule with a 404,
 * so this is navigation hygiene, not the security boundary.
 *
 * Used as a layout route, it passes the DashboardLayout outlet context through unchanged,
 * so pages below it still get { user, access, institution, features, location }.
 */
export default function FeatureRoute({ flag, children }) {
  const ctx = useOutletContext()
  const features = ctx?.features ?? null
  if (features === null) return <LoadingScreen />
  if (!isFeatureEnabled(features, flag)) {
    return <Navigate to={`/dashboard?unavailable=${encodeURIComponent(flag)}`} replace />
  }
  return children ?? <Outlet context={ctx} />
}
