// HITECH_PRIVATE_VIEWER_FINAL_UNIFIED: dedicated read-only UI. Do not use general patient APIs.
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, UsersRound, Stethoscope, FlaskConical, ScanLine, Pill,
  ReceiptText, ClipboardList, Search, SlidersHorizontal, RotateCcw,
  RefreshCw, CalendarDays, CalendarCheck2, Activity, ChevronRight,
  Clock3, ArrowRight, ShieldCheck, X, Printer, FileText, Info,
  CheckCircle2, BarChart3, CalendarClock, FilterX, HeartPulse,
  ClipboardCheck, LoaderCircle, ArrowUpRight
} from 'lucide-react'
import { privateViewerGet } from '../api/privateViewerApi.js'
import { ViewerSupport, ViewerTopbar, ViewerHero } from '../components/PrivateViewerChrome.jsx'
import { ViewerBrand } from '../components/PrivateViewerLiveBrand.jsx'
import PrivateViewerPatientPrint from '../components/PrivateViewerPatientPrint.jsx'
import './private-patient-viewer.css'

const NAV = [
  { key: 'dashboard', title: 'Dashboard', icon: LayoutDashboard },
  { key: 'patients', title: 'Patients', icon: UsersRound },
  { key: 'consultations', title: 'Consultations', icon: Stethoscope },
  { key: 'labs', title: 'Lab Requests', icon: FlaskConical },
  { key: 'radiology', title: 'Radiology Requests', icon: ScanLine },
  { key: 'medicines', title: 'Medicines', icon: Pill },
  { key: 'invoices', title: 'Invoices & Print', icon: ReceiptText },
  { key: 'reports', title: 'Daily Reports', icon: ClipboardList },
]
const MODULE_TABS = ['consultations', 'labs', 'radiology', 'medicines', 'invoices']
const DETAIL_SECTIONS = [
  ['Consultations', 'consultations', Stethoscope],
  ['Lab requests', 'lab_requests', FlaskConical], ['Lab results', 'lab_results', ClipboardCheck],
  ['Radiology requests', 'radiology_requests', ScanLine], ['Radiology images', 'radiology_images', FileText],
  ['Prescriptions', 'prescriptions', Pill], ['Dispensed medicines', 'dispensed_medicines', HeartPulse],
  ['Invoices', 'invoices', ReceiptText], ['Invoice items', 'invoice_items', ClipboardList],
  ['Payments', 'payments', CheckCircle2],
]
const KEY_NAMES = {
  patient_id: 'Patient ID', appointment_id: 'Appointment ID', consultation_id: 'Consultation ID',
  lab_request_id: 'Lab request', medicine_name: 'Medicine', generic_name: 'Generic name',
  dosage: 'Dosage', frequency: 'Frequency', duration: 'Duration', instructions: 'Instructions',
  symptoms: 'Symptoms', diagnosis: 'Diagnosis', examination_notes: 'Examination notes',
  treatment_plan: 'Treatment plan', notes: 'Notes', doctor_id: 'Doctor ID',
  status: 'Status', request_type: 'Request type', test_name: 'Test name',
  amount: 'Amount', total_amount: 'Total', price: 'Price', quantity: 'Quantity',
  created_at: 'Created at', appointment_date: 'Appointment date',
}
const OMIT_FIELDS = new Set(['deleted_at', 'updated_at', 'password', 'remember_token', 'api_token', 'token'])
const IMPORTANT_FIELDS = ['diagnosis', 'medicine_name', 'test_name', 'status', 'symptoms', 'treatment_plan', 'dosage', 'amount', 'total_amount', 'notes']
const LOGO_ROLE = 'Private Patient Viewer'

function karachiDate(day = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(day)
  const part = key => parts.find(p => p.type === key)?.value || ''
  return `${part('year')}-${part('month')}-${part('day')}`
}
function cleanValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
function patientName(patient) {
  if (!patient) return 'Selected patient'
  return patient.name || patient.full_name || [patient.first_name, patient.last_name].filter(Boolean).join(' ').trim() ||
    patient.patient_code || `Patient #${patient.id || '—'}`
}
function niceKey(key) {
  return KEY_NAMES[key] || key.replaceAll('_', ' ').replace(/\b\w/g, ch => ch.toUpperCase())
}
function summaryFields(record, count = 3) {
  if (!record || typeof record !== 'object') return []
  const entries = Object.entries(record).filter(([key, value]) =>
    !OMIT_FIELDS.has(key) && value !== null && value !== '' &&
    typeof value !== 'object' && !key.endsWith('_id') && key !== 'id' && key !== 'created_at')
  return entries.sort(([a], [b]) => {
    const aa = IMPORTANT_FIELDS.indexOf(a)
    const bb = IMPORTANT_FIELDS.indexOf(b)
    return (aa < 0 ? 99 : aa) - (bb < 0 ? 99 : bb)
  }).slice(0, count)
}
function searchBlob(...parts) {
  return parts.flatMap(part => {
    if (!part) return []
    if (typeof part === 'object') return Object.entries(part).filter(([key]) => !OMIT_FIELDS.has(key))
      .map(([, value]) => typeof value === 'object' ? '' : String(value ?? ''))
    return [String(part)]
  }).join(' ').toLowerCase()
}
function sevenDays() {
  const [y, m, d] = karachiDate().split('-').map(Number)
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(y, m - 1, d - (6 - i)))
    return { key: dt.toISOString().slice(0, 10), label: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' }).format(dt) }
  })
}
function IconBtn({ children, icon: Icon, onClick, primary = false, subtle = false, disabled = false, className = '' }) {
  return <button type="button" disabled={disabled} onClick={onClick}
    className={`ppv-action-btn ${primary ? 'ppv-action-btn--primary' : ''} ${subtle ? 'ppv-action-btn--subtle' : ''} ${className}`}>
    {Icon && <Icon size={16} aria-hidden="true" />}{children}
  </button>
}
function EmptyState({ icon: Icon = ClipboardList, title = 'No records found', details = 'No authorized records match the current selection.', filtered = false }) {
  return <div className="ppv-empty"><span className="ppv-empty-mark"><Icon size={28} strokeWidth={1.6} /></span>
    <strong>{title}</strong><p>{details}</p>{filtered && <small>Clear filters to view all authorized records.</small>}
  </div>
}
function Kpi({ icon: Icon, label, value, note, tone = 'blue', onClick }) {
  const Inner = <><span className={`ppv-kpi-icon ppv-tone-${tone}`}><Icon size={23} strokeWidth={2} /></span>
    <span className="ppv-kpi-copy"><span className="ppv-kpi-label">{label}</span>
      <strong className="ppv-kpi-number">{value}</strong><span className="ppv-kpi-note">{note}</span></span>
    <span className={`ppv-kpi-line ppv-tone-${tone}`} /></>
  return onClick ? <button type="button" className="ppv-kpi ppv-kpi-button" onClick={onClick} aria-label={`Open ${label}: ${value}`}>{Inner}</button>
    : <div className="ppv-kpi">{Inner}</div>
}
function GlassPanel({ title, icon: Icon, right, children, className = '' }) {
  return <section className={`ppv-glass-panel ${className}`}>
    <header className="ppv-panel-heading"><h3><Icon size={19} />{title}</h3>{right}</header>{children}
  </section>
}
function RecordFields({ record, limit = 16 }) {
  const entries = Object.entries(record || {}).filter(([key, value]) => !OMIT_FIELDS.has(key) && value !== null && value !== '')
  return <div className="ppv-field-grid">{entries.slice(0, limit).map(([key, value]) =>
    <div className="ppv-field" key={key}><span>{niceKey(key)}</span><strong>{cleanValue(value)}</strong></div>
  )}</div>
}

export default function PrivatePatientViewer() {
  const [tab, setTab] = useState('dashboard')
  const [visits, setVisits] = useState([])
  const [records, setRecords] = useState([])
  const [report, setReport] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [selectedVisit, setSelectedVisit] = useState(null)
  const [printJob, setPrintJob] = useState(null)
  const [printBusy, setPrintBusy] = useState(false)
  const [visitLoading, setVisitLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [truncated, setTruncated] = useState(false)
  // HITECH_STEP18_PERIOD_REPORTS: daily, monthly, yearly, all authorized reports
  const [date, setDate] = useState(karachiDate)
  const [reportPeriod, setReportPeriod] = useState('daily')
  const [reportPage, setReportPage] = useState(1)
  const [reportQuery, setReportQuery] = useState('')
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [kind, setKind] = useState('all')
  const [status, setStatus] = useState('all')
  const [refreshTick, setRefreshTick] = useState(0)
  const [counts, setCounts] = useState({ loading: true, consultations: null, labs: null, radiology: null, medicines: null, invoices: null })

  const refresh = useCallback(() => setRefreshTick(tick => tick + 1), [])
  const loadVisits = useCallback(async () => {
    const data = await privateViewerGet('/visits')
    const rows = Array.isArray(data?.data) ? data.data : []
    setVisits(rows)
    setSelectedId(current => current !== null && !rows.some(row => String(row.appointment_id) === String(current)) ? null : current)
    return rows
  }, [])

  useEffect(() => {
    let valid = true
    setLoading(true)
    loadVisits().catch(e => { if (valid) { setVisits([]); setSelectedId(null); setError(e.response?.data?.message || e.message || 'Unable to load authorized visits.') } })
      .finally(() => { if (valid) setLoading(false) })
    return () => { valid = false }
  }, [loadVisits, refreshTick])

  // On refocus or periodically, revoke stale client-side detail views when Admin removes an assignment.
  useEffect(() => {
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    const timer = window.setInterval(() => { if (!document.hidden) refresh() }, 90_000)
    return () => { window.removeEventListener('focus', onFocus); window.clearInterval(timer) }
  }, [refresh])

  useEffect(() => {
    if (tab !== 'reports') return undefined
    const timer = window.setTimeout(() => {
      setReportPage(1)
      setReportQuery(search.trim())
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search, tab])

  useEffect(() => {
    let valid = true
    setRecords([])
    setTruncated(false)
    setReport(null)
    if (!MODULE_TABS.includes(tab) && tab !== 'reports') return () => { valid = false }
    setLoading(true)
    setError('')
    const parameters = new URLSearchParams({ period: reportPeriod, page: String(reportPage) })
    if (reportPeriod !== 'all') parameters.set('date', date)
    if (reportQuery) parameters.set('search', reportQuery)
    const uri = tab === 'reports' ? `/daily-report?${parameters.toString()}` : `/modules/${tab}`
    privateViewerGet(uri).then(result => {
      if (!valid) return
      if (tab === 'reports') setReport(result)
      else { setRecords(Array.isArray(result?.data) ? result.data : []); setTruncated(Boolean(result?.truncated)) }
    }).catch(e => { if (valid) setError(e.response?.data?.message || e.message || 'Unable to load authorized records.') })
      .finally(() => { if (valid) setLoading(false) })
    return () => { valid = false }
  }, [tab, date, reportPeriod, reportPage, reportQuery, refreshTick])

  useEffect(() => {
    let valid = true
    if (selectedId === null) { setSelectedVisit(null); return () => { valid = false } }
    setSelectedVisit(null)
    setVisitLoading(true)
    privateViewerGet(`/visits/${encodeURIComponent(selectedId)}`).then(result => {
      if (valid) setSelectedVisit(result?.data || null)
    }).catch(e => {
      if (!valid) return
      setSelectedId(null)
      setError(e.response?.data?.message || 'Visit is no longer selected by Admin.')
      refresh()
    }).finally(() => { if (valid) setVisitLoading(false) })
    return () => { valid = false }
  }, [selectedId, refreshTick, refresh])

  // All counts originate from existing read-only, appointment-scoped viewer endpoints.
  useEffect(() => {
    let valid = true
    if (tab !== 'dashboard') return () => { valid = false }
    if (!visits.length) {
      setCounts({ loading: false, consultations: 0, labs: 0, radiology: 0, medicines: 0, invoices: 0 })
      return () => { valid = false }
    }
    setCounts(old => ({ ...old, loading: true }))
    Promise.allSettled(MODULE_TABS.map(key => privateViewerGet(`/modules/${key}`))).then(results => {
      if (!valid) return
      const next = { loading: false }
      for (let i = 0; i < MODULE_TABS.length; i++) {
        const result = results[i]
        if (result.status !== 'fulfilled') { next[MODULE_TABS[i]] = null; continue }
        const rows = Array.isArray(result.value?.data) ? result.value.data : []
        const primary = { consultations: 'consultations', labs: 'lab_requests', radiology: 'radiology_requests', medicines: 'prescriptions', invoices: 'invoices' }[MODULE_TABS[i]]
        const number = rows.filter(row => row.type === primary).length
        next[MODULE_TABS[i]] = result.value?.truncated ? `${number}+` : number
      }
      setCounts(next)
    })
    return () => { valid = false }
  }, [tab, visits, refreshTick])

  useEffect(() => {
    if (selectedId === null) return undefined
    const onKey = e => { if (e.key === 'Escape') setSelectedId(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selectedId])

  // Re-authorize each print against the dedicated selected-visit endpoint. Never print cached, unscoped records.
  const printAuthorized = useCallback(async (appointmentId, mode = 'patient') => {
    if (printBusy || !appointmentId || !['patient', 'invoice'].includes(mode)) return
    setPrintBusy(true)
    setError('')
    try {
      const response = await privateViewerGet(`/visits/${encodeURIComponent(appointmentId)}`)
      const visit = response?.data
      if (!visit || String(visit.appointment_id) !== String(appointmentId)) {
        throw new Error('The selected appointment is no longer authorized.')
      }
      if (mode === 'invoice' && (!Array.isArray(visit.invoices) || visit.invoices.length === 0)) {
        throw new Error('No linked invoice is available for this selected visit.')
      }
      setPrintJob({ visit, mode, preparedAt: new Date().toISOString() })
    } catch (err) {
      setSelectedId(null)
      setError(err.response?.data?.message || err.message || 'Could not authorize this print.')
      refresh()
    } finally {
      setPrintBusy(false)
    }
  }, [printBusy, refresh])

  // Print just the standalone A4 letterhead. Images must finish loading before opening browser print.
  useEffect(() => {
    if (!printJob) return undefined
    let cancelled = false
    const closePrint = () => setPrintJob(null)
    window.addEventListener('afterprint', closePrint)
    const pictures = Array.from(document.querySelectorAll('.ppv-print-stage img'))
    Promise.all(pictures.map(pic => pic.complete ? Promise.resolve() : new Promise(done => {
      pic.addEventListener('load', done, { once: true })
      pic.addEventListener('error', done, { once: true })
    }))).then(() => {
      if (!cancelled) window.requestAnimationFrame(() => {
        if (!cancelled) window.print()
      })
    })
    return () => { cancelled = true; window.removeEventListener('afterprint', closePrint) }
  }, [printJob])

  const changeTab = key => {
    setTab(key); setSelectedId(null); setError(''); setSearch(''); setFromDate(''); setToDate(''); setKind('all'); setStatus('all'); setReportPage(1); setReportQuery('')
  }
  const openVisit = id => { setSelectedId(id); setError('') }
  const resetFilters = () => { setSearch(''); setFromDate(''); setToDate(''); setKind('all'); setStatus('all') }
  const today = karachiDate()
  const uniquePatients = new Set(visits.map(v => v.patient_id)).size
  const todayVisits = visits.filter(v => v.service_date === today)
  const title = NAV.find(n => n.key === tab)?.title || LOGO_ROLE
  const isFiltered = Boolean(search || fromDate || toDate || kind !== 'all' || status !== 'all')

  const availableTypes = useMemo(() => [...new Set(records.map(v => v.type).filter(Boolean))], [records])
  const availableStatuses = useMemo(() => {
    const values = (tab === 'patients' ? visits : records).map(v => tab === 'patients' ? v.appointment?.status : v.record?.status)
    return [...new Set(values.filter(Boolean).map(String))]
  }, [tab, visits, records])
  const filteredVisits = useMemo(() => visits.filter(v => {
    const dateKey = v.service_date || ''
    if (fromDate && dateKey < fromDate) return false
    if (toDate && dateKey > toDate) return false
    if (status !== 'all' && String(v.appointment?.status) !== status) return false
    return !search.trim() || searchBlob(v.appointment_id, v.patient, v.appointment).includes(search.trim().toLowerCase())
  }), [visits, search, fromDate, toDate, status])
  const filteredRecords = useMemo(() => records.filter(row => {
    const dateKey = row.service_date || ''
    if (fromDate && dateKey < fromDate) return false
    if (toDate && dateKey > toDate) return false
    if (kind !== 'all' && row.type !== kind) return false
    if (status !== 'all' && String(row.record?.status) !== status) return false
    return !search.trim() || searchBlob(row.appointment_id, row.patient, row.type, row.record).includes(search.trim().toLowerCase())
  }), [records, search, fromDate, toDate, kind, status])
  // Report search and pagination are server-side, after the selected-visit authorization scope.
  const reportRows = Array.isArray(report?.data) ? report.data : []
  const reportPagination = report?.pagination || { page: 1, last_page: 1, total: 0, per_page: 50 }
  const reportPeriodLabel = { daily: 'Daily', monthly: 'Monthly', yearly: 'Yearly', all: 'All Reports' }[reportPeriod]
  const reportDateLabel = reportPeriod === 'daily' ? date
    : reportPeriod === 'monthly' ? date.slice(0, 7)
      : reportPeriod === 'yearly' ? date.slice(0, 4) : 'All assigned dates'
  const changeReportPeriod = next => { setReportPeriod(next); setReportPage(1); setError('') }

  function renderToolbar({ withType = false, reportMode = false } = {}) {
    return <div className="ppv-filterbar" role="search" aria-label={`${title} filters`}>
      <div className="ppv-filter-search"><Search size={17} /><input aria-label={`Search ${title}`} value={search}
        onChange={e => setSearch(e.target.value)} placeholder="Search selected records..." /></div>
      {reportMode ? (reportPeriod === 'all'
        ? <span className="ppv-all-dates-chip"><CalendarCheck2 size={16} /> All assigned dates</span>
        : reportPeriod === 'yearly'
          ? <label className="ppv-filter-field">Year<select value={date.slice(0, 4)}
              onChange={e => { setDate(`${e.target.value}-01-01`); setReportPage(1) }}>
              {Array.from({ length: 101 }, (_, i) => String(2100 - i)).map(year => <option key={year} value={year}>{year}</option>)}
            </select></label>
          : reportPeriod === 'monthly'
            ? <label className="ppv-filter-field">Month<input type="month" value={date.slice(0, 7)}
                onChange={e => { if (/^\d{4}-\d{2}$/.test(e.target.value)) { setDate(`${e.target.value}-01`); setReportPage(1) } }} /></label>
            : <label className="ppv-filter-field">Service date<input type="date" value={date}
                onChange={e => { setDate(e.target.value); setReportPage(1) }} /></label>) : <>
        <label className="ppv-filter-field">From<input type="date" value={fromDate} max={toDate || undefined} onChange={e => setFromDate(e.target.value)} /></label>
        <label className="ppv-filter-field">To<input type="date" value={toDate} min={fromDate || undefined} onChange={e => setToDate(e.target.value)} /></label>
        {withType && availableTypes.length > 1 && <label className="ppv-filter-field">Type<select value={kind} onChange={e => setKind(e.target.value)}>
          <option value="all">All types</option>{availableTypes.map(value => <option value={value} key={value}>{niceKey(value)}</option>)}
        </select></label>}
        {availableStatuses.length > 0 && <label className="ppv-filter-field">Status<select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All statuses</option>{availableStatuses.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>}
      </>}
      <IconBtn icon={RotateCcw} subtle onClick={reportMode ? () => { setDate(karachiDate()); setReportPeriod('daily'); setReportPage(1); setReportQuery(''); resetFilters() } : resetFilters}>Clear</IconBtn>
      <IconBtn icon={RefreshCw} onClick={refresh}>Refresh</IconBtn>
    </div>
  }

  function renderVisitTable(rows = filteredVisits) {
    return <div className="ppv-table-card"><div className="ppv-table-meta"><span><ShieldCheck size={15} /> Admin-selected visits only</span><strong>{rows.length} shown</strong></div>
      {rows.length ? <div className="ppv-table-scroll"><table className="ppv-polished-table"><thead><tr>
        <th>Appointment</th><th>Patient</th><th>Service date</th><th>Status</th><th>Action</th>
      </tr></thead><tbody>{rows.map(v => <tr key={v.appointment_id} tabIndex={0} className="ppv-clickable-row"
        aria-label={`View selected visit ${v.appointment_id} for ${patientName(v.patient)}`}
        onClick={() => openVisit(v.appointment_id)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVisit(v.appointment_id) } }}>
        <td><span className="ppv-visit-tag">#{v.appointment_id}</span></td>
        <td><span className="ppv-patient-cell"><span className="ppv-patient-avatar"><UsersRound size={17} /></span><span><strong>{patientName(v.patient)}</strong><small>{v.patient?.patient_code || `ID ${v.patient_id}`}</small></span></span></td>
        <td><span className="ppv-cell-with-icon"><CalendarDays size={15} />{v.service_date || '—'}</span></td>
        <td><span className="ppv-status-pill">{v.appointment?.status || 'Selected'}</span></td>
        <td><span className="ppv-open-indicator">View details <ArrowUpRight size={15} /></span></td>
      </tr>)}</tbody></table></div> : <EmptyState icon={isFiltered ? FilterX : UsersRound}
        title={isFiltered ? 'No matching selected visits' : 'No selected visits yet'}
        details={isFiltered ? 'Try clearing your search or date filters.' : 'Ask Admin to select a visit in Hospital Settings. This account cannot browse the full patient database.'}
        filtered={isFiltered} />}
    </div>
  }

  function renderModuleTable() {
    return <div className="ppv-table-card">
      <div className="ppv-table-meta"><span><ShieldCheck size={15} /> Linked to currently selected appointments only</span>
        <strong>{filteredRecords.length} of {records.length} records</strong></div>
      {filteredRecords.length ? <div className="ppv-table-scroll"><table className="ppv-polished-table ppv-module-table"><thead><tr>
        <th>Visit</th><th>Patient</th><th>Service date</th><th>Record type</th><th>Details</th><th>Action</th>
      </tr></thead><tbody>{filteredRecords.map((row, i) => <tr key={`${row.appointment_id}-${row.type}-${row.record?.id || i}`}
        className="ppv-clickable-row" tabIndex={0}
        onClick={() => openVisit(row.appointment_id)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVisit(row.appointment_id) } }}>
        <td><span className="ppv-visit-tag">#{row.appointment_id}</span></td>
        <td><strong>{patientName(row.patient)}</strong></td>
        <td className="ppv-nowrap">{row.service_date || '—'}</td>
        <td><span className="ppv-type-pill">{niceKey(row.type || 'record')}</span></td>
        <td><div className="ppv-record-teaser">{summaryFields(row.record, 4).map(([key, value]) =>
          <span key={key}><b>{niceKey(key)}:</b> {cleanValue(value)}</span>)}
          {!summaryFields(row.record, 4).length && <span>Open visit for detailed information</span>}</div></td>
        <td>{tab === 'invoices' && row.type === 'invoices'
          ? <button type="button" className="ppv-invoice-print-btn" disabled={printBusy}
              onClick={e => { e.stopPropagation(); printAuthorized(row.appointment_id, 'invoice') }}>
              <Printer size={15} /> Print invoice
            </button>
          : <span className="ppv-open-indicator">Open <ArrowRight size={15} /></span>}</td>
      </tr>)}</tbody></table></div> : <EmptyState icon={isFiltered ? FilterX : NAV.find(n => n.key === tab)?.icon}
        title={isFiltered ? 'No records match these filters' : `No ${title.toLowerCase()} linked yet`}
        details={isFiltered ? 'Try clearing filters to see other authorized records.' : 'Any directly linked records for Admin-selected appointments will appear here.'} filtered={isFiltered} />}
    </div>
  }

  function renderReport() {
    const total = report?.totals || {}
    const reportMetrics = [
      ['Patients', 'patients', UsersRound, 'blue'], ['Visits', 'visits', CalendarCheck2, 'teal'],
      ['Consultations', 'consultations', Stethoscope, 'rose'], ['Labs', 'lab_requests', FlaskConical, 'violet'],
      ['Radiology', 'radiology_requests', ScanLine, 'blue'], ['Prescriptions', 'prescriptions', Pill, 'amber'],
      ['Invoices', 'invoices', ReceiptText, 'teal'],
    ]
    const isSearching = reportQuery !== search.trim()
    const periodTabs = [
      ['daily', 'Daily', CalendarDays],
      ['monthly', 'Monthly', CalendarCheck2],
      ['yearly', 'Yearly', BarChart3],
      ['all', 'All Reports', ClipboardList],
    ]
    return <>
      <div className="ppv-period-switch" role="group" aria-label="Report period">
        {periodTabs.map(([key, label, Icon]) => <button type="button" key={key}
          className={`ppv-period-option ${reportPeriod === key ? 'is-active' : ''}`}
          aria-pressed={reportPeriod === key} onClick={() => changeReportPeriod(key)}>
          <Icon size={17} />{label}
        </button>)}
      </div>
      <div className="ppv-report-actions">{renderToolbar({ reportMode: true })}
        <IconBtn icon={Printer} primary disabled={!report || loading} onClick={() => window.print()}>
          Print report page
        </IconBtn>
      </div>
      {report && <>
        <section className="ppv-report-heading"><span><CalendarCheck2 size={18} />
          {reportPeriod === 'all' ? 'All Reports · Selected visits' : `${reportPeriodLabel} selected visits report`}</span>
          <strong>{reportDateLabel}</strong></section>
        <div className="ppv-report-kpis">{reportMetrics.map(([label, key, Icon, tone]) =>
          <Kpi key={key} label={label} icon={Icon} tone={tone} value={total[key] ?? 0} note="Selected visits only" />)}</div>
        <div className="ppv-table-card ppv-report-table">
          <div className="ppv-table-meta"><span><ShieldCheck size={15} /> Authorized {reportPeriodLabel.toLowerCase()} report
            {reportQuery && <> · search: {reportQuery}</>}</span>
            <strong>{reportPagination.total} visit(s) · page {reportPagination.page} of {reportPagination.last_page}</strong></div>
          {isSearching && <div className="ppv-loading">Updating search results...</div>}
          {reportRows.length ? <div className="ppv-table-scroll"><table className="ppv-polished-table"><thead><tr>
            <th>Visit</th><th>Patient</th><th>Service date</th><th>Consultations</th><th>Labs</th>
            <th>Radiology</th><th>Prescriptions</th><th>Invoices</th>
          </tr></thead><tbody>{reportRows.map(row => <tr className="ppv-clickable-row" tabIndex={0} key={row.appointment_id}
            onClick={() => openVisit(row.appointment_id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVisit(row.appointment_id) } }}>
            <td><span className="ppv-visit-tag">#{row.appointment_id}</span></td><td><strong>{patientName(row.patient)}</strong></td>
            <td>{row.service_date || '—'}</td>
            <td>{row.consultations ?? 0}</td><td>{row.lab_requests ?? 0}</td>
            <td>{row.radiology_requests ?? 0}</td><td>{row.prescriptions ?? 0}</td><td>{row.invoices ?? 0}</td>
          </tr>)}</tbody></table></div> : <EmptyState icon={ClipboardList}
            title={reportQuery ? 'No matching selected visits' : `No authorized visits in this ${reportPeriod === 'all' ? 'report' : 'period'}`}
            details={reportQuery ? 'Change the search or clear filters.' : 'Admin-selected visits for this period will appear here.'} />}
          {reportPagination.last_page > 1 && <div className="ppv-report-pagination" aria-label="Report page navigation">
            <span>Showing up to {reportPagination.per_page} visits per page. Totals cover all matching selected visits.</span>
            <div>
              <IconBtn subtle disabled={loading || reportPage <= 1} onClick={() => setReportPage(page => Math.max(1, page - 1))}>Previous</IconBtn>
              <span>Page {reportPagination.page} / {reportPagination.last_page}</span>
              <IconBtn subtle disabled={loading || reportPage >= reportPagination.last_page}
                onClick={() => setReportPage(page => page + 1)}>Next</IconBtn>
            </div>
          </div>}
        </div>
        <p className="ppv-safe-note"><ShieldCheck size={15} /> Totals reflect the selected period and authorized appointments only.
          {reportPagination.last_page > 1 ? ' Printing includes only the currently displayed report page.' : ''}
        </p>
      </>}
    </>
  }

  const days = sevenDays()
  const maxCount = Math.max(1, ...days.map(day => visits.filter(v => v.service_date === day.key).length))
  const dashboardMetrics = [
    [UsersRound, 'Selected Patients', uniquePatients, 'Unique approved patients', 'blue', 'patients'],
    [CalendarCheck2, 'Selected Visits', visits.length, 'Currently authorized', 'teal', 'patients'],
    [CalendarClock, "Today's Visits", todayVisits.length, 'Pakistan local date', 'rose', 'patients'],
    [FlaskConical, 'Lab Requests', counts.loading ? '…' : counts.labs ?? '—', 'Linked lab orders', 'violet', 'labs'],
    [ReceiptText, 'Invoices', counts.loading ? '…' : counts.invoices ?? '—', 'Available to print', 'amber', 'invoices'],
  ]
  const secondaryMetrics = [
    [Stethoscope, 'Consultations', counts.consultations, 'consultations'],
    [ScanLine, 'Radiology Requests', counts.radiology, 'radiology'],
    [Pill, 'Prescriptions', counts.medicines, 'medicines'],
  ]

  return <div className="ppv-root ppv-final-root">
    <aside className="ppv-sidebar ppv-final-sidebar"><ViewerBrand />
      <nav aria-label="Private patient viewer navigation">{NAV.map(n => <button key={n.key} type="button"
        className={tab === n.key ? 'active' : ''} aria-current={tab === n.key ? 'page' : undefined}
        onClick={() => changeTab(n.key)}><n.icon size={17} strokeWidth={1.85} /><span>{n.title}</span></button>)}</nav>
      <ViewerSupport />
    </aside>
    <main className={`ppv-main ppv-final-main ${tab === 'dashboard' ? 'ppv-main--dashboard' : ''}`}>
      <ViewerTopbar sections={NAV} onNavigate={changeTab} />
      <ViewerHero visible={tab === 'dashboard'} />
      {tab === 'dashboard' ? <div className="ppv-dashboard-view">
        <div className="ppv-main-kpis">{dashboardMetrics.map(([Icon, label, value, note, tone, target]) =>
          <Kpi key={label} icon={Icon} label={label} value={value} note={note} tone={tone} onClick={() => changeTab(target)} />)}</div>
        <div className="ppv-mini-kpis">{secondaryMetrics.map(([Icon, label, value, target]) =>
          <button type="button" key={label} onClick={() => changeTab(target)}><span><Icon size={19} /></span>
            <strong>{counts.loading ? '…' : value ?? '—'}</strong><span>{label}</span><ArrowUpRight size={15} /></button>)}</div>
        {error && <div className="ppv-feedback ppv-feedback--error" role="alert">{error}</div>}
        <div className="ppv-analytics-grid">
          <GlassPanel title="Today's Selected Visits" icon={CalendarDays} right={<small>{today} · {todayVisits.length} visit(s)</small>}>
            {todayVisits.length ? <div className="ppv-panel-list">{todayVisits.slice(0, 6).map(v =>
              <button type="button" key={v.appointment_id} onClick={() => openVisit(v.appointment_id)}>
                <span className="ppv-list-icon"><Stethoscope size={18} /></span><span><strong>{patientName(v.patient)}</strong><small>Visit #{v.appointment_id} · {v.service_date}</small></span><ChevronRight size={16} />
              </button>)}</div> : <EmptyState icon={CalendarCheck2} title="No selected visits today" details="Today's approved appointments will appear here." />}
          </GlassPanel>
          <GlassPanel title="Patient Statistics" icon={BarChart3} right={<span className="ppv-panel-chip">Last 7 days</span>}>
            <p className="ppv-chart-subtitle">Authorized visits · {days[0].key} to {days[6].key}</p>
            <div className="ppv-chart" role="img" aria-label={`Selected visits: ${days.map(d => `${d.label} ${visits.filter(v => v.service_date === d.key).length}`).join(', ')}`}>
              {days.map(day => { const num = visits.filter(v => v.service_date === day.key).length
                return <div className="ppv-chart-column" key={day.key}><span>{num}</span><div><i style={{ height: `${num ? Math.max(5, 100 * num / maxCount) : 0}%` }} /></div><small>{day.label}</small></div>
              })}
            </div><p className="ppv-chart-note">Counts include Admin-selected visits only.</p>
          </GlassPanel>
          <GlassPanel title="Recent Selected Visits" icon={Clock3} right={<button type="button" className="ppv-panel-refresh" onClick={refresh}><RefreshCw size={15} /> Refresh</button>}>
            {visits.length ? <div className="ppv-panel-list">{visits.slice(0, 6).map(v =>
              <button type="button" key={v.appointment_id} onClick={() => openVisit(v.appointment_id)}>
                <span className="ppv-list-icon ppv-list-icon--teal"><ClipboardList size={17} /></span><span><strong>{patientName(v.patient)}</strong><small>Visit #{v.appointment_id} · {v.service_date}</small></span><ArrowRight size={15} />
              </button>)}</div> : <EmptyState icon={ShieldCheck} title="No visits selected" details="Admin-selected visits will appear here." />}
          </GlassPanel>
        </div><p className="ppv-safe-note"><ShieldCheck size={15} /> All information is limited to currently selected visits. No hospital-wide data is displayed.</p>
      </div> : <div className="ppv-subpage">
        <header className="ppv-page-header"><div><div className="ppv-eyebrow">{LOGO_ROLE}</div><h1>{title}</h1>
          <p>{tab === 'patients' ? 'Search and open only Admin-selected appointments.' : tab === 'reports' ? 'Daily, monthly, yearly and all-date summaries of authorized patient visits.' : 'Read-only records directly linked to selected appointments.'}</p></div>
          <span className="ppv-page-icon">{(() => { const Icon = NAV.find(n => n.key === tab)?.icon || Activity; return <Icon size={26} /> })()}</span></header>
        {error && <div className="ppv-feedback ppv-feedback--error" role="alert">{error}</div>}
        {loading && <div className="ppv-loading"><LoaderCircle size={16} className="ppv-spin" /> Loading authorized records...</div>}
        {tab === 'patients' && <>{renderToolbar()}<div className="ppv-section-line"><h2>Selected patient visits</h2><small>{filteredVisits.length} of {visits.length} selected</small></div>{renderVisitTable()}</>}
        {MODULE_TABS.includes(tab) && <>{renderToolbar({ withType: true })}<div className="ppv-section-line"><h2>{title}</h2><div className="ppv-section-actions"><span className="ppv-type-pill"><ShieldCheck size={14} /> Selected visits only</span>
          {tab === 'invoices' && <span className="ppv-safe-note">Open an authorized invoice row to print its original letterhead format.</span>}</div></div>
          {truncated && <div className="ppv-feedback"><Info size={16} /> List reached the API display limit; open a selected visit to see linked records.</div>}{renderModuleTable()}</>}
        {tab === 'reports' && renderReport()}
      </div>}
    </main>
    {selectedId !== null && <div className="ppv-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedId(null) }}>
      <section className="ppv-detail-drawer" role="dialog" aria-modal="true" aria-label={`Selected visit ${selectedId}`}>
        <header className="ppv-drawer-head"><span className="ppv-drawer-icon"><ClipboardCheck size={21} /></span><div><small>AUTHORIZED PATIENT VISIT</small><h2>Visit #{selectedId}</h2></div>
          <button type="button" aria-label="Close visit details" className="ppv-close-btn" onClick={() => setSelectedId(null)}><X size={20} /></button></header>
        {visitLoading ? <div className="ppv-modal-loading"><LoaderCircle className="ppv-spin" size={24} /> Loading selected visit...</div>
          : selectedVisit && <div className="ppv-drawer-scroll"><div className="ppv-detail-patient"><span className="ppv-detail-avatar"><UsersRound size={25} /></span>
              <div><strong>{patientName(selectedVisit.patient)}</strong><small>Appointment #{selectedVisit.appointment_id} · {selectedVisit.service_date || '—'}</small></div>
              <span className="ppv-status-pill"><ShieldCheck size={13} /> Authorized</span></div>
            <div className="ppv-detail-summary"><span><CalendarDays size={15} /> Service date <b>{selectedVisit.service_date || '—'}</b></span>
              <span><UsersRound size={15} /> Patient ID <b>{selectedVisit.patient_id}</b></span></div>
            {selectedVisit.patient && <details className="ppv-detail-group"><summary><UsersRound size={18} /> Patient profile <span>View</span><ChevronRight size={16} /></summary><RecordFields record={selectedVisit.patient} limit={14} /></details>}
            {selectedVisit.appointment && <details className="ppv-detail-group"><summary><CalendarCheck2 size={18} /> Appointment <span>View</span><ChevronRight size={16} /></summary><RecordFields record={selectedVisit.appointment} limit={14} /></details>}
            {DETAIL_SECTIONS.map(([label, field, Icon]) => <details key={field} className="ppv-detail-group" open={field === 'consultations'}>
              <summary><Icon size={18} /> {label}<span>{selectedVisit[field]?.length || 0} record(s)</span><ChevronRight size={16} /></summary>
              {selectedVisit[field]?.length ? selectedVisit[field].slice(0, 60).map((record, i) =>
                <article key={record.id || i} className="ppv-detail-record"><div className="ppv-detail-record-head">{niceKey(field)} #{record.id || i + 1}</div>
                  <RecordFields record={record} limit={24} /></article>) : <div className="ppv-detail-empty">No directly linked records found for this visit.</div>}
              {(selectedVisit[field]?.length || 0) > 60 && <div className="ppv-detail-empty">Showing first 60 records in this section.</div>}
            </details>)}
          </div>}
        <footer className="ppv-drawer-foot"><span><ShieldCheck size={15} /> Read-only selected visit</span>
          <IconBtn icon={Printer} disabled={!selectedVisit || printBusy} onClick={() => printAuthorized(selectedId, 'patient')}>Print patient form</IconBtn>
          {selectedVisit?.invoices?.length > 0 && <IconBtn icon={Printer} disabled={printBusy}
            onClick={() => printAuthorized(selectedId, 'invoice')}>Print invoice</IconBtn>}
          <IconBtn primary onClick={() => setSelectedId(null)}>Close</IconBtn></footer>
      </section>
    </div>}
    {printJob && <PrivateViewerPatientPrint job={printJob} />}
  </div>
}
