// HITECH_PERF_STEP24 — Isolated dashboard clock. Patient charts/cards do NOT update every second.
import { useEffect, useState } from 'react'

const dateFormat = new Intl.DateTimeFormat('en-PK', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi',
})
const timeFormat = new Intl.DateTimeFormat('en-PK', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Karachi',
})

export default function DashboardLiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => { if (!document.hidden) setNow(new Date()) }
    const interval = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return (
    <div>
      <span>{dateFormat.format(now)}</span>
      <span className="ht-dashboard-time">{timeFormat.format(now)} · PKT (UTC+05:00)</span>
    </div>
  )
}