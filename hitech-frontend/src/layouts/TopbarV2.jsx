import { lazy as lazyNotificationCenter, Suspense as NotificationSuspense } from 'react';
const SuperAdminNotificationCenter = lazyNotificationCenter(() => import('../components/SuperAdminNotificationCenter.jsx'));

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { Link, useNavigate } from 'react-router-dom'

import {
  Search,
  Bell,
  ChevronDown,
  LogOut,
  LayoutDashboard,
  Settings,
  ArrowUpRight,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext.jsx'
import { logoutRequest } from '../api/auth.js'
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../api/notifications.js'

import './layout-step5.css'
import './hitech-notification-filters.css'
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                       
                                                                   

const notificationCategories = [
  { value: 'all', label: 'All categories' },
  { value: 'patient', label: 'Patients' },
  { value: 'appointment', label: 'Appointments' },
  { value: 'laboratory', label: 'Laboratory' },
  { value: 'radiology', label: 'Radiology' },
  { value: 'billing', label: 'Billing / Payments' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'physiotherapy', label: 'Physiotherapy' },
  { value: 'staff', label: 'Staff' },
  { value: 'settings', label: 'Settings' },
]

const shortcuts = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    roles: ['all'],
  },
  {
    label: 'Patients',
    path: '/patients',
    roles: ['admin', 'manager', 'receptionist'],
  },
  {
    label: 'Appointments',
    path: '/appointments',
    roles: ['admin', 'manager', 'receptionist', 'doctor'],
  },
  {
    label: 'Doctors',
    path: '/doctors',
    roles: ['admin', 'manager'],
  },
  {
    label: 'Departments',
    path: '/departments',
    roles: ['admin', 'manager'],
  },
  {
    label: 'Lab Requests',
    path: '/lab-requests',
    roles: [
      'admin',
      'manager',
      'doctor',
      'laboratory_assistant',
    ],
  },
  {
    label: 'Radiology Requests',
    path: '/radiology-requests',
    roles: [
      'admin',
      'manager',
      'doctor',
      'radiology_technician',
      'radiologist',
    ],
  },
  {
    label: 'Invoices',
    path: '/invoices',
    roles: [
      'admin',
      'manager',
      'cashier',
      'receptionist',
    ],
  },
  {
    label: 'Daily Report',
    path: '/daily-report',
    roles: ['admin', 'manager', 'cashier', 'receptionist'],
  },
  {
    label: 'Medicines',
    path: '/medicines',
    roles: ['admin', 'manager', 'pharmacist'],
  },
  {
    label: 'Dispensing',
    path: '/dispensing',
    roles: ['admin', 'manager', 'pharmacist'],
  },
  {
    label: 'Physiotherapy',
    path: '/physiotherapy',
    roles: [
      'admin',
      'manager',
      'doctor',
      'physiotherapist',
    ],
  },
  {
    label: 'Staff',
    path: '/staff',
    roles: ['admin'],
  },
  {
    label: 'Hospital Settings',
    path: '/hospital-settings',
    roles: ['admin'],
  },
]

export default function TopbarV2() {
  const { user, logout } = useAuth()
  const notificationRoleSlug = user?.role?.slug || user?.role_slug ||
    (typeof user?.role === 'string' ? user.role : '')
  const notificationBellAllowed = Boolean(user?.id) &&
    ['super-admin', 'admin', 'manager', 'receptionist', 'cashier', 'doctor',
      'laboratory_assistant', 'pharmacist', 'pharmacy_assistant',
      'radiology_technician', 'radiologist', 'physiotherapist'].includes(notificationRoleSlug)

  const navigate = useNavigate()

  const topbarRef = useRef(null)
  const searchInputRef = useRef(null)

  const [query, setQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const [showNotifications, setShowNotifications] =
    useState(false)

  const [showProfile, setShowProfile] = useState(false)

  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationLoading, setNotificationLoading] = useState(true)
  const [notificationBusy, setNotificationBusy] = useState(false)
  const [notificationError, setNotificationError] = useState('')
  const [notificationCategory, setNotificationCategory] = useState('all')
  const [notificationAllowedCategories, setNotificationAllowedCategories] = useState([])
  const [notificationStatus, setNotificationStatus] = useState('all')
  const [notificationPeriod, setNotificationPeriod] = useState('all')
  const [notificationPage, setNotificationPage] = useState(1)
  const [notificationLastPage, setNotificationLastPage] = useState(1)
  const [notificationTotal, setNotificationTotal] = useState(0)
  const notificationRequestId = useRef(0)

  const refreshNotifications = useCallback(async () => {
    if (!user?.id || !notificationBellAllowed) return
    const requestId = ++notificationRequestId.current
    try {
      const data = await getNotifications({
        category: notificationCategory,
        status: notificationStatus,
        period: notificationPeriod,
        page: notificationPage,
        per_page: 20,
      })
      if (requestId !== notificationRequestId.current) return
      setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
      setNotificationAllowedCategories(Array.isArray(data.allowed_categories) ? data.allowed_categories : [])
      setUnreadCount(Number(data.unread_count) || 0)
      setNotificationLastPage(Math.max(1, Number(data.pagination?.last_page) || 1))
      setNotificationTotal(Number(data.pagination?.total) || 0)
      setNotificationError('')
    } catch (error) {
      if (requestId === notificationRequestId.current) {
        // Never leave another role's previously loaded alerts visible on API failure.
        setNotifications([])
        setUnreadCount(0)
        setNotificationAllowedCategories([])
        if (error?.response?.status === 403 && notificationCategory !== 'all') {
          setNotificationCategory('all')
          setNotificationPage(1)
        }
        setNotificationError('Unable to load authorized notifications.')
      }
    } finally {
      if (requestId === notificationRequestId.current) setNotificationLoading(false)
    }
  }, [user?.id, notificationBellAllowed, notificationCategory, notificationStatus, notificationPeriod, notificationPage])

  useEffect(() => {
    ++notificationRequestId.current
    setNotificationAllowedCategories([])
    setNotifications([])
    setUnreadCount(0)
    setNotificationCategory('all')
    setNotificationPage(1)
    setShowNotifications(false)
  }, [user?.id, notificationRoleSlug])

  useEffect(() => {
    ++notificationRequestId.current
    if (!user?.id || !notificationBellAllowed) {
      setNotifications([])
      setUnreadCount(0)
      setNotificationLoading(false)
      setNotificationError('')
      return
    }
    setNotificationLoading(true)
    void refreshNotifications()
    const pollWhenVisible = () => {
      if (!document.hidden) void refreshNotifications()
    }
    const interval = window.setInterval(pollWhenVisible, 15000)
    document.addEventListener('visibilitychange', pollWhenVisible)
    return () => {
      ++notificationRequestId.current
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', pollWhenVisible)
    }
  }, [user?.id, notificationBellAllowed, refreshNotifications])

  function updateNotificationFilter(setter, value) {
    setNotificationPage(1)
    setter(value)
  }

  async function handleNotificationClick(notification) {
    if (notificationBusy) return
    setNotificationBusy(true)
    try {
      if (!notification.read_at) {
        await markNotificationRead(notification.id)
      }
      await refreshNotifications()
      const destination = notification.data?.url
      if (typeof destination === 'string' && /^\/(?!\/)/.test(destination) && !destination.includes('\\')) {
        setShowNotifications(false)
        navigate(destination)
      }
    } catch {
      setNotificationError('Unable to update notification.')
    } finally {
      setNotificationBusy(false)
    }
  }

  async function handleMarkAllNotificationsRead() {
    if (notificationBusy) return
    setNotificationBusy(true)
    try {
      await markAllNotificationsRead()
      await refreshNotifications()
    } catch {
      setNotificationError('Unable to mark notifications as read.')
    } finally {
      setNotificationBusy(false)
    }
  }

  const rawRole =
    typeof user?.role === 'object'
      ? user?.role?.slug
      : user?.role

  const role =
    rawRole === 'super-admin'
      ? 'admin'
      : rawRole

  const initial =
    user?.name?.charAt(0)?.toUpperCase() || 'U'

  const roleLabel = rawRole
    ? String(rawRole).replace(/[-_]/g, ' ')
    : 'User'

  const allowedShortcuts = shortcuts.filter(
    (item) =>
      item.roles.includes('all') ||
      item.roles.includes(role)
  )

  const results = allowedShortcuts
    .filter((item) =>
      item.label
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
    .slice(0, 7)

                                             
                    
                                             

  useLayoutEffect(() => {
    const shell =
      topbarRef.current?.closest('.hitech-shell')

    if (shell) {
      shell.removeAttribute('data-hitech-theme')
      shell.setAttribute('data-bs-theme', 'light')
    }

    try {
      localStorage.removeItem('hitech-theme')
    } catch {
                                                        
    }
  }, [])

                                             
                       
                                             

  useEffect(() => {
    function onKeyDown(event) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()

        setShowSearch(true)
        setShowProfile(false)
        setShowNotifications(false)

        searchInputRef.current?.focus()
      }

      if (event.key === 'Escape') {
        setShowSearch(false)
        setShowProfile(false)
        setShowNotifications(false)

        searchInputRef.current?.blur()
      }
    }

    function onPointerDown(event) {
      if (!topbarRef.current?.contains(event.target)) {
        setShowSearch(false)
        setShowProfile(false)
        setShowNotifications(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener(
        'pointerdown',
        onPointerDown
      )
    }
  }, [])

                                             
               
                                             

  function selectPage(path) {
    navigate(path)

    setQuery('')
    setShowSearch(false)

    searchInputRef.current?.blur()
  }

                                             
           
                                             

  async function signOut() {
    setShowProfile(false)

    try {
      await logoutRequest()
    } catch (error) {
      console.error('Server logout failed:', error)
      requestSiteAlert(
        'Could not confirm server logout. Your local session will be cleared, but the token may still be valid.'
      )
    } finally {
      logout()
      navigate('/login', { replace: true })
    }
  }

                                             
              
                                             

  return (
    <div
      className="topbar-v2 ht5-topbar"
      ref={topbarRef}
    >
      {            }

      <div className="topbar-v2-search ht5-search-wrap">
        <Search
          size={17}
          className="topbar-v2-search-icon"
          aria-hidden="true"
        />

        <input
          ref={searchInputRef}
          type="search"
          autoComplete="off"
          placeholder="Find a page..."
          aria-label="Find a page by name"
          aria-expanded={showSearch}
          aria-controls="ht5-search-results"
          value={query}
          onFocus={() => {
            setShowSearch(true)
            setShowNotifications(false)
            setShowProfile(false)
          }}
          onChange={(event) =>
            setQuery(event.target.value)
          }
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              results.length > 0
            ) {
              event.preventDefault()
              selectPage(results[0].path)
            }
          }}
        />

        <kbd className="ht5-search-key">
          Ctrl K
        </kbd>

        {showSearch && (
          <div
            className="ht5-popover ht5-search-results"
            id="ht5-search-results"
          >
            <div className="ht5-popover-title">
              Navigate to a page
            </div>

            {results.length > 0 ? (
              results.map((item) => (
                <button
                  type="button"
                  className="ht5-search-result"
                  key={item.path}
                  onClick={() => selectPage(item.path)}
                >
                  <span>{item.label}</span>

                  <ArrowUpRight
                    size={15}
                    aria-hidden="true"
                  />
                </button>
              ))
            ) : (
              <p className="ht5-empty">
                No matching pages available for your role.
              </p>
            )}

            <div className="ht5-popover-foot">
              Page shortcuts only · No patient record search
            </div>
          </div>
        )}
      </div>

      <div className="ht5-topbar-spacer" />

      {                   }

      {notificationBellAllowed && (
      <div className="ht5-popover-anchor">
        <button
          type="button"
          className="topbar-v2-icon-btn ht5-bell"
          aria-label={unreadCount > 0 ? 'Notifications (' + unreadCount + ' unread)' : 'Notifications'}
          aria-expanded={showNotifications}
          onClick={() => {
            setShowNotifications((prev) => !prev)
            if (!showNotifications) refreshNotifications()
            setShowProfile(false)
            setShowSearch(false)
          }}
        >
          <Bell
            size={19}
            aria-hidden="true"
          />
          {unreadCount > 0 && (
            <span className="ht58-bell-count" aria-hidden="true">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
          {(user?.role === 'super-admin' || user?.role?.slug === 'super-admin' || user?.role_slug === 'super-admin') && (
            <NotificationSuspense fallback={null}>
              <SuperAdminNotificationCenter user={user} />
            </NotificationSuspense>
          )}

        {showNotifications && (
          <div className="ht5-popover ht5-notifications ht58-notifications" style={{ width: 'min(440px, 94vw)', minWidth: 0, maxHeight: 'min(630px, 80vh)', overflowY: 'auto' }}>
            {(
              user?.role?.slug === 'super-admin' ||
              user?.role_slug === 'super-admin' ||
              user?.role === 'super-admin'
            ) && (
              <button
                type="button"
                className="htnc-menu-action"
                onClick={() => {
                  setShowNotifications(false)
                  window.dispatchEvent(new Event('hitech-open-super-admin-notification-center'))
                }}
              >
                View Hospital Activity
              </button>
            )}
            <div className="ht5-popover-title ht58-heading">
              <span>Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}</span>
              <div className="ht58-heading-actions">
                <button type="button" className="ht58-action" onClick={refreshNotifications} disabled={notificationLoading}>
                  Refresh
                </button>
                {unreadCount > 0 && (
                  <button type="button" className="ht58-action" disabled={notificationBusy} onClick={handleMarkAllNotificationsRead}>
                    Mark all read
                  </button>
                )}
              </div>
            </div>
            <div className="ht58-filters">
              <label>Category
                <select value={notificationCategory} onChange={(event) => updateNotificationFilter(setNotificationCategory, event.target.value)}>
                  {notificationCategories
                    .filter((option) => option.value === 'all' || notificationAllowedCategories.includes(option.value))
                    .map((option) => (
                      <option value={option.value} key={option.value}>
                        {notificationRoleSlug === 'doctor' && option.value === 'staff'
                          ? 'My Doctor Account'
                          : notificationRoleSlug === 'doctor' && option.value === 'pharmacy'
                            ? 'My Dispensing Updates'
                            : option.label}
                      </option>
                    ))}
                </select>
              </label>
              <label>Period
                <select value={notificationPeriod} onChange={(event) => updateNotificationFilter(setNotificationPeriod, event.target.value)}>
                  <option value="all">All time</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                </select>
              </label>
            </div>
            <div className="ht58-status-tabs" role="group" aria-label="Read status">
              {[
                { value: 'all', label: 'All' },
                { value: 'unread', label: 'Unread' },
                { value: 'read', label: 'Read' },
              ].map((option) => (
                <button key={option.value} type="button"
                  className={notificationStatus === option.value ? 'ht58-tab is-active' : 'ht58-tab'}
                  aria-pressed={notificationStatus === option.value}
                  onClick={() => updateNotificationFilter(setNotificationStatus, option.value)}>
                  {option.label}
                </button>
              ))}
            </div>
            {notificationError && <p className="ht5-empty" role="alert">{notificationError}</p>}
            {notificationLoading && notifications.length === 0 && <p className="ht5-empty">Loading notifications...</p>}
            {!notificationLoading && notifications.length === 0 && !notificationError && <p className="ht5-empty">No notifications match these filters.</p>}
            <div className="ht58-list" aria-live="polite">
              {notifications.map((notification) => (
                <button type="button" key={notification.id} disabled={notificationBusy}
                  onClick={() => handleNotificationClick(notification)}
                  className={notification.read_at ? 'ht58-item' : 'ht58-item is-unread'}>
                  <span className="ht58-item-top">
                    <strong>{notification.data?.title || 'Hospital notification'}</strong>
                    {!notification.read_at && <span className="ht58-unread-dot" aria-label="Unread" />}
                  </span>
                  <span className="ht58-message">{notification.data?.message || ''}</span>
                  <span className="ht58-item-meta">
                    <span>{String(notification.data?.category || 'general').replace('_', ' ')}</span>
                    <time>{notification.created_at ? new Date(notification.created_at).toLocaleString() : ''}</time>
                  </span>
                </button>
              ))}
            </div>
            {notificationTotal > 20 && (
              <div className="ht58-pages">
                <button type="button" disabled={notificationPage <= 1 || notificationLoading}
                  onClick={() => setNotificationPage((p) => Math.max(1, p - 1))}>Previous</button>
                <span>Page {notificationPage} of {notificationLastPage}</span>
                <button type="button" disabled={notificationPage >= notificationLastPage || notificationLoading}
                  onClick={() => setNotificationPage((p) => Math.min(notificationLastPage, p + 1))}>Next</button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {                  }

      <div className="ht5-popover-anchor ht5-profile-anchor">
        <button
          type="button"
          className="ht5-user-button"
          aria-label="Open user menu"
          aria-expanded={showProfile}
          onClick={() => {
            setShowProfile((prev) => !prev)
            setShowNotifications(false)
            setShowSearch(false)
          }}
        >
          <span className="topbar-v2-avatar">
            {initial}
          </span>

          <span className="ht5-user-details">
            <strong>
              {user?.name || 'User'}
            </strong>

            <small>{roleLabel}</small>
          </span>

          <ChevronDown
            size={16}
            className={
              showProfile
                ? 'ht5-chevron is-open'
                : 'ht5-chevron'
            }
          />
        </button>

        {showProfile && (
          <div className="ht5-popover ht5-profile-menu">
            <div className="ht5-profile-heading">
              <strong>
                {user?.name || 'User'}
              </strong>

              <span>{roleLabel}</span>
            </div>

            <Link
              to="/dashboard"
              className="ht5-menu-item"
              onClick={() => setShowProfile(false)}
            >
              <LayoutDashboard size={16} />
              Dashboard
            </Link>

            {role === 'admin' && (
              <Link
                to="/hospital-settings"
                className="ht5-menu-item"
                onClick={() => setShowProfile(false)}
              >
                <Settings size={16} />
                Hospital Settings
              </Link>
            )}

            <button
              type="button"
              className="ht5-menu-item ht5-logout"
              onClick={signOut}
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
