import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Bell, ChevronDown, LogOut, CalendarDays,
  Headphones, ShieldCheck, Clock3, X
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'



// HITECH_PRIVATE_VIEWER_STEP10_CHROME: layout only, never queries unrestricted patient APIs.
const VIEWER_LOGO_SRC = null
const VIEWER_HERO_SRC = '/images/dashboard-hero.jpg'

function initials(name) {
  return (name || 'Clinical Operations').split(/\s+/).slice(0, 2)
    .map(word => word.charAt(0).toUpperCase()).join('') || 'CO'
}

export function ViewerBrand() {
  const [imageFailed, setImageFailed] = useState(false)
  return (
    <div className="ppv-brand ppv-brand-full">
      <div className="ppv-brand-top">
        {VIEWER_LOGO_SRC && !imageFailed ? (
          <img className="ppv-brand-logo" src={VIEWER_LOGO_SRC} alt="Hi Tech Diagnostic Centre logo"
            onError={() => setImageFailed(true)} />
        ) : <span className="ppv-brand-logo ppv-brand-monogram" aria-hidden="true">Hi</span>}
        <div className="ppv-brand-title">Hi Tech Diagnostic<br />Centre</div>
      </div>
      <div className="ppv-brand-tagline">Care Today, Healthier Tomorrow.</div>
      <small>PRIVATE PATIENT VIEWER</small>
    </div>
  )
}

export function ViewerSupport() {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="ppv-support">
      <button type="button" className="ppv-support-button"
        aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
        <span className="ppv-support-title"><Headphones size={16} /> Need Help?</span>
        <span>Contact Support</span>
      </button>
      {expanded && <p>Contact your hospital administrator for account or access support.</p>}
      <p className="ppv-support-scope"><ShieldCheck size={13} /> Selected visits only · Read-only</p>
    </div>
  )
}

export function ViewerTopbar({ sections = [], onNavigate }) {
  const auth = useAuth()
  const navigate = useNavigate()
  const currentUser = auth?.user || {}
  const displayName = currentUser?.name || 'Clinical Operations'
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [panel, setPanel] = useState('')
  const [notice, setNotice] = useState('')
  const searchRef = useRef(null)
  const matching = sections.filter(section => section.title.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    const onKey = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setPanel('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const choose = key => {
    onNavigate(key)
    setQuery('')
    setSearchOpen(false)
    setPanel('')
  }

  const signOut = async () => {
    setNotice('')
    const logout = auth?.logout || auth?.signOut
    if (typeof logout !== 'function') {
      setNotice('Log out is unavailable here. Please use the main account controls.')
      return
    }
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      setNotice('Unable to log out. Please try again.')
    }
  }

  return (
    <div className="ppv-topbar">
      <div className="ppv-topbar-search">
        <Search size={17} aria-hidden="true" />
        <input ref={searchRef} value={query} placeholder="Find a page..."
          aria-label="Find a viewer page" onFocus={() => setSearchOpen(true)}
          onChange={event => { setQuery(event.target.value); setSearchOpen(true) }}
          onKeyDown={event => {
            if (event.key === 'Enter' && matching[0]) choose(matching[0].key)
          }} />
        <kbd>Ctrl K</kbd>
        {searchOpen && query.trim() !== '' && (
          <div className="ppv-search-results">
            {matching.length ? matching.map(item => (
              <button type="button" key={item.key} onClick={() => choose(item.key)}>
                {item.title}
              </button>
            )) : <span>No matching viewer sections</span>}
          </div>
        )}
      </div>
      <div className="ppv-topbar-right">
        <div className="ppv-topbar-popover-wrap">
          <button type="button" className="ppv-topbar-icon-btn" aria-label="Notifications"
            aria-expanded={panel === 'notifications'}
            onClick={() => { setPanel(value => value === 'notifications' ? '' : 'notifications'); setSearchOpen(false) }}>
            <Bell size={18} />
          </button>
          {panel === 'notifications' && <div className="ppv-topbar-popover" role="status">
            <strong>Notifications</strong>
            <p>General hospital notifications are not available to this restricted viewer account.</p>
          </div>}
        </div>
        <div className="ppv-topbar-popover-wrap">
          <button type="button" className="ppv-topbar-account"
            aria-label="Account menu" aria-expanded={panel === 'profile'}
            onClick={() => { setPanel(value => value === 'profile' ? '' : 'profile'); setSearchOpen(false) }}>
            <span className="ppv-topbar-avatar">{initials(displayName)}</span>
            <span className="ppv-topbar-account-text"><strong>{displayName}</strong><small>Private Patient Viewer</small></span>
            <ChevronDown size={15} />
          </button>
          {panel === 'profile' && <div className="ppv-topbar-popover ppv-topbar-profile">
            <strong>{displayName}</strong><p>Private Patient Viewer · Read-only</p>
            <button type="button" onClick={signOut}><LogOut size={15} /> Log out</button>
            {notice && <p role="alert">{notice}</p>}
          </div>}
        </div>
      </div>
    </div>
  )
}

export function ViewerHero({ visible = false }) {
  const auth = useAuth()
  const displayName = auth?.user?.name || 'Clinical Operations'
  const [stamp, setStamp] = useState(() => new Date())
  useEffect(() => {
    if (!visible) return undefined
    const interval = window.setInterval(() => setStamp(new Date()), 60_000)
    return () => window.clearInterval(interval)
  }, [visible])
  if (!visible) return null
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(stamp)
  const timeLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', hour12: true
  }).format(stamp)
  return (
    <section className="ppv-hero" aria-label="Hospital welcome"
      style={VIEWER_HERO_SRC ? {
        backgroundImage: `linear-gradient(96deg, #edf4fc 0%, rgba(237,244,252,.94) 44%, rgba(237,244,252,.10) 100%), url(${VIEWER_HERO_SRC})`,
        backgroundSize: 'cover', backgroundPosition: 'center'
      } : undefined}>
      <div className="ppv-hero-content">
        <h2>Welcome back, <span>{displayName}!</span></h2>
        <p>Welcome to Hi Tech Diagnostic Centre.</p>
        <div className="ppv-hero-bottom">
          <em>“Health is the foundation<br />of a brighter tomorrow.”</em>
          <div className="ppv-date-card">
            <CalendarDays size={18} />
            <span><strong>{dateLabel}</strong><small><Clock3 size={12} /> {timeLabel} · PKT (UTC+05:00)</small></span>
          </div>
        </div>
      </div>
      {!VIEWER_HERO_SRC && <div className="ppv-hero-graphic" aria-hidden="true" />}
    </section>
  )
}