
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  FileDown,
  FlaskConical,
  Mail,
  Printer,
  ReceiptText,
  RefreshCw,
  ScanLine,
  Stethoscope,
  Users,
  AlertTriangle,
} from 'lucide-react';

import axiosClient from '../api/axiosClient.js';

import {
  getDashboardReport,
  getPatientsReport,
  getAppointmentsReport,
  getRevenueReport,
  getPharmacyReport,
  getLaboratoryReport,
  getRadiologyReport,
} from '../api/reports.js';

import './daily-report-reference.css';


import './daily-report-responsive.css';
import './daily-report-patch.css';

const CashierDailyReport = lazy(() => import('./CashierDailyReport.jsx'));

const downloadReportPdf = async (...args) => {
  const module = await import('../utils/dailyReportExports.js');
  return module.downloadReportPdf(...args);
};

const downloadReportExcel = async (...args) => {
  const module = await import('../utils/dailyReportExports.js');
  return module.downloadReportExcel(...args);
};

const COLORS = [
  '#2488f8',
  '#13c998',
  '#b65cf7',
  '#ffa364',
  '#91a9c3',
  '#526fd6',
];

const METHODS = [
  ['all', 'All Payment Methods'],
  ['cash', 'Cash'],
  ['card', 'Card'],
  ['bank_transfer', 'Bank Transfer'],
  ['insurance', 'Insurance'],
  ['reference', 'Reference'],
  ['free', 'Free / Waived'],
];

const fmt = (value) =>
  Number(value || 0).toLocaleString('en-PK', {
    maximumFractionDigits: 2,
  });

const money = (value) => `PKR ${fmt(value)}`;

const valid = (value) =>
  value !== null &&
  value !== undefined &&
  Number.isFinite(Number(value));

function localToday() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const get = (name) =>
    parts.find((part) => part.type === name)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

function offsetDate(day, offset) {
  const date = new Date(`${day}T12:00:00Z`);

  date.setUTCDate(
    date.getUTCDate() - offset
  );

  return date.toISOString().slice(0, 10);
}

function displayDate(day) {
  return new Date(
    `${day}T12:00:00Z`
  ).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function responseOf(settled) {
  return settled?.status === 'fulfilled'
    ? settled.value?.data || null
    : null;
}

                                          
function safeCsvValue(value) {
  let output = String(value ?? '');

  if (/^\s*[=+@-]/.test(output)) {
    output = `'${output}`;
  }

  return `"${output.replace(/"/g, '""')}"`;
}

function exportCsv(day, rows, collections) {
  const data = [
    [
      'HI TECH DIAGNOSTIC CENTRE',
      'Daily Services Summary',
    ],
    ['Report Date', day],
    ['Recorded Collections', collections],
    [
      'Note',
      'Service amounts are gross billed before invoice discounts, not cash collected',
    ],
    [],
    [
      'Service',
      'Department / Category',
      'Items',
      'Gross Billed (PKR)',
    ],
    ...rows.map((row) => [
      row.service,
      row.department,
      row.count,
      row.gross_billed,
    ]),
  ];

  const csv =
    '\ufeff' +
    data
      .map((row) => row.map(safeCsvValue).join(','))
      .join('\r\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8',
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = `hitech-daily-report-${day}.csv`;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

                                                        
           
                                                        


function exportUnifiedCsv(report) {
  const { daily, rows, payments, collected, scope, date } = report;
  if (!daily) return;
  const period = daily.period || (scope === 'all' ? 'all-records' : 'daily');
  const from = daily.date_from || date;
  const to = daily.date_to || date;
  const summary = daily.summary || {};
  const values = [
    ['HI TECH DIAGNOSTIC CENTRE', 'OPERATIONAL AND FINANCIAL REPORT'],
    ['Report Period', period],
    ['Date From', from],
    ['Date To', to],
    ['Generated At', daily.generated_at],
    [],
    ['Metric', 'Value'],
    ['Total Registered Patients (All Time)', summary.patients_total_all_time],
    ['New Patients', summary.new_patients?.value],
    ['Consultations', summary.consultations?.value],
    ['Laboratory Requests', summary.lab_tests?.value],
    ['Radiology Requests', summary.radiology_scans?.value],
    ['Appointments', daily.appointments?.total],
    ['Gross Billed (PKR)', rows.reduce((sum, row) => sum + Number(row.gross_billed || 0), 0)],
    ['Selected Recorded Collections (PKR)', collected],
    [],
    ['Service', 'Department', 'Count', 'Gross Billing (PKR)'],
    ...rows.map((row) => [row.service, row.department, row.count, row.gross_billed]),
    [],
    ['Payment Method', 'Transactions', 'Recorded Amount (PKR)', 'Included In Collections'],
    ...payments.map((row) => [
      row.method,
      row.transaction_count,
      row.recorded_amount,
      row.included_in_collections ? 'Yes' : 'No',
    ]),
    [],
    ['Note', 'Gross billing is different from recorded collections.'],
    ['Note', 'Refunded and free/waived payments are excluded from collections.'],
    ['Note', 'Historical values can change after subsequent refunds.'],
  ];
  const content = '\ufeff' + values.map((row) => row.map(safeCsvValue).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hitech-' + period + '-' + from + '-to-' + to + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function Kpi({
  title,
  value,
  icon: Icon,
  theme,
  metric,
  hint,
  asMoney = false,
}) {
  const hasComparison =
    metric?.comparison_available &&
    valid(metric?.percent_change);

  const change = Number(
    metric?.difference || 0
  );

  return (
    <article className={`dr-kpi dr-kpi-${theme}`}>
      <span className="dr-kpi-icon">
        <Icon size={25} />
      </span>

      <div className="dr-kpi-info">
        <small>{title}</small>

        <strong>
          {value === null || value === undefined
            ? '—'
            : asMoney
              ? money(value)
              : fmt(value)}
        </strong>

        <span
          className={
            hasComparison
              ? change < 0
                ? 'dr-negative'
                : 'dr-positive'
              : ''
          }
        >
          {hasComparison
            ? `${
                change > 0
                  ? '↑ +'
                  : change < 0
                    ? '↓ '
                    : ''
              }${metric.percent_change}% vs yesterday`
            : hint || 'Actual hospital records'}
        </span>
      </div>

      <span className="dr-kpi-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    </article>
  );
}

                                                        
        
                                                        

function Panel({
  title,
  children,
  className = '',
}) {
  return (
    <section className={`dr-card ${className}`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

                                                        
                          
                                                        

function PatientLine({ rows, allTime = false }) {
  if (!rows?.length) {
    return (
      <div className="dr-chart-empty">
        Daily patient-flow data is unavailable
        until the date-wise API works.
      </div>
    );
  }

  const values = rows.map((row) =>
    Number(row.value || 0)
  );

  const peak = Math.max(1, ...values);

  const x = (index) =>
    36 +
    (index / Math.max(rows.length - 1, 1)) *
      520;

  const y = (value) =>
    167 - (value / peak) * 133;

  const path = values
    .map(
      (value, index) =>
        `${index ? 'L' : 'M'} ${x(index)} ${y(value)}`
    )
    .join(' ');

  const area = `
    ${path}
    L ${x(rows.length - 1)} 167
    L 36 167 Z
  `;

  return (
    <div className="dr-line-chart">
      <svg
        viewBox="0 0 590 210"
        role="img"
        aria-label="Patient registrations by hour"
      >
        <defs>
          <linearGradient
            id="dr-flow"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#3895f9"
              stopOpacity=".26"
            />

            <stop
              offset="100%"
              stopColor="#3895f9"
              stopOpacity=".02"
            />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((tick) => {
          const value = (peak * tick) / 4;

          return (
            <g key={tick}>
              <line
                x1="36"
                x2="556"
                y1={y(value)}
                y2={y(value)}
                stroke="#e8eef6"
              />

              <text
                x="26"
                y={y(value) + 4}
                textAnchor="end"
              >
                {Math.round(value)}
              </text>
            </g>
          );
        })}

        <path
          d={area}
          fill="url(#dr-flow)"
        />

        <path
          d={path}
          fill="none"
          stroke="#1478ef"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {values.map(
          (value, index) =>
            (index % 3 === 0 ||
              index === values.length - 1) && (
              <circle
                key={index}
                cx={x(index)}
                cy={y(value)}
                r="3.5"
                fill="#fff"
                stroke="#1478ef"
                strokeWidth="2"
              >
                <title>
                  {rows[index].hour}: {value}
                </title>
              </circle>
            )
        )}

        {rows.map(
          (row, index) =>
            (index % 4 === 0 ||
              index === rows.length - 1) && (
              <text
                key={index}
                x={x(index)}
                y="194"
                textAnchor="middle"
              >
                {row.hour}
              </text>
            )
        )}
      </svg>

      <p>
{allTime
  ? 'Registrations by hour across all saved records'
  : 'New registrations by hour (not hospital arrivals)'}
      </p>
    </div>
  );
}

                                                        
                       
                                                        

function Donut({ rows }) {
  const nonZero = rows.filter(
    (row) => Number(row.gross_billed || 0) > 0
  );

  const total = nonZero.reduce(
    (sum, row) =>
      sum + Number(row.gross_billed),
    0
  );

  let accumulated = 0;

  const gradient = nonZero
    .map((row, index) => {
      const from = accumulated;

      accumulated +=
        (Number(row.gross_billed) / total) * 100;

      return `${
        COLORS[index % COLORS.length]
      } ${from}% ${accumulated}%`;
    })
    .join(',');

  return (
    <div className="dr-donut-area">
      <div
        className="dr-donut"
        style={{
          background: total
            ? `conic-gradient(${gradient})`
            : '#e8eff8',
        }}
      >
        <div className="dr-donut-center">
          <strong>
            {fmt(
              rows.reduce(
                (sum, row) =>
                  sum + Number(row.count || 0),
                0
              )
            )}
          </strong>

          <small>Billed Items</small>
        </div>
      </div>

      <div className="dr-donut-legend">
        {rows.map((row, index) => (
          <div key={row.item_type}>
            <i
              style={{
                background:
                  COLORS[index % COLORS.length],
              }}
            />

            <span>{row.service}</span>

            <b>
              {total
                ? Math.round(
                    (Number(row.gross_billed || 0) /
                      total) *
                      100
                  )
                : 0}
              %
            </b>
          </div>
        ))}
      </div>
    </div>
  );
}

                                                        
                    
                                                        

function RevenueBars({ rows }) {
  const list = rows.slice(0, 6);

  const peak = Math.max(
    1,
    ...list.map((row) =>
      Number(row.gross_billed || 0)
    )
  );

  return (
    <div className="dr-bars-chart">
      {list.map((row, index) => (
        <div
          className="dr-bar-slot"
          key={row.item_type}
        >
          <strong>
            {fmt(row.gross_billed)}
          </strong>

          <div className="dr-bar-column">
            <div
              style={{
                height: `${
                  (Number(row.gross_billed || 0) /
                    peak) *
                  100
                }%`,
                background:
                  COLORS[index % COLORS.length],
              }}
            />
          </div>

          <small title={row.department}>
            {row.service}
          </small>
        </div>
      ))}
    </div>
  );
}

                                                        
                            
                                                        

function OldOverview({ data }) {
  const sections = [
    [
      'Patients',
      [
        ['Total', data.patients?.total_patients],
        ['New this month', data.patients?.new_this_month],
        ['New today', data.patients?.new_today],
      ],
    ],
    [
      'Appointments',
      [
        ['Total', data.appointments?.total],
        ['Waiting', data.appointments?.waiting],
        ['Completed', data.appointments?.completed],
      ],
    ],
    [
      'Pharmacy',
      [
        ['Medicines', data.pharmacy?.total_medicines],
        ['Low stock', data.pharmacy?.low_stock],
        ['Stock quantity', data.pharmacy?.total_stock],
      ],
    ],
    [
      'Laboratory',
      [
        ['Total', data.laboratory?.total],
        ['Pending', data.laboratory?.pending],
        ['Completed', data.laboratory?.completed],
      ],
    ],
    [
      'Radiology',
      [
        ['Total', data.radiology?.total],
        ['Pending', data.radiology?.pending],
        ['Completed', data.radiology?.completed],
      ],
    ],
  ];

  return (
    <details className="dr-legacy">
      <summary>
        Existing Hospital Overview (all-time data)
        <ChevronDown size={16} />
      </summary>

      <div className="dr-legacy-grid">
        {sections.map(([title, items]) => (
          <div key={title}>
            <strong>{title}</strong>

            {items.map(([label, value]) => (
              <p key={label}>
                <span>{label}</span>
                <b>{value ?? '—'}</b>
              </p>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}

                                                        
                         
                                                        

function HospitalDailyReport() {
  const [selectedDate, setSelectedDate] =
    useState(localToday);

  const [appliedDate, setAppliedDate] =
    useState(localToday);

  const [loading, setLoading] = useState(true);
  const [daily, setDaily] = useState(null);
  const [old, setOld] = useState({});
  const [apiNote, setApiNote] = useState('');
  const [refresh, setRefresh] = useState(0);

  const [department, setDepartment] =
    useState('all');

  const [service, setService] =
    useState('all');

  const [method, setMethod] =
    useState('all');

  const [detail, setDetail] = useState('');
  const [scope, setScope] = useState('all');

                                                        
                             
                                                        

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);

      const result = await Promise.allSettled([
(scope === 'all' || scope === 'day'
    ? axiosClient.get('/reports/daily-analytics', {
        params: { date: appliedDate, scope },
      })
    : axiosClient.get('/reports/period-analytics', {
        params: { date: appliedDate, period: scope },
      })),

        getDashboardReport(),
        getPatientsReport(),
        getAppointmentsReport(),
        getRevenueReport(),
        getPharmacyReport(),
        getLaboratoryReport(),
        getRadiologyReport(),
      ]);

      if (!active) return;

      const current = responseOf(result[0]);

      if (
        current?.summary &&
        current?.service_billing
      ) {

setDaily(current);
setApiNote(
  refresh > 0
    ? `Report ready: ${scope === 'all' ? 'All Records' : displayDate(appliedDate)}. ${Number(current.service_billing?.item_count || 0)} billed service items and PKR ${Number(current.payments?.recorded_collections || 0).toLocaleString('en-PK')} recorded collections for the reporting period. Use Download PDF or Download Excel to save.`
    : ''
);

      } else {
        setDaily(null);

        const status =
          result[0]?.reason?.response?.status;

        setApiNote(
          status === 404
            ? 'Date-wise report API is not installed. The totals below are all-time, and daily charts cannot be shown yet.'
            : status === 403
              ? 'You do not have permission to access date-wise reports.'
              : 'Date-wise analytics are unavailable. Showing available all-time data.'
        );
      }

      const names = [
        'dashboard',
        'patients',
        'appointments',
        'revenue',
        'pharmacy',
        'laboratory',
        'radiology',
      ];

      const previous = {};

      names.forEach((name, index) => {
        previous[name] = responseOf(result[index + 1]);
      });

      setOld(previous);
      setLoading(false);
    }

    load();

    return () => {
      active = false;
    };
  }, [appliedDate, scope, refresh]);

                                                        
                   
                                                        

  const serviceRows =
    daily?.service_billing?.rows || [];

  const departments = [
    ...new Set(
      serviceRows
        .map((row) => row.department)
        .filter(Boolean)
    ),
  ];

  const filtered = useMemo(
    () =>
      serviceRows.filter(
        (row) =>
          (department === 'all' ||
            row.department === department) &&
          (service === 'all' ||
            row.item_type === service)
      ),
    [serviceRows, department, service]
  );

  const billSum = filtered.reduce(
    (sum, row) =>
      sum + Number(row.gross_billed || 0),
    0
  );

  const grossTotal = Number(
    daily?.service_billing
      ?.gross_before_invoice_discounts || 0
  );

  const payments =
    method === 'all'
      ? daily?.payments?.by_method || []
      : (daily?.payments?.by_method || []).filter(
          (row) => row.method === method
        );

  const collected = payments
    .filter((payment) =>
      payment.included_in_collections
    )
    .reduce(
      (sum, payment) =>
        sum +
        Number(payment.recorded_amount || 0),
      0
    );

  const summary = daily?.summary || {};
  const hasActivity = daily && [
  summary.new_patients?.value,
  summary.consultations?.value,
  summary.lab_tests?.value,
  summary.radiology_scans?.value,
  daily.service_billing?.item_count,
  daily.appointments?.total,
  summary.recorded_collections?.value,
].some((value) => Number(value || 0) > 0);

                                                        
             
                                                        

  const KPIS = daily
    ? [
        [
          'Total Patients',
          summary.patients_total_all_time,
          Users,
          'blue',
          null,
          'All registered patients',
          false,
        ],
        [
          'Consultations',
          summary.consultations?.value,
          Stethoscope,
          'green',
          summary.consultations,
          '',
          false,
        ],
        [
          'Lab Tests',
          summary.lab_tests?.value,
          FlaskConical,
          'purple',
          summary.lab_tests,
          '',
          false,
        ],
        [
          'Radiology Scans',
          summary.radiology_scans?.value,
          ScanLine,
          'pink',
          summary.radiology_scans,
          '',
          false,
        ],
        [
          'Total Collections (PKR)',
          summary.recorded_collections?.value,
          ReceiptText,
          'mint',
          summary.recorded_collections,
          '',
          true,
        ],
      ]
    : [
        [
          'Total Patients',
          old.patients?.total_patients ??
            old.dashboard?.patients?.total,
          Users,
          'blue',
          null,
          'All time',
          false,
        ],
        [
          'Consultations',
          old.dashboard?.consultations?.total,
          Stethoscope,
          'green',
          null,
          'All time',
          false,
        ],
        [
          'Lab Tests',
          old.laboratory?.total,
          FlaskConical,
          'purple',
          null,
          'All time',
          false,
        ],
        [
          'Radiology Scans',
          old.radiology?.total,
          ScanLine,
          'pink',
          null,
          'All time',
          false,
        ],
        [
          'Total Recorded (PKR)',
          old.revenue?.total_revenue,
          ReceiptText,
          'mint',
          null,
          'All time · accounting overview',
          true,
        ],
      ];

                                                        
                                  
                                                        

  return (
    <main className="dr-page">

      {                 }

      <header className="dr-hero">
        <div className="dr-hero-title">
          <div className="dr-breadcrumb">
            <Link to="/dashboard">
              ⌂ &nbsp; Dashboard
            </Link>

            <ChevronRight size={14} />

            Daily Reports
          </div>

          <h1>Daily Reports</h1>

          <p>
            Overview of daily hospital activities,
            services, revenue and patient flow.
          </p>
        </div>

        <div className="dr-hero-motto">
          <em>
            “Data Today
            <br />
            for a Healthier
            <br />
            Tomorrow”
          </em>

          <i />
        </div>

        <div
          className="dr-hero-photo"
          aria-hidden="true"
        />

        <div className="dr-hero-care">
          <em>
            Better Insights
            <br />
            Better Care
          </em>

          <i />
        </div>

        <div className="dr-hero-date">
          <CalendarDays size={18} />

          <div>
<strong>
  {scope === 'all' ? 'All Records' : displayDate(appliedDate)}
</strong>
<span>
  {scope === 'all' ? 'Full Hospital Overview' : 'Selected Date Report'}
</span>
          </div>
        </div>
      </header>

      {                }

{apiNote && (
  <div
    className="dr-api-note"
    role="status"
    style={
      apiNote.startsWith('Report ready')
        ? {
            color: '#116a46',
            background: '#eaf8f0',
            borderColor: '#a8dfbd'
          }
        : undefined
    }
  >
    {apiNote.startsWith('Report ready') ? (
      <span aria-hidden="true">✓</span>
    ) : (
      <AlertTriangle size={17} />
    )}
    {apiNote}
  </div>
)}


      {                    }
      {daily && !loading && !hasActivity && (
  <div className="dr-api-note dr-no-activity" role="status">
    <CalendarDays size={17} />
    No activity is recorded {scope === 'all' ? 'across the saved reporting period' : `for ${displayDate(appliedDate)}`}.
    Choose another date or select All Records to see saved hospital data.
  </div>
)}

      <section className="dr-kpis">
        {KPIS.map(
          ([
            title,
            value,
            Icon,
            theme,
            metric,
            hint,
            asMoney,
          ]) => (
            <Kpi
              key={title}
              title={title}
              value={loading ? null : value}
              icon={Icon}
              theme={theme}
              metric={metric}
              hint={hint}
              asMoney={asMoney}
            />
          )
        )}
      </section>

      {                                }


      <form
  className="dr-filter-bar"
  style={{
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  }}
onSubmit={(event) => {
  event.preventDefault();
  setApiNote('Generating report from saved hospital records...');
  setDetail('');
  setAppliedDate(selectedDate);
  setRefresh((value) => value + 1);
}}

      >
        <div
  role="group"
  aria-label="Report period"
  style={{
    display: 'flex',
    flexWrap: 'wrap',
    gap: 5,
    alignItems: 'center',
  }}
>
  {[
    ['all', 'All Records'],
    ['day', 'Daily'],
    ['weekly', 'Weekly'],
    ['monthly', 'Monthly'],
    ['yearly', 'Yearly'],
  ].map(([value, label]) => (
    <button
      key={value}
      type="button"
      aria-pressed={scope === value}
      onClick={() => setScope(value)}
      style={{
        padding: '10px 12px',
        borderRadius: 8,
        border: scope === value
          ? '1px solid #1769e8'
          : '1px solid #cbd5e1',
        background: scope === value ? '#1769e8' : '#fff',
        color: scope === value ? '#fff' : '#14375d',
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </button>
  ))}
</div>
        <label className="dr-date-input">
          <CalendarDays size={17} />

          <input
type="date"
disabled={scope === 'all'}
value={selectedDate}
            onChange={(event) =>
              setSelectedDate(event.target.value)
            }
            aria-label="Hospital report date"
            required
          />
        </label>

        <select
          aria-label="Department"
          value={department}
          disabled={!daily}
          onChange={(event) => {
            setDepartment(event.target.value);
            setService('all');
          }}
        >
          <option value="all">
            All Departments
          </option>

          {departments.map((departmentName) => (
            <option
              key={departmentName}
              value={departmentName}
            >
              {departmentName}
            </option>
          ))}
        </select>

        <select
          aria-label="Service"
          value={service}
          disabled={!daily}
          onChange={(event) =>
            setService(event.target.value)
          }
        >
          <option value="all">
            All Services
          </option>

          {serviceRows
            .filter(
              (row) =>
                department === 'all' ||
                department === row.department
            )
            .map((row) => (
              <option
                key={row.item_type}
                value={row.item_type}
              >
                {row.service}
              </option>
            ))}
        </select>

        <select
          aria-label="Payment Method"
          value={method}
          disabled={!daily}
          onChange={(event) =>
            setMethod(event.target.value)
          }
        >
          {METHODS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <button
          className="dr-generate"
          type="submit"
          disabled={loading}
        >
          <BarChart3 size={17} />

          {loading
            ? 'Loading...'
            : 'Generate Report'}
        </button>

        <button
          type="button"
          className="dr-refresh"
          aria-label="Refresh report"
          onClick={() =>
            setRefresh((value) => value + 1)
          }
        >
          <RefreshCw size={16} />
        </button>
      </form>

      {                                  }

      <section className="dr-charts">
<Panel title={scope === 'all' ? 'Patient Registrations by Hour (All Records)' : 'Patient Flow (Selected Date)'}>
  {['weekly', 'monthly', 'yearly'].includes(scope) ? (
    <div className="dr-chart-empty">
      Hourly patient flow is available for Single Day and All Records only.
    </div>
  ) : (
    <PatientLine
      allTime={scope === 'all'}
      rows={daily?.patient_registration_flow?.series}
    />
  )}
        </Panel>

        <Panel title="Services Distribution">
          {daily ? (
            <Donut rows={filtered} />
          ) : (
            <div className="dr-chart-empty">
              Date-wise service breakdown
              is unavailable.
            </div>
          )}
        </Panel>

        <Panel title="Gross Billing by Service (PKR)">
          {daily ? (
            <RevenueBars rows={filtered} />
          ) : (
            <div className="dr-chart-empty">
              Date-wise billing breakdown
              is unavailable.
            </div>
          )}
        </Panel>
      </section>

      {                                           }

      <section className="dr-main-grid">

        <Panel
          title={
            <>
              <ClipboardList size={19} />
              Daily Services Summary
            </>
          }
          className="dr-services-card"
        >
          <div className="dr-table-scroll">
            <table className="dr-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Service</th>
                  <th>Department</th>
                  <th>Count</th>
                  <th>Revenue (PKR)</th>
                  <th>% of Total</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {daily && filtered.length ? (
                  filtered.map((row, index) => (
                    <tr key={row.item_type}>
                      <td>{index + 1}</td>

                      <td>
                        <strong>
                          {row.service}
                        </strong>
                      </td>

                      <td>{row.department}</td>

                      <td>
                        {fmt(row.count)}
                      </td>

                      <td>
                        {fmt(row.gross_billed)}
                      </td>

                      <td>
                        {grossTotal
                          ? (
                              (Number(
                                row.gross_billed || 0
                              ) /
                                grossTotal) *
                              100
                            ).toFixed(1)
                          : '0.0'}
                        %
                      </td>

                      <td>
                        <button
                          className="dr-view"
                          type="button"
                          title="View billing summary"
                          onClick={() =>
                            setDetail(
                              detail === row.item_type
                                ? ''
                                : row.item_type
                            )
                          }
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={7}
                      className="dr-empty-row"
                    >
                      {daily
                        ? 'No billing items on this date for selected filters.'
                        : 'Daily billing data is unavailable.'}
                    </td>
                  </tr>
                )}
              </tbody>

              {daily && (
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      Total (filtered gross billing)
                    </td>

                    <td>
                      {fmt(
                        filtered.reduce(
                          (sum, row) =>
                            sum +
                            Number(row.count || 0),
                          0
                        )
                      )}
                    </td>

                    <td>{fmt(billSum)}</td>

                    <td>
                      {grossTotal
                        ? (
                            (billSum / grossTotal) *
                            100
                          ).toFixed(1)
                        : '0.0'}
                      %
                    </td>

                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {detail && (
            <p className="dr-detail-note">
              {
                filtered.find(
                  (row) =>
                    row.item_type === detail
                )?.service
              }
              : Gross invoice-item billing,
              not allocated cash collection.
            </p>
          )}

          <p className="dr-finance-note">
            Revenue chart/table show gross
            invoice-item billing before invoice-level
            discounts. Actual recorded cash
            collections are separate.
          </p>
        </Panel>

        {                }

        <aside className="dr-right-stack">

          {                   }

          <Panel title="Quick Actions">
            <div className="dr-quick-actions">

              <button
                type="button"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                Print Report
              </button>

<button
  type="button"
  disabled={!daily}
  onClick={() => downloadReportPdf({
    daily,
    rows: filtered,
    payments,
    collected,
    date: appliedDate,
    scope,
    period: ['weekly', 'monthly', 'yearly'].includes(scope) ? scope : undefined,
    date_from: daily?.date_from,
    date_to: daily?.date_to,
    department,
    service,
    method
  })}
>
  <FileDown size={16} />
  Download PDF
</button>

<button
  type="button"
  disabled={!daily}
  onClick={() => downloadReportExcel({
    daily,
    rows: filtered,
    payments,
    collected,
    date: appliedDate,
    scope,
    period: ['weekly', 'monthly', 'yearly'].includes(scope) ? scope : undefined,
    date_from: daily?.date_from,
    date_to: daily?.date_to,
    department,
    service,
    method
  })}
>
  <Download size={16} />
  Download Excel
</button>


<button
  type="button"
  disabled={!daily || loading}
  onClick={() => exportUnifiedCsv({
    daily,
    rows: filtered,
    payments,
    collected,
    scope,
    date: appliedDate,
  })}
>
  <Download size={16} />
  Download CSV
</button>
              <button
                type="button"
                disabled
                title="Email reporting integration is not configured"
              >
                <Mail size={16} />
                Email Report
              </button>
            </div>
          </Panel>

          {                    }

          <Panel title="Recent Reports">
            <div className="dr-recent-list">
              {[0, 1, 2, 3].map((days) => {
                const day = offsetDate(
                  localToday(),
                  days
                );

                return (
                  <button
                    type="button"
                    key={day}
                    onClick={() => {
setSelectedDate(day);
setAppliedDate(day);
setScope('day');
                    }}
                  >
                    <CalendarDays size={16} />

                    <span>
                      <strong>
                        {displayDate(day)}
                      </strong>

                      <small>
                        View live Daily Report
                      </small>
                    </span>

                    <ArrowRight size={15} />
                  </button>
                );
              })}
            </div>

            <p className="dr-aside-note">
              Recent date shortcuts; saved
              report history is not implemented.
            </p>
          </Panel>

          {                              }

          <div className="dr-schedule">
            <span>
              <BarChart3 size={23} />
            </span>

            <div>
              <strong>
                Schedule Auto Reports
              </strong>

              <small>
                Requires email scheduling backend
              </small>
            </div>

            <span aria-hidden="true">
              →
            </span>
          </div>

          {                                    }

          {daily && (
            <div className="dr-collection-note">
              <strong>
                Collected payments by method
              </strong>

              {payments.map((payment) => (
                <p key={payment.method}>
                  <span>
                    {payment.method}
                  </span>

                  <b>
                    {money(
                      payment.recorded_amount
                    )}
                  </b>
                </p>
              ))}

              <strong>
                Actual collections:
                {' '}
                {money(collected)}
              </strong>
            </div>
          )}
        </aside>
      </section>

      {                                 }

      <OldOverview data={old} />

      <footer className="dr-footnote">
        <CheckCircle2 size={15} />
{scope === 'all'
  ? 'All Records includes saved data across dates.'
  : 'Single Day includes saved records for the selected date.'}
Service billing and collected payments are reported separately.
      </footer>

    </main>
  );
}


                                                             
                                                                           
                                                                
function extractAuthenticatedRole(payload) {
  const user = payload?.user ?? payload?.data?.user ?? payload?.data ?? payload;
  const role = user?.role;
  const resolved = typeof role === 'string'
    ? role
    : role?.slug ?? user?.role_slug ?? payload?.role_slug;
  return typeof resolved === 'string' ? resolved.toLowerCase().trim() : '';
}

export default function DailyReport() {
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setRole('');
    setError('');
    axiosClient.get('/auth/me')
      .then(({ data }) => {
        if (!active) return;
        const found = extractAuthenticatedRole(data);
        if (['cashier', 'receptionist', 'admin', 'manager', 'super-admin'].includes(found)) {
          setRole(found);
        } else {
          setError('Your report permissions could not be determined. Please sign out and sign in again.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.status === 401
          ? 'Your session has expired. Please sign in again.'
          : 'Unable to verify your account permissions. Check the API connection and retry.');
      });
    return () => { active = false; };
  }, [retry]);

  if (error) {
    return (
      <main className="dr-page">
        <div className="dr-role-state" role="alert">
          <AlertTriangle size={22} />
          <div><strong>Report unavailable</strong><p>{error}</p></div>
          <button type="button" onClick={() => setRetry((v) => v + 1)}>Retry</button>
        </div>
      </main>
    );
  }
  if (!role) {
    return <main className="dr-page"><div className="dr-role-state" role="status">Checking report access...</div></main>;
  }
  return ['cashier', 'receptionist'].includes(role) ? (
    <Suspense fallback={<div role="status">Loading cashier report...</div>}>
      <CashierDailyReport />
    </Suspense>
  ) : (
    <HospitalDailyReport />
  );
}
