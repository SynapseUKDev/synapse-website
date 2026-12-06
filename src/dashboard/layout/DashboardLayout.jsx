import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import Sidebar from '../sidebar/Sidebar'
import LoadingScreen from '../../components/loading/LoadingScreen.jsx'
import MobileNavModal from './MobileNavModal'
import '../Dashboard.css'
import DashboardHaze from './DashboardHaze'
import { authHeaders, clearTokens, authenticatedFetch } from '../../auth/token'
import { LuMenu } from 'react-icons/lu'
import logoImg from '../../assets/logo/logo.png'
import TermsConsentModal from '../../components/consent/TermsConsentModal'
import AnnouncementModal from '../notifications/AnnouncementModal'
import NotificationBell from '../notifications/NotificationBell'
import NotificationInbox from '../notifications/NotificationInbox'
import { isAllowedAnnouncementCtaUrl, openAnnouncementCtaUrl } from '../notifications/announcementLinks'
import { useUsageTracking } from '../../usage/useUsage'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'

function DashboardLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [access, setAccess] = useState(null)
  const [institution, setInstitution] = useState(null)
  // GET /me → features (booleans). null until loaded; FeatureRoute waits on it.
  const [features, setFeatures] = useState(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [announcementBusy, setAnnouncementBusy] = useState(false)
  const [inboxOpen, setInboxOpen] = useState(false)
  const [inboxBusy, setInboxBusy] = useState(false)
  useUsageTracking({ user })

  const fetchUser = useCallback(async () => {
    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'
    try {
      console.log('Fetching user from:', `${API_BASE}/me`)
      const res = await authenticatedFetch(`${API_BASE}/me`, {
        cache: 'no-store',
      })
      console.log('User fetch response status:', res.status)

      if (res.status === 401) {
        console.log('User not authenticated, redirecting to login')
        navigate('/')
        return
      }

      if (!res.ok) {
        console.error('Failed to fetch user:', res.status, res.statusText)
        const errorText = await res.text()
        console.error('Error response:', errorText)
        navigate('/')
        return
      }

      const data = await res.json()
      console.log('User data received:', data.user?.id)
      if (data?.user?.needs_password_change) {
        console.log('User needs password change, redirecting to change password page')
        navigate('/auth/change-password')
        return
      }
      // Set state before any redirect below: /dashboard/institution renders
      // inside this layout, so bailing out early would leave it without a user.
      setUser(data.user)
      setAccess(data.access || null)
      setInstitution(data.institution || null)
      setFeatures(data.features && typeof data.features === 'object' ? data.features : {})

      const hasAccess = !!data?.access?.has_active_access
      if (!hasAccess) {
        // /subscribe only sells personal plans, so an institution admin whose
        // billing lapsed would be stranded there with no way to fix it.
        if (data?.capabilities?.is_institution_admin) {
          console.log('Institution billing inactive, redirecting to institution billing')
          navigate('/dashboard/institution?billing=required', { replace: true })
          return
        }
        console.log('Access inactive, redirecting to subscribe')
        navigate('/subscribe')
        return
      }
    } catch (error) {
      console.error('Error fetching user:', error)
      navigate('/')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])
  useEffect(() => {
    const handler = () => fetchUser()
    window.addEventListener('auth:changed', handler)
    return () => window.removeEventListener('auth:changed', handler)
  }, [fetchUser])

  useEffect(() => {
    setMobileMenuOpen(false)
    setInboxOpen(false)
  }, [location.pathname])

  // Route guard: Redirect reviewers away from admin routes
  useEffect(() => {
    if (user?.capabilities?.can_review && location.pathname.includes('/admin')) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, location.pathname, navigate])

  // Institution admins land on their Institution page when they first arrive,
  // but can still open the student dashboard from the nav afterwards.
  const landingChecked = useRef(false)
  useEffect(() => {
    if (!user || landingChecked.current) return
    landingChecked.current = true
    if (user.capabilities?.is_institution_admin && location.pathname.replace(/\/$/, '') === '/dashboard') {
      navigate('/dashboard/institution', { replace: true })
    }
  }, [user, location.pathname, navigate])

  const loadNotifications = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`${API_BASE}/notifications`, { cache: 'no-store' })
      if (!res.ok) return
      const body = await res.json()
      setNotifications(body.notifications || [])
      setUnreadCount(Number(body.unread_count) || 0)
    } catch {
      // Inbox and modal are best-effort; the dashboard still works without them.
    }
  }, [])

  useEffect(() => {
    if (loading || !user?.id || !access?.has_active_access || !user.terms_accepted_at) return
    loadNotifications()
  }, [loading, user?.id, user?.terms_accepted_at, access?.has_active_access, loadNotifications])

  const markNotificationRead = async (id) => {
    const wasUnread = notifications.some((n) => n.id === id && !n.read_at)
    const res = await authenticatedFetch(`${API_BASE}/notifications/${id}/read`, { method: 'POST' })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'Failed to update notification')
    }
    const body = await res.json().catch(() => ({}))
    const readAt = body.notification?.read_at || new Date().toISOString()
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, ...body.notification, read_at: readAt } : n)))
    if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1))
  }

  const handleDismissAnnouncement = async () => {
    const pending = notifications.find((n) => n.type === 'announcement' && !n.read_at)
    if (!pending) return
    setAnnouncementBusy(true)
    try {
      await markNotificationRead(pending.id)
    } finally {
      setAnnouncementBusy(false)
    }
  }

  const handleAnnouncementCta = async (url) => {
    const pending = notifications.find((n) => n.type === 'announcement' && !n.read_at)
    if (!pending) return
    setAnnouncementBusy(true)
    try {
      await markNotificationRead(pending.id)
      openAnnouncementCtaUrl(url, navigate)
    } finally {
      setAnnouncementBusy(false)
    }
  }

  const openInbox = () => {
    setMobileMenuOpen(false)
    setInboxOpen(true)
    loadNotifications()
  }

  const handleInboxSelect = async (item) => {
    if (!item) return
    setInboxBusy(true)
    try {
      if (!item.read_at) await markNotificationRead(item.id)
      let url = item.action_url
      if (item.type === 'friend_request') {
        const requestId = typeof item.source_id === 'string' ? item.source_id : ''
        url = requestId
          ? `/dashboard?friends=requests&request=${encodeURIComponent(requestId)}`
          : '/dashboard?friends=requests'
      }
      if (isAllowedAnnouncementCtaUrl(url)) {
        setInboxOpen(false)
        openAnnouncementCtaUrl(url, navigate)
      }
    } catch {
      // Keep the panel open so they can retry.
    } finally {
      setInboxBusy(false)
    }
  }

  const handleMarkAllRead = async () => {
    setInboxBusy(true)
    try {
      const res = await authenticatedFetch(`${API_BASE}/notifications/read-all`, { method: 'POST' })
      if (!res.ok) return
      const now = new Date().toISOString()
      setNotifications((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })))
      setUnreadCount(0)
    } catch {
      // Keep existing unread state.
    } finally {
      setInboxBusy(false)
    }
  }

  const handleAcceptTerms = async () => {
    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'
    const res = await authenticatedFetch(`${API_BASE}/me/accept-terms`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'Failed to update consent timestamp')
    }
    const data = await res.json()
    setUser((prev) => ({
      ...prev,
      terms_accepted_at: data.terms_accepted_at,
    }))
  }

  const handleLogout = async () => {
    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'
    await fetch(`${API_BASE}/auth/signout`, { method: 'POST', credentials: 'include', headers: authHeaders() })
    clearTokens()
    window.dispatchEvent(new Event('auth:changed'))
    navigate('/')
  }

  if (loading) return <LoadingScreen message="Loading your dashboard..." />

  const showConsentModal = user && !user.terms_accepted_at
  const pendingAnnouncement = notifications.find((n) => n.type === 'announcement' && !n.read_at) || null
  return (
    <div className="dash">
      <TermsConsentModal
        open={!!showConsentModal}
        onAccept={handleAcceptTerms}
        onLogout={handleLogout}
      />
      <AnnouncementModal
        open={!showConsentModal && !!pendingAnnouncement}
        announcement={pendingAnnouncement}
        onDismiss={handleDismissAnnouncement}
        onCta={handleAnnouncementCta}
        busy={announcementBusy}
      />
      <NotificationInbox
        open={inboxOpen}
        onClose={() => setInboxOpen(false)}
        notifications={notifications}
        onSelect={handleInboxSelect}
        onMarkAllRead={handleMarkAllRead}
        busy={inboxBusy}
      />
      <div className="dash__mobile-header">
        <div className="dash__mobile-header-content">
          <img src={logoImg} alt="Synapse UK" className="dash__mobile-logo" />
          <div className="dash__mobile-header-actions">
            <NotificationBell
              className="dash__mobile-bell"
              unreadCount={unreadCount}
              onClick={openInbox}
              size={20}
            />
            <button
              type="button"
              className="dash__mobile-burger"
              onClick={() => {
                setInboxOpen(false)
                setMobileMenuOpen(true)
              }}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              <LuMenu size={24} />
            </button>
          </div>
        </div>
      </div>

      <MobileNavModal
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        user={user}
        features={features}
        onLogout={handleLogout}
      />

      <Sidebar
        user={user}
        features={features}
        onLogout={handleLogout}
        unreadCount={unreadCount}
        onOpenNotifications={openInbox}
      />
      <main className="dash__content">
        <DashboardHaze />
        <Outlet context={{ user, access, institution, features, location }} />
      </main>
    </div>
  )
}

export default DashboardLayout
