import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import axiosClient from '../api/axiosClient.js'
import './super-admin-notification-center.css'

export default function SuperAdminNotificationCenter({ user }) {
  const role = user?.role?.slug || user?.role_slug ||
    (typeof user?.role === 'string' ? user.role : '')

  const allowed = role === 'super-admin'

  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [period, setPeriod] = useState('all')

  const load = useCallback(async () => {
    if (!allowed) return

    setLoading(true)
    setError('')

    try {
      const response = await axiosClient.get('/notification-center', {
        params: { page, per_page: 20, category, status, period }
      })

      const result = response.data?.notifications || {}

      setRows(Array.isArray(result.data) ? result.data : [])
      setTotal(Number(result.total) || 0)
      setPages(Math.max(1, Number(result.last_page) || 1))
    } catch (err) {
      setError(
        err.response?.status === 403
          ? 'Super Admin access required.'
          : 'Unable to load notifications.'
      )
    } finally {
      setLoading(false)
    }
  }, [allowed, page, category, status, period])

  useEffect(() => {
    if (!open || !allowed) return

    load()

    const timer = window.setInterval(load, 15000)

    const escape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('keydown', escape)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener('keydown', escape)
    }
  }, [open, allowed, load])

  useEffect(() => {
    if (!allowed) return undefined

    const openCenter = () => {
      setPage(1)
      setOpen(true)
    }

    window.addEventListener(
      'hitech-open-super-admin-notification-center',
      openCenter
    )

    return () => {
      window.removeEventListener(
        'hitech-open-super-admin-notification-center',
        openCenter
      )
    }
  }, [allowed])
  if (!allowed) return null

  return (
    <>
      

      {open && createPortal(
        <div
          className="htnc-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false)
            }
          }}
        >
          <section
            className="htnc-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Super Admin Notification Center"
          >
            <header className="htnc-header">
              <div>
                <h2>Notification Center</h2>
                <p>Hospital Activity — Super Admin Only</p>
              </div>
              <button type="button" onClick={() => setOpen(false)}>
                Close
              </button>
            </header>

            <div className="htnc-toolbar">
              <strong>Total Notifications: {total}</strong>
              <button type="button" onClick={load} disabled={loading}>
                {loading ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            <div className="htnc-filters">
              <label>Category
                <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }}>
                  {[
                    ['all', 'All categories'], ['patient', 'Patients'], ['appointment', 'Appointments'],
                    ['laboratory', 'Laboratory'], ['radiology', 'Radiology'], ['billing', 'Billing / Payments'],
                    ['pharmacy', 'Pharmacy'], ['physiotherapy', 'Physiotherapy'], ['staff', 'Staff'], ['settings', 'Settings']
                  ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>Status
                <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
                  <option value="all">All</option><option value="unread">Unread</option><option value="read">Read</option>
                </select>
              </label>
              <label>Period
                <select value={period} onChange={(event) => { setPeriod(event.target.value); setPage(1) }}>
                  <option value="all">All time</option><option value="today">Today</option>
                  <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option>
                </select>
              </label>
            </div>
            {error && <p role="alert" className="htnc-error">{error}</p>}

            <div className="htnc-list">
              {rows.map((item) => {
                let data = item.data || {}

                if (typeof data === 'string') {
                  try {
                    data = JSON.parse(data)
                  } catch {
                    data = {}
                  }
                }

                return (
                  <article key={item.id} className="htnc-item">
                    <div className="htnc-item-head">
                      <strong>{data.title || 'Hospital Activity'}</strong>
                      <span className={item.read_at ? 'htnc-read' : 'htnc-unread'}>
                        {item.read_at ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <p>{data.message || 'No additional details'}</p>
                    <div className="htnc-meta">
                      <span>Recipient #{item.notifiable_id}</span>
                      <span>{data.category || 'General'}</span>
                      <span>
                        {item.created_at
                          ? new Date(item.created_at).toLocaleString()
                          : 'Date unavailable'}
                      </span>
                    </div>
                  </article>
                )
              })}

              {!loading && !error && rows.length === 0 && (
                <p className="htnc-empty">No notifications found.</p>
              )}
            </div>

            <footer className="htnc-footer">
              <span>Page {page} of {pages}</span>
              <div>
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(p => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pages || loading}
                  onClick={() => setPage(p => p + 1)}
                >
                  Next
                </button>
              </div>
            </footer>
          </section>
        </div>,
        document.body
      )}
    </>
  )
}