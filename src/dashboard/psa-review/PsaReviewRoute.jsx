import React from 'react'
import { Navigate, Outlet, useOutletContext } from 'react-router-dom'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'

/** Reviewers only. Not behind the psa switch: review happens before launch. The server checks the role too. */
export default function PsaReviewRoute() {
  const ctx = useOutletContext()
  if (!ctx?.user) return <LoadingScreen />
  if (!ctx.user.capabilities?.can_review) return <Navigate to="/dashboard" replace />
  return <Outlet context={ctx} />
}
