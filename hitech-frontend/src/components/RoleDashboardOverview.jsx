import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, CalendarDays, CalendarCheck2, ClipboardList,
  Clock3, CreditCard, FlaskConical, HeartPulse, Package, PackageX,
  Pill, RefreshCw, ScanLine, Search, Stethoscope, Users, UserPlus,
  ReceiptText, CheckCircle2, TrendingUp, Wallet,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';
import './role-dashboard-overview.css';

// All requests are read-only and use only routes authorized for the given role.
// No cross-role statistics, fabricated totals, or privileged actions are introduced.
const path = (url, params = {}) => ({ url, params });
const number = (value) => value === 0 || (value != null && value !== '' && Number.isFinite(Number(value)))
  ? Number(value) : null;
const money = (value) => number(value) == null ? '—' : `PKR ${Number(value).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const count = (data) => {
  if (!data) return null;
  const n = number(data?.meta?.total ?? data?.total ?? data?.pagination?.total);
  if (n != null) return n;
  if (Array.isArray(data)) return data.length;
  if (Array.isArray(data?.doctors)) return data.doctors.length;
  return null;
};
const rows = (data) => Array.isArray(data?.data) ? data.data
  : Array.isArray(data?.doctors) ? data.doctors
  : Array.isArray(data?.transactions?.data) ? data.transactions.data
  : Array.isArray(data) ? data : [];
const display = (value) => (value == null || value === '' ? '—' : String(value));
const todayPK = () => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const roleSettings = (role, today) => {
  switch (role) {
    case 'receptionist':
      return {
        title: 'Front Desk Overview', subtitle: 'Patients, bookings and reception activity',
        sources: {
          patients: path('/patients', { page: 1 }),
          today: path('/appointments', { date: today, page: 1 }),
          waiting: path('/appointments', { date: today, status: 'waiting' }),
          invoices: path('/invoices'),
          unpaid: path('/invoices', { status: 'unpaid' }),
          daily: path('/payments/daily-report', { date: today }),
        },
        metrics: [
          ['Registered Patients', 'patients', 'count', Users, 'blue'],
          ["Today's Appointments", 'today', 'count', CalendarCheck2, 'green'],
          ['Waiting Today', 'waiting', 'count', Clock3, 'orange'],
          ['Unpaid Invoices', 'unpaid', 'count', ReceiptText, 'purple'],
          ["Today's Collections", 'daily', 'field:total_collected', Wallet, 'green'],
          ['Payments Today', 'daily', 'field:transaction_count', CreditCard, 'blue'],
        ],
        tasks: [
          ['Register Patient', 'modal:New Patient', UserPlus],
          ['Book Appointment', 'modal:New Appointment', CalendarDays],
          ['Search Patients', '/patients', Search],
          ['All Appointments', '/appointments', ClipboardList],
          ['View Invoices', '/invoices', ReceiptText],
          ['Daily Collection Report', '/daily-report', TrendingUp],
        ],
        feed: ['today', 'patients'], panels: ['Today’s Schedule', 'Recent Patients'],
        destination: ['/appointments', '/patients'],
      };
    case 'doctor':
      return {
        title: 'Clinical Overview', subtitle: 'Your appointments and clinical workload',
        sources: {
          today: path('/appointments', { date: today }),
          waiting: path('/appointments', { date: today, status: 'waiting' }),
          progress: path('/appointments', { date: today, status: 'in_progress' }),
          lab: path('/lab-requests', { status: 'pending' }),
        },
        metrics: [
          ["Today's Appointments", 'today', 'count', CalendarCheck2, 'blue'],
          ['Waiting Today', 'waiting', 'count', Clock3, 'orange'],
          ['In Progress Today', 'progress', 'count', Activity, 'green'],
          ['Pending Lab Requests', 'lab', 'count', FlaskConical, 'purple'],
        ],
        tasks: [
          ['Appointments', '/appointments', CalendarDays],
          ['Consultations', '/consultation', Stethoscope],
          ['Lab Requests', '/lab-requests', FlaskConical],
          ['Physiotherapy', '/physiotherapy', HeartPulse],
        ],
        feed: ['today', 'lab'], panels: ['Today’s Patients', 'Recent Lab Requests'],
        destination: ['/appointments', '/lab-requests'],
      };
    case 'laboratory_assistant':
      return {
        title: 'Laboratory Overview', subtitle: 'Test requests and sample processing',
        sources: {
          all: path('/lab-requests'), pending: path('/lab-requests', { status: 'pending' }),
          collected: path('/lab-requests', { status: 'sample_collected' }),
          processing: path('/lab-requests', { status: 'processing' }),
        },
        metrics: [
          ['Lab Requests', 'all', 'count', FlaskConical, 'blue'],
          ['Pending Samples', 'pending', 'count', Clock3, 'orange'],
          ['Samples Collected', 'collected', 'count', ClipboardList, 'purple'],
          ['Processing', 'processing', 'count', Activity, 'green'],
        ],
        tasks: [['Open Lab Requests', '/lab-requests', FlaskConical]],
        feed: ['pending', 'processing'], panels: ['Samples Awaiting Collection', 'In Processing'],
        destination: ['/lab-requests', '/lab-requests'],
      };
    case 'radiology_technician':
    case 'radiologist':
      return {
        title: role === 'radiologist' ? 'Radiologist Overview' : 'Imaging Operations',
        subtitle: 'Assigned imaging requests and reporting workflow',
        sources: {
          all: path('/radiology-requests'), pending: path('/radiology-requests', { status: 'pending' }),
          scans: path('/radiology-requests', { status: 'scan_in_progress' }),
          reports: path('/radiology-requests', { status: 'report_pending' }),
        },
        metrics: [
          ['Assigned Requests', 'all', 'count', ScanLine, 'blue'],
          ['Pending Scans', 'pending', 'count', Clock3, 'orange'],
          ['Scans In Progress', 'scans', 'count', Activity, 'purple'],
          ['Reports Pending', 'reports', 'count', ClipboardList, 'green'],
        ],
        tasks: [['Open Radiology Requests', '/radiology-requests', ScanLine]],
        feed: role === 'radiologist' ? ['reports', 'all'] : ['pending', 'scans'],
        panels: role === 'radiologist' ? ['Awaiting Reports', 'Recent Assigned Scans'] : ['Pending Imaging', 'In Progress'],
        destination: ['/radiology-requests', '/radiology-requests'],
      };
    case 'pharmacist':
      return {
        title: 'Pharmacy Overview', subtitle: 'Medicine inventory, dispensing and counter sales',
        sources: {
          inventory: path('/medicines', { per_page: 5 }),
          low: path('/medicines', { stock_status: 'low', per_page: 5 }),
          dispensed: path('/dispensing', { per_page: 5 }),
        },
        metrics: [
          ['Catalog Medicines', 'inventory', 'stat:total', Pill, 'blue'],
          ['Low Stock', 'inventory', 'stat:low_stock', PackageX, 'orange'],
          ['Out of Stock', 'inventory', 'stat:out_of_stock', Package, 'purple'],
          ['Dispensing Records', 'dispensed', 'count', ReceiptText, 'green'],
        ],
        tasks: [
          ['Medicines', '/medicines', Pill],
          ['Dispense Medicines', '/dispensing', Package],
          ['Walk-in Counter Sale', '/pharmacy/walk-in', ReceiptText],
        ],
        feed: ['low', 'dispensed'], panels: ['Low-Stock Medicines', 'Recent Dispensing'],
        destination: ['/medicines', '/dispensing'],
      };
    case 'cashier':
      return {
        title: 'Billing Overview', subtitle: 'Collections, invoices and outstanding balances',
        sources: {
          daily: path('/payments/daily-report', { date: today }),
          invoices: path('/invoices'), unpaid: path('/invoices', { status: 'unpaid' }),
          paid: path('/invoices', { status: 'paid' }),
        },
        metrics: [
          ["Today's Collections", 'daily', 'field:total_collected', Wallet, 'green'],
          ['Payments Today', 'daily', 'field:transaction_count', CreditCard, 'blue'],
          ['Unpaid Invoices', 'unpaid', 'count', Clock3, 'orange'],
          ['Paid Invoices', 'paid', 'count', CheckCircle2, 'purple'],
        ],
        tasks: [
          ['View Invoices', '/invoices', ReceiptText],
          ['Daily Report', '/daily-report', TrendingUp],
          ['Generate Invoice', 'modal:Generate Invoice', CreditCard],
        ],
        feed: ['invoices', 'daily'], panels: ['Recent Invoices', 'Today’s Payments'],
        destination: ['/invoices', '/daily-report'],
      };
    case 'physiotherapist':
      return {
        title: 'Physiotherapy Overview', subtitle: 'Care plans and treatment progress',
        sources: {
          all: path('/physiotherapy-plans'),
          active: path('/physiotherapy-plans', { status: 'active' }),
          completed: path('/physiotherapy-plans', { status: 'completed' }),
          discontinued: path('/physiotherapy-plans', { status: 'discontinued' }),
        },
        metrics: [
          ['Your Care Plans', 'all', 'count', HeartPulse, 'blue'],
          ['Active Plans', 'active', 'count', Activity, 'green'],
          ['Completed Plans', 'completed', 'count', CheckCircle2, 'purple'],
          ['Discontinued Plans', 'discontinued', 'count', ClipboardList, 'orange'],
        ],
        tasks: [['Open Physiotherapy', '/physiotherapy', HeartPulse]],
        feed: ['active', 'all'], panels: ['Active Treatment Plans', 'Recent Care Plans'],
        destination: ['/physiotherapy', '/physiotherapy'],
      };
    default:
      return null;
  }
};

function rowTitle(source, row) {
  if (source === 'patients') return row.full_name || row.name || 'Patient record';
  if (source === 'inventory' || source === 'low') return row.name || 'Medicine';
  if (source === 'daily') return row.patient_name || row.invoice_number || 'Payment';
  if (source === 'invoices') return row.invoice_number || 'Invoice';
  if (source === 'dispensed') return row.medicine?.name || row.patient?.full_name || 'Dispensing record';
  if (source === 'all' || source === 'active' || source === 'completed' || source === 'discontinued') {
    return row.patient?.full_name || row.patient_name || row.condition || row.test_type || row.scan_type || 'Record';
  }
  return row.patient?.full_name || row.patient_name || row.test_type || row.scan_type || 'Record';
}
function rowDetail(source, row) {
  if (source === 'patients') return row.patient_id || 'Registered patient';
  if (source === 'low') return `Stock: ${display(row.quantity)} · ${display(row.category || row.unit)}`;
  if (source === 'daily') return `${money(row.amount)} · ${display(row.payment_method)}`;
  if (source === 'invoices') return `${money(row.total_amount)} · ${display(row.status)}`;
  if (source === 'dispensed') return `${display(row.quantity_dispensed)} units · ${display(row.patient?.full_name)}`;
  if (source === 'today' || source === 'waiting' || source === 'progress') {
    return `${display(row.appointment_time || row.appointment_date)} · ${display(row.status)}`;
  }
  return display(row.status || row.condition || row.test_type || row.scan_type || row.created_at);
}
function metricValue(kind, data) {
  if (kind === 'count') return count(data);
  if (kind.startsWith('stat:')) return number(data?.stats?.[kind.slice(5)]);
  if (kind.startsWith('field:')) return number(data?.[kind.slice(6)]);
  return null;
}

export default function RoleDashboardOverview({ role }) {
  const [refresh, setRefresh] = useState(0);
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState(false);
  const date = todayPK();
  const settings = useMemo(() => roleSettings(role, date), [role, date]);

  useEffect(() => {
    let active = true;
    if (!settings) return undefined;
    setBusy(true);
    const entries = Object.entries(settings.sources);
    Promise.allSettled(entries.map(([, req]) => axiosClient.get(req.url, { params: req.params }))).then((settled) => {
      if (!active) return;
      const next = {};
      settled.forEach((result, index) => {
        next[entries[index][0]] = result.status === 'fulfilled'
          ? { data: result.value.data, error: '' }
          : { data: null, error: result.reason?.response?.status === 403 ? 'Not permitted for this role' : 'Data currently unavailable' };
      });
      setResults(next);
      setBusy(false);
    });
    return () => { active = false; };
  }, [settings, refresh]);

  if (!settings) return <div className="ht-role-state">Use your department menu to open its authorized work area.</div>;
  const renderTask = ([label, dest, Icon]) => dest.startsWith('modal:') ? (
    <button key={label} type="button" className="ht-role-task" onClick={() => window.dispatchEvent(new CustomEvent('ht-dashboard:quick-action', { detail: { title: dest.slice(6) } }))}>
      <span className="ht-role-task-icon"><Icon size={19}/></span>
      <span>{label}</span><ArrowRight size={15}/>
    </button>
  ) : (
    <Link key={label} to={dest} className="ht-role-task">
      <span className="ht-role-task-icon"><Icon size={19}/></span><span>{label}</span><ArrowRight size={15}/>
    </Link>
  );
  return (
    <div className="ht-role-overview" aria-busy={busy}>
      <div className="ht-role-heading">
        <div><h2>{settings.title}</h2><p>{settings.subtitle} · {date} (PKT)</p></div>
        <button type="button" className="ht-role-refresh" onClick={() => setRefresh((n) => n + 1)} disabled={busy}>
          <RefreshCw size={15} aria-hidden="true"/> Refresh data
        </button>
      </div>
      <section className="ht-role-stats" aria-label={`${settings.title} statistics`}>
        {settings.metrics.map(([label, source, kind, Icon, color]) => {
          const record = results[source];
          const n = metricValue(kind, record?.data);
          return (
            <article key={label} className={`ht-role-kpi ht-role-kpi--${color}`}>
              <div className="ht-role-kpi-icon"><Icon size={22}/></div>
              <div className="ht-role-kpi-info"><h3>{label}</h3><strong>{busy && !record ? '…' : kind === 'field:total_collected' ? money(n) : n == null ? '—' : n.toLocaleString('en-PK')}</strong>
                <small>{record?.error || (n == null && !busy ? 'No total available' : 'Live hospital records')}</small>
              </div>
            </article>
          );
        })}
      </section>
      <div className="ht-role-main-grid">
        <section className="ht-role-panel ht-role-quick-actions" aria-label="Quick actions">
          <div className="ht-role-panel-header"><h3><Activity size={19}/> Quick Actions</h3><span>Authorized workflows</span></div>
          <div className="ht-role-tasks">{settings.tasks.map(renderTask)}</div>
        </section>
        <section className="ht-role-panel" aria-label="Department status">
          <div className="ht-role-panel-header"><h3><ClipboardList size={19}/> Department Snapshot</h3><span>Live overview</span></div>
          <div className="ht-role-status-list">{settings.metrics.map(([label, source, kind]) => {
            const record = results[source];
            const n = metricValue(kind, record?.data);
            return <div className="ht-role-status" key={label}><span>{label}</span><strong>{kind === 'field:total_collected' ? money(n) : n == null ? '—' : n.toLocaleString('en-PK')}</strong></div>;
          })}</div>
        </section>
      </div>
      <div className="ht-role-main-grid ht-role-recent-grid">
        {settings.feed.map((source, i) => {
          const record = results[source];
          const data = source === 'daily' ? { data: record?.data?.transactions?.data } : record?.data;
          const values = rows(data).slice(0, 5);
          return (
            <section className="ht-role-panel" key={`${source}-${i}`}>
              <div className="ht-role-panel-header"><h3><ClipboardList size={19}/> {settings.panels[i]}</h3>
                <Link to={settings.destination[i]}>View All <ArrowRight size={14}/></Link>
              </div>
              {record?.error ? <p className="ht-role-empty" role="status">{record.error}. Use Refresh data to retry.</p>
                : busy && !record ? <p className="ht-role-empty">Loading records…</p>
                : values.length === 0 ? <p className="ht-role-empty">No records available in this view.</p>
                : <div className="ht-role-rows">{values.map((row, n) => (
                    <div className="ht-role-list-item" key={row.id ?? n}>
                      <div className="ht-role-list-icon"><CheckCircle2 size={17}/></div>
                      <div className="ht-role-list-text"><strong>{rowTitle(source, row)}</strong><span>{rowDetail(source, row)}</span></div>
                    </div>
                  ))}</div>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
