import { useCallback, useEffect, useState } from 'react'
import {
  Clock3,
  UserRoundPlus,
  FlaskConical,
  ReceiptText,
  PackageX,
  CalendarCheck,
  ArrowRight,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { getNotifications } from '../api/notifications.js'
import DashboardBottom from './DashboardBottom.jsx'
import './dashboard-activities.css'
import './dashboard-step3.css'

const activityTypes = {
  patient: { icon: UserRoundPlus, tone: 'blue' },
  appointment: { icon: CalendarCheck, tone: 'blue' },
  laboratory: { icon: FlaskConical, tone: 'purple' },
  radiology: { icon: FlaskConical, tone: 'purple' },
  billing: { icon: ReceiptText, tone: 'green' },
  payment: { icon: ReceiptText, tone: 'green' },
  pharmacy: { icon: PackageX, tone: 'orange' },
}

export default function RecentActivities() {
  const { user } = useAuth()
  const userId = user?.id
  const [activities, setActivities] = useState([])
  const [loadedFor, setLoadedFor] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const loadActivities = useCallback(async () => {
    if (!userId) return
    try {
      const response = await getNotifications()
      const records = Array.isArray(response?.notifications)
        ? response.notifications
        : []
      setActivities(records.slice(0, 5))
      setLoadedFor(userId)
      setError('')
    } catch {
      setError('Unable to load recent activities.')
      setLoadedFor(userId)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let active = true
    const refresh = async () => {
      try {
        const response = await getNotifications()
        if (!active) return
        const records = Array.isArray(response?.notifications)
          ? response.notifications
          : []
        setActivities(records.slice(0, 5))
        setError('')
      } catch {
        if (active) setError('Unable to load recent activities.')
      } finally {
        if (active) setLoadedFor(userId)
      }
    }
    refresh()
    // HITECH_PERF_STEP24: preserve manual refresh; avoid background-tab requests.
    const pollWhenVisible = () => {
      if (!document.hidden) void refresh()
    }
    const interval = window.setInterval(pollWhenVisible, 60000)
    document.addEventListener('visibilitychange', pollWhenVisible)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', pollWhenVisible)
    }
  }, [userId])

  async function handleRefresh() {
    if (refreshing || !userId) return
    setRefreshing(true)
    try {
      await loadActivities()
    } finally {
      setRefreshing(false)
    }
  }

  const visibleActivities = loadedFor === userId ? activities : []
  const loading = Boolean(userId) && loadedFor !== userId

  return (
    <>
      <section
        className="ht-activities-panel"
        aria-labelledby="dashboard-activities-title"
      >
        <div className="ht-panel-heading ht-activities-heading">
          <h2 id="dashboard-activities-title">
            <Clock3 size={21} aria-hidden="true" />
            Recent Activities
          </h2>
          <button
            type="button"
            className="ht-activities-view-all"
            disabled={refreshing || !userId}
            onClick={handleRefresh}
            aria-label="Refresh recent activities"
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        {error && (
          <p className="ht-activities-disclaimer" role="alert">
            {error}
          </p>
        )}
        {loading && (
          <p className="ht-activities-disclaimer">
            Loading recent activities...
          </p>
        )}
        {!loading && visibleActivities.length === 0 && !error && (
          <p className="ht-activities-disclaimer">
            No recent activities yet.
          </p>
        )}
        {visibleActivities.length > 0 && (
          <ul className="ht-activities-list">
            {visibleActivities.map((activity) => {
              const details = activityTypes[activity.data?.category] || {
                icon: Clock3,
                tone: 'blue',
              }
              const Icon = details.icon
              const date = activity.created_at
                ? new Date(activity.created_at)
                : null
              const validDate = date && !Number.isNaN(date.getTime())
              return (
                <li className="ht-activities-item" key={activity.id}>
                  <span
                    className={`ht-activity-icon ht-activity-icon--${details.tone}`}
                  >
                    <Icon
                      size={19}
                      strokeWidth={2.1}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="ht-activity-copy">
                    <strong>
                      {activity.data?.title || 'Hospital activity'}
                    </strong>
                    <span>
                      {activity.data?.message || 'Activity recorded.'}
                    </span>
                  </span>
                  <time
                    className="ht-activity-time"
                    dateTime={validDate ? date.toISOString() : undefined}
                  >
                    {validDate ? date.toLocaleString() : ''}
                  </time>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <DashboardBottom />
    </>
  )
}
