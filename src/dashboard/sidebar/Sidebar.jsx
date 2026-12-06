import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { LuMenu, LuSettings, LuLogOut, LuSun, LuMoon } from 'react-icons/lu'
import useTheme from '../../utils/useTheme'
import logoImg from '../../assets/logo/logo.png'
import { getDashboardNavItems } from './dashboardNavConfig'
import NotificationBell from '../notifications/NotificationBell'
import './Sidebar.css'
import { confirmNavigation } from '../navigationGuard'

function Sidebar({ user, features, onLogout, unreadCount = 0, onOpenNotifications }) {
  const [theme, setTheme] = useTheme()
  const isDark = theme === 'dark'
  // The label and icon name the destination, not the current state: clicking "Dark mode"
  // gives you dark mode.
  const themeLabel = isDark ? 'Light mode' : 'Dark mode'
  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark')
  const navigate = useNavigate()
  const location = useLocation()
  const [isCollapsed, setIsCollapsed] = useState(false)

  // Auto-collapse sidebar when entering practice pages
  useEffect(() => {
    const isPracticePage = location.pathname.includes('/practice') ||
      location.pathname.includes('/group-practice')
    if (isPracticePage) {
      setIsCollapsed(true)
    }
  }, [location.pathname])

  const menuItems = getDashboardNavItems(user, features)

  const toggleSidebar = () => {
    setIsCollapsed(!isCollapsed)
  }

  const displayUsername = user?.username || user?.user_metadata?.username || null
  const initial = (displayUsername || user?.email || 'U').charAt(0).toUpperCase()

  const handleNavigate = (to) => {
    if (!confirmNavigation()) return
    navigate(to)
  }

  return (
    <aside className={`sidebar ${isCollapsed ? 'sidebar--collapsed' : ''}`}>
      <div className="sidebar__brand">
        <img src={logoImg} alt="Synapse UK" className="sidebar__logo" />

        <button
          type="button"
          className="sidebar__burger"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <LuMenu size={24} />
        </button>
      </div>

      <nav className="sidebar__menu">
        {menuItems.map((item) => {
          const IconComponent = item.icon
          const isDashboard = item.to === '/dashboard'
          const isActive = isDashboard
            ? location.pathname === '/dashboard' || location.pathname === '/dashboard/'
            : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
          return (
            <button
              key={item.id}
              type="button"
              className={`sidebar__item ${isActive ? 'sidebar__item--active' : ''}`}
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              data-track={`nav.${item.id.replace(/-/g, '_')}`}
              onClick={() => handleNavigate(item.to)}
            >
              <IconComponent className="sidebar__icon" aria-hidden />
              <span className="sidebar__text">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className={`sidebar__user ${isCollapsed ? 'sidebar__user--collapsed' : ''}`}>
        {/* Compact view for collapsed sidebar on desktop */}
        <div className="sidebar__user-compact">
          <div className="sidebar__avatar sidebar__avatar--compact">
            <div className="sidebar__avatar-placeholder ph-no-capture">
              {initial}
            </div>
          </div>
          <div className="sidebar__user-actions-compact">
            <NotificationBell
              className="sidebar__bell"
              unreadCount={unreadCount}
              onClick={onOpenNotifications}
              size={18}
            />
            <button
              className="sidebar__action-btn"
              data-track="nav.theme_toggle" onClick={toggleTheme}
              title={`Switch to ${themeLabel.toLowerCase()}`}
            >
              {isDark ? <LuSun size={18} /> : <LuMoon size={18} />}
            </button>
            <button
              className="sidebar__action-btn"
              data-track="nav.settings" onClick={() => handleNavigate('/dashboard/settings')}
              title="Settings"
            >
              <LuSettings size={18} />
            </button>
            <button
              className="sidebar__action-btn sidebar__action-btn--logout"
              data-track="nav.logout"
              onClick={() => {
                onLogout()
              }}
              title="Logout"
            >
              <LuLogOut size={18} />
            </button>
          </div>
        </div>

        {/* Expanded view for expanded sidebar on desktop & always on mobile */}
        <div className="sidebar__user-expanded">
          <div className="sidebar__user-info">
            <div className="sidebar__avatar">
              <div className="sidebar__avatar-placeholder ph-no-capture">
                {initial}
              </div>
            </div>
            <div className="sidebar__user-details ph-no-capture">
              <div className="sidebar__user-name">{displayUsername || user?.email || 'User'}</div>
              <div className="sidebar__user-role">{user?.email || 'No email'}</div>
              {user?.capabilities?.can_review && (
                <div className="sidebar__reviewer-badge">Reviewer</div>
              )}
            </div>
            <NotificationBell
              className="sidebar__bell"
              unreadCount={unreadCount}
              onClick={onOpenNotifications}
              size={18}
            />
          </div>
          <button className="sidebar__theme" data-track="nav.theme_toggle" onClick={toggleTheme}>
            {isDark ? <LuSun size={16} aria-hidden /> : <LuMoon size={16} aria-hidden />}
            {themeLabel}
          </button>
          <div className="sidebar__user-actions">
            <button className="sidebar__settings" data-track="nav.settings" onClick={() => handleNavigate('/dashboard/settings')}>Settings</button>
            <button
              className="sidebar__logout"
              data-track="nav.logout"
              onClick={() => {
                onLogout()
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </div>

    </aside>
  )
}

export default Sidebar
