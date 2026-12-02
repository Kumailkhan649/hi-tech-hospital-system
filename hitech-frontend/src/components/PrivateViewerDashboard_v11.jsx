import { useEffect, useMemo, useState } from 'react'
import {
  UsersRound, CalendarCheck2, FlaskConical, ReceiptText, Activity,
  CalendarDays, BarChart3, Clock3, RefreshCw, ArrowRight, ClipboardList,
  ShieldCheck, Stethoscope
} from 'lucide-react'
import { privateViewerGet } from '../api/privateViewerApi.js'
import './PrivateViewerDashboard_v11.css'

// STEP11: Visual dashboard. Every metric comes from the viewer's selected-visit APIs.
function karachiDateKey(day = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(day)
  const pick = (type) => parts.find(p => p.type === type)?.value || ''
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

function lastSevenDays() {
  const [y, m, d] = karachiDateKey().split('-').map(Number)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d - (6 - i)))
    const key = date.toISOString().slice(0, 10)
    const label = new Intl.DateTimeFormat('en-GB', {
      weekday: 'short', timeZone: 'UTC'
    }).format(date)
    return { key, label }
  })
}

function KpiCard({ icon: Icon, accent, label, value, note, children }) {
  return (
    <div className={`ppv11-kpi ppv11-kpi--${accent}`}>
      <div className="ppv11-kpi-top">
        <span className="ppv11-kpi-icon"><Icon size={23} strokeWidth={2.15} /></span>
        <div className="ppv11-kpi-content">
          <span className="ppv11-kpi-label">{label}</span>
          <strong className="ppv11-kpi-value">{value}</strong>
          <small className="ppv11-kpi-note">{note}</small>
        </div>
      </div>
      <div className="ppv11-kpi-foot">{children || <span>Selected visits only</span>}<i /></div>
    </div>
  )
}

function Panel({ icon: Icon, title, right, children, className = '' }) {
  return (
    <section className={`ppv11-panel ${className}`}>
      <div className="ppv11-panel-heading">
        <h3><Icon size={20} strokeWidth={1.95} /> {title}</h3>
        {right}
      </div>
      {children}
    </section>
  )
}

export default function PrivateViewerDashboard({ visits, patientName, openVisit, onRefresh }) {
  const [moduleCounts, setModuleCounts] = useState({ labs: null, invoices: null, loading: false })
  const today = karachiDateKey()
  const days = useMemo(() => lastSevenDays(), [today])
  const uniquePatients = useMemo(() => new Set(visits.map(v => v.patient_id)).size, [visits])
  const todayVisits = useMemo(() => visits.filter(v => v.service_date === today), [visits, today])
  const sevenDayCounts = useMemo(() => days.map(day => ({
    ...day, count: visits.filter(v => v.service_date === day.key).length
  })), [days, visits])
  const maxDay = Math.max(1, ...sevenDayCounts.map(row => row.count))
  const recentVisits = useMemo(() => [...visits]
    .sort((a, b) => (b.service_date || '').localeCompare(a.service_date || '') ||
      Number(b.appointment_id || 0) - Number(a.appointment_id || 0))
    .slice(0, 5), [visits])

  useEffect(() => {
    let cancelled = false
    if (!visits.length) {
      setModuleCounts({ labs: 0, invoices: 0, loading: false })
      return () => { cancelled = true }
    }
    setModuleCounts(old => ({ ...old, loading: true }))
    Promise.allSettled([
      privateViewerGet('/modules/labs'),
      privateViewerGet('/modules/invoices')
    ]).then(results => {
      if (cancelled) return
      const countType = (result, type) => {
        if (result.status !== 'fulfilled') return null
        const rows = Array.isArray(result.value?.data) ? result.value.data : []
        const matched = rows.filter(row => row.type === type).length
        return result.value?.truncated ? `${matched}+` : matched
      }
      setModuleCounts({
        labs: countType(results[0], 'lab_requests'),
        invoices: countType(results[1], 'invoices'),
        loading: false
      })
    }).catch(() => { if (!cancelled) setModuleCounts({ labs: null, invoices: null, loading: false }) })
    return () => { cancelled = true }
  }, [visits])

  const displayMetric = (value) => moduleCounts.loading ? '…' : value === null ? '—' : value

  return (
    <div className="ppv11-dashboard">
      <div className="ppv11-kpis" aria-label="Private viewer selected-visit metrics">
        <KpiCard icon={UsersRound} accent="blue" label="Selected Patients"
          value={uniquePatients} note="Admin-approved patients"><span>Restricted records</span></KpiCard>
        <KpiCard icon={CalendarCheck2} accent="teal" label="Selected Visits"
          value={visits.length} note="Currently authorized"><span>Live assignments</span></KpiCard>
        <KpiCard icon={Activity} accent="rose" label="Today's Visits"
          value={todayVisits.length} note="Selected for today"><span>Pakistan time</span></KpiCard>
        <KpiCard icon={FlaskConical} accent="violet" label="Lab Requests"
          value={displayMetric(moduleCounts.labs)} note="Linked to selected visits"><span>View-only</span></KpiCard>
        <KpiCard icon={ReceiptText} accent="amber" label="Invoices"
          value={displayMetric(moduleCounts.invoices)} note="Linked to selected visits"><span>View & print</span></KpiCard>
      </div>

      <div className="ppv11-panels">
        <Panel className="ppv11-panel--today" icon={CalendarDays} title="Today's Selected Visits"
          right={<span className="ppv11-muted-date">{today} · {todayVisits.length} visits</span>}>
          {todayVisits.length ? (
            <div className="ppv11-visit-list">
              {todayVisits.slice(0, 8).map(v => (
                <button type="button" key={v.appointment_id} className="ppv11-visit-row"
                  onClick={() => openVisit(v.appointment_id)}>
                  <span className="ppv11-list-icon"><Stethoscope size={18} /></span>
                  <span className="ppv11-list-copy"><strong>{patientName(v.patient)}</strong>
                    <small>Appointment #{v.appointment_id} · {v.service_date}</small></span>
                  <ArrowRight size={17} className="ppv11-row-arrow" />
                </button>
              ))}
            </div>
          ) : (
            <div className="ppv11-empty"><span className="ppv11-empty-icon"><CalendarCheck2 size={30} /></span>
              <strong>No selected visits today</strong><span>Today's approved visits will appear here.</span></div>
          )}
        </Panel>

        <Panel className="ppv11-panel--statistics" icon={BarChart3} title="Patient Statistics"
          right={<span className="ppv11-filter">Last 7 Days</span>}>
          <p className="ppv11-chart-subtitle">Selected visits · {days[0].key} to {days[6].key}</p>
          <div className="ppv11-chart" role="img"
            aria-label={`Selected visits in the last seven days: ${sevenDayCounts.map(row => `${row.label} ${row.count}`).join(', ')}`}>
            <div className="ppv11-chart-guides" aria-hidden="true"><span /><span /><span /><span /></div>
            {sevenDayCounts.map((row, index) => (
              <div className="ppv11-bar-column" key={row.key}>
                <span className="ppv11-bar-value">{row.count}</span>
                <div className="ppv11-bar-track"><div className="ppv11-bar-fill"
                  style={{ height: `${row.count ? Math.max(8, row.count / maxDay * 100) : 0}%`, animationDelay: `${index * 50}ms` }} /></div>
                <span className="ppv11-bar-label">{row.label}</span>
              </div>
            ))}
          </div>
          <p className="ppv11-chart-foot">{sevenDayCounts.some(day => day.count)
            ? 'Counts include Admin-selected visits only.' : 'No selected visits during this period.'}</p>
        </Panel>

        <Panel className="ppv11-panel--activity" icon={Clock3} title="Recent Selected Visits"
          right={<button type="button" className="ppv11-refresh" onClick={onRefresh}>
            <RefreshCw size={14} /> Refresh</button>}>
          {recentVisits.length ? (
            <div className="ppv11-activity-list">
              {recentVisits.map((v, index) => (
                <button key={v.appointment_id} type="button" className="ppv11-activity-item"
                  onClick={() => openVisit(v.appointment_id)}>
                  <span className={`ppv11-activity-icon ppv11-activity-icon--${index % 3}`}>
                    <ClipboardList size={18} /></span>
                  <span className="ppv11-activity-copy"><strong>{patientName(v.patient)}</strong>
                    <small>Selected appointment #{v.appointment_id}</small></span>
                  <span className="ppv11-activity-date">{v.service_date}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="ppv11-empty ppv11-empty--activity"><span className="ppv11-empty-icon"><ShieldCheck size={28} /></span>
              <strong>No visits selected yet</strong><span>Admin-selected patients will appear here.</span></div>
          )}
        </Panel>
      </div>
      <div className="ppv11-security-note"><ShieldCheck size={15} />
        All dashboard data is limited to active Admin-selected appointments. No hospital-wide records are shown.
      </div>
    </div>
  )
}