import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';

import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import {
  getInvoices,
  getInvoice,
  createInvoice,
  searchInvoicePatients,
} from '../api/invoices.js';

import { getRevenueReport } from '../api/reports.js';

import './invoices-step16.css';

                                             
          
                                             

const STATUS_OPTIONS = [
  ['', 'All Invoices'],
  ['unpaid', 'Unpaid'],
  ['partial', 'Partially Paid'],
  ['paid', 'Paid'],
  ['free', 'Free'],
];

const ITEM_TYPES = [
  ['consultation', 'Consultation'],
  ['lab_test', 'Lab Test'],
  ['radiology', 'Radiology'],
  ['pharmacy', 'Pharmacy'],
  ['physiotherapy', 'Physiotherapy'],
  ['other', 'Other'],
];

const blankItem = () => ({
  key: Math.random().toString(36).slice(2),
  item_type: 'consultation',
  description: '',
  amount: '',
});

                                             
          
                                             

function errorMessage(error) {
  const validation = error?.response?.data?.errors;

  return (
    (validation &&
      Object.values(validation)
        .flat()
        .filter(Boolean)
        .join(' · ')) ||
    error?.response?.data?.message ||
    error?.message ||
    'Request failed.'
  );
}

function extractRows(response) {
  return Array.isArray(response?.data?.data)
    ? response.data.data
    : [];
}

function totalRows(response) {
  const value =
    response?.data?.total ??
    response?.data?.meta?.total;

  return value == null ||
    !Number.isFinite(Number(value))
    ? null
    : Number(value);
}

function lastPageOf(response) {
  return Math.max(
    1,
    Number(
      response?.data?.last_page ??
      response?.data?.meta?.last_page ??
      1
    )
  );
}

function money(value) {
  return new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function moneyLabel(value) {
  return `PKR ${money(value)}`;
}

function dateLabel(value) {
  const date = String(value || '').slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return '—';
  }

  const [y, m, d] = date
    .split('-')
    .map(Number);

  return new Date(
    y,
    m - 1,
    d
  ).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function codeOf(row) {
  return (
    row?.invoice_number ||
    `INV-${String(row?.id || '').padStart(6, '0')}`
  );
}

function nameOf(row) {
  return (
    row?.patient?.full_name ||
    row?.patient?.name ||
    'Patient unavailable'
  );
}

function statusName(status) {
  return (
    STATUS_OPTIONS.find(
      ([key]) => key === status
    )?.[1] ||
    status ||
    'Unknown'
  );
}

function netAmount(row) {
  return Math.max(
    0,
    Number(row?.total_amount || 0) -
      Number(row?.discount_amount || 0)
  );
}

function balance(row) {
  return Math.max(
    0,
    netAmount(row) -
      Number(row?.paid_amount || 0)
  );
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => (x[0] || '').toUpperCase())
    .join('');
}

                                             
                      
                                             

function csvExport(rows) {
  const fields = [
    ['Invoice', codeOf],
    ['Patient', nameOf],
    ['Date', (r) => r.created_at || ''],
    ['Total', (r) => r.total_amount],
    ['Discount', (r) => r.discount_amount],
    ['Paid', (r) => r.paid_amount],
    ['Balance', balance],
    ['Status', (r) => statusName(r.status)],
  ];

  const quote = (value) => {
    let v = String(value ?? '');

    if (/^\s*[=+@-]/.test(v)) {
      v = `'${v}`;
    }

    return `"${v.replace(/"/g, '""')}"`;
  };

  const grid = [
    fields.map(([title]) => title),
    ...rows.map((row) =>
      fields.map(([, fn]) => fn(row))
    ),
  ];

  const blob = new Blob(
    [
      '\ufeff' +
        grid
          .map((line) =>
            line.map(quote).join(',')
          )
          .join('\r\n'),
    ],
    {
      type: 'text/csv;charset=utf-8',
    }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  a.href = url;
  a.download =
    'hitech-invoices-current-page.csv';

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

                                             
               
                                             

function Status({ value }) {
  return (
    <span
      className={`hti-status hti-status-${
        value || 'unknown'
      }`}
    >
      {statusName(value)}
    </span>
  );
}

                                             
        
                                             

function Dialog({
  title,
  subtitle,
  children,
  close,
  busy,
}) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape' && !busy) {
        close();
      }
    }

    document.addEventListener(
      'keydown',
      handleKey
    );

    return () => {
      document.removeEventListener(
        'keydown',
        handleKey
      );
    };
  }, [busy, close]);

  return createPortal(
    <div
      className="hti-overlay"
      onMouseDown={(e) => {
        if (
          e.target === e.currentTarget &&
          !busy
        ) {
          close();
        }
      }}
    >
      <section
        className="hti-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hti-modal-title"
      >
        <header className="hti-dialog-head">
          <span className="hti-dialog-symbol">
            <Receipt size={24} />
          </span>

          <div>
            <h2 id="hti-modal-title">
              {title}
            </h2>
            <p>{subtitle}</p>
          </div>

          <button
            type="button"
            className="hti-close"
            aria-label="Close popup"
            onClick={close}
            disabled={busy}
          >
            <X size={19} />
          </button>
        </header>

        {children}
      </section>
    </div>,
    document.body
  );
}

                                             
                 
                                             

export default function Invoices() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const role =
    typeof user?.role === 'object'
      ? user.role?.slug
      : user?.role;

  const canBilling = [
    'super-admin',
    'admin',
    'manager',
    'cashier', 'receptionist',
  ].includes(role);

  const canPatients = [
    'super-admin',
    'admin',
    'manager',
    'cashier',, 'receptionist'
  ].includes(role);

  const canRevenue = [
    'super-admin',
    'admin',
    'manager',
  ].includes(role);

  const reduced = useReducedMotion();

                                          
                
                                          

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(null);

  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');
  const [sort, setSort] = useState('newest');

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [stats, setStats] = useState({
    total: null,
    pending: null,
    paid: null,
    revenue: null,
  });

                                          
                   
                                          

  const [selectedId, setSelectedId] =
    useState(null);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] =
    useState(false);

  const [detailError, setDetailError] =
    useState('');

  const [viewOpen, setViewOpen] =
    useState(false);

                                          
                       
                                          

  const [createOpen, setCreateOpen] =
    useState(false);

  const [patientQuery, setPatientQuery] =
    useState('');

  const [patients, setPatients] =
    useState([]);

  const [patientsLoading, setPatientsLoading] =
    useState(false);

  const [patientError, setPatientError] =
    useState('');

  const [patientId, setPatientId] =
    useState('');

  const [items, setItems] = useState([
    blankItem(),
  ]);

  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] =
    useState('');

  function reload() {
    setRefreshKey((v) => v + 1);
  }

                                          
                  
                                          

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');

    getInvoices({
      page,
      ...(status ? { status } : {}),
    })
      .then((res) => {
        if (!active) return;

        const rows = extractRows(res);
        const pages = lastPageOf(res);

        if (page > pages) {
          setPage(pages);
          return;
        }

        setInvoices(rows);
        setLastPage(pages);
        setTotal(totalRows(res));
        const reportedSize = Number(res?.data?.per_page ?? res?.data?.meta?.per_page);
        setPageSize(Number.isFinite(reportedSize) && reportedSize > 0 ? reportedSize : 20);

        setSelectedId((current) =>
          rows.some(
            (x) =>
              String(x.id) ===
              String(current)
          )
            ? current
            : rows[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) {
          setError(errorMessage(err));
          setInvoices([]);
          setSelectedId(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [page, status, refreshKey]);

                                          
                        
                                          

  useEffect(() => {
    let active = true;

    const calls = [
      getInvoices({ page: 1 }),

      getInvoices({
        page: 1,
        status: 'unpaid',
      }),

      getInvoices({
        page: 1,
        status: 'partial',
      }),

      getInvoices({
        page: 1,
        status: 'paid',
      }),
    ];

    if (canRevenue) {
      calls.push(getRevenueReport());
    }

    Promise.allSettled(calls).then((values) => {
      if (!active) return;

      const count = (i) =>
        values[i]?.status === 'fulfilled'
          ? totalRows(values[i].value)
          : null;

      const unpaid = count(1);
      const partial = count(2);

      const revenue =
        canRevenue &&
        values[4]?.status === 'fulfilled'
          ? values[4].value?.data?.total_revenue
          : null;

      setStats({
        total: count(0),

        pending:
          unpaid == null || partial == null
            ? null
            : unpaid + partial,

        paid: count(3),

        revenue:
          revenue == null
            ? null
            : Number(revenue),
      });
    });

    return () => {
      active = false;
    };
  }, [refreshKey, canRevenue]);

                                          
                           
                                          

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    return invoices
      .filter((row) => {
        const matchesText =
          !q ||
          [
            codeOf(row),
            nameOf(row),
            row.patient?.patient_id,
            row.id,
          ].some((v) =>
            String(v ?? '')
              .toLowerCase()
              .includes(q)
          );

        const matchesDate =
          !date ||
          String(row.created_at || '').slice(
            0,
            10
          ) === date;

        return matchesText && matchesDate;
      })
      .sort((a, b) => {
        if (sort === 'amount_high') {
          return netAmount(b) - netAmount(a);
        }

        if (sort === 'amount_low') {
          return netAmount(a) - netAmount(b);
        }

        const d =
          new Date(a.created_at || 0) -
          new Date(b.created_at || 0);

        return sort === 'oldest' ? d : -d;
      });
  }, [invoices, search, date, sort]);

                                          
                          
                                          

  // HITECH_STEP45_SHORT_INVOICE_NUMBERS
  // These are display-only serials for the currently visible register.
  // Original official invoice references remain stable in payments/CSV/URLs.
  const serialOf = (row) => {
    const position = visible.findIndex((x) => String(x.id) === String(row?.id));
    return position < 0 ? null : (page - 1) * pageSize + position + 1;
  };

  const selected =
    invoices.find(
      (row) =>
        String(row.id) === String(selectedId)
    ) || null;

  const selectedDetail =
    detail &&
    String(detail.id) === String(selectedId)
      ? detail
      : null;

  const shownDetail =
    selectedDetail || selected;

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError('');
      return;
    }

    let active = true;

    setDetail(null);
    setDetailLoading(true);
    setDetailError('');

    getInvoice(selectedId)
      .then((res) => {
        if (active) {
          setDetail(
            res.data?.invoice || null
          );
        }
      })
      .catch((err) => {
        if (active) {
          setDetailError(
            errorMessage(err)
          );
        }
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedId, refreshKey]);

                                          
                   
                                          

  useEffect(() => {
    if (!createOpen || !canPatients) {
      return;
    }

    let active = true;

    if (patientQuery.trim().length < 2) {
      setPatients([]);
      setPatientsLoading(false);
      setPatientError('');
      return;
    }

    const timer = setTimeout(() => {
      setPatientsLoading(true);
      setPatientError('');

      searchInvoicePatients({
        search: patientQuery.trim(),
      })
        .then((res) => {
          if (active) {
            setPatients(
              extractRows(res)
            );
          }
        })
        .catch((err) => {
          if (active) {
            setPatients([]);
            setPatientError(
              errorMessage(err)
            );
          }
        })
        .finally(() => {
          if (active) {
            setPatientsLoading(false);
          }
        });
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [createOpen, canPatients, patientQuery]);

                                          
                      
                                          

  const itemsTotal = items.reduce(
    (sum, item) =>
      sum + (Number(item.amount) || 0),
    0
  );

  const discountNumber =
    Number(discount) || 0;

  const invoiceTotal = Math.max(
    0,
    itemsTotal - discountNumber
  );

  function openCreate() {
    setPatientId('');
    setPatientQuery('');
    setPatients([]);
    setItems([blankItem()]);
    setDiscount('0');
    setNotes('');
    setFormError('');
    setCreateOpen(true);
  }

  function changeItem(key, prop, value) {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? {
              ...item,
              [prop]: value,
            }
          : item
      )
    );
  }

  function resetFilters() {
    setSearch('');
    setDate('');
    setSort('newest');
    setStatus('');
    setPage(1);
  }

                                          
                   
                                          

  async function submitCreate(event) {
    event.preventDefault();

    if (!canBilling || saving) {
      return;
    }

    const id = Number(patientId);

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !patients.some((patient) => Number(patient.id) === id)
    ) {
      setFormError(
        'Select a patient from the search results before creating an invoice.'
      );

      return;
    }

    if (
      items.some(
        (item) =>
          !item.description.trim() ||
          item.amount === '' ||
          Number(item.amount) < 0 ||
          !Number.isFinite(
            Number(item.amount)
          )
      )
    ) {
      setFormError(
        'Every item needs a description and a valid amount.'
      );

      return;
    }

    if (
      discountNumber < 0 ||
      discountNumber > itemsTotal
    ) {
      setFormError(
        'Discount must be between zero and the item subtotal.'
      );

      return;
    }

    setSaving(true);
    setFormError('');

    try {
      const res = await createInvoice({
        patient_id: id,

        discount_amount:
          discountNumber,

        notes: notes.trim(),

        items: items.map(
          ({
            item_type,
            description,
            amount,
          }) => ({
            item_type,

            description:
              description.trim(),

            amount:
              Number(amount),
          })
        ),
      });

      const created =
        res.data?.invoice;

      setCreateOpen(false);

      setNotice(
        'Invoice created successfully. You can open it to collect payment.'
      );

      resetFilters();
      reload();

      if (created?.id) {
        setSelectedId(
          created.id
        );
      }
    } catch (err) {
      setFormError(
        errorMessage(err)
      );
    } finally {
      setSaving(false);
    }
  }

                                          
                      
                                          

  const kpis = [
    {
      label: 'Total Invoices',
      value:
        stats.total == null
          ? '—'
          : stats.total,
      detail: 'All invoice records',
      icon: Receipt,
      tone: 'blue',
    },

    {
      label: 'Total Collected',
      value:
        stats.revenue == null
          ? '—'
          : moneyLabel(
              stats.revenue
            ),
      detail: canRevenue
        ? 'Non-refunded payments'
        : 'Revenue report restricted',
      icon: Wallet,
      tone: 'green',
    },

    {
      label: 'Pending Payments',
      value:
        stats.pending == null
          ? '—'
          : stats.pending,
      detail: 'Unpaid + partially paid',
      icon: Clock3,
      tone: 'amber',
    },

    {
      label: 'Paid Invoices',
      value:
        stats.paid == null
          ? '—'
          : stats.paid,
      detail: 'Fully paid records',
      icon: CheckCircle2,
      tone: 'purple',
    },
  ];

  function viewInvoice(row) {
    setSelectedId(row.id);
    setViewOpen(true);
  }

                                          
                                 
                                          

  const info = (row) => (
    <>
      <div className="hti-patient">
        <span className="hti-avatar">
          {initials(nameOf(row))}
        </span>

        <div>
          <strong>
            {nameOf(row)}
          </strong>

          <small>
            {row?.patient?.patient_id ||
              `Patient #${
                row?.patient?.id ?? '—'
              }`}
          </small>
        </div>

        <Status value={row.status} />
      </div>

      <dl className="hti-facts">
        <dt>Sr. No.</dt>
        <dd title={codeOf(row)}>{serialOf(row) ?? "—"}</dd>

        <dt>Issued</dt>
        <dd>{dateLabel(row.created_at)}</dd>

        <dt>Subtotal</dt>
        <dd>
          {moneyLabel(row.total_amount)}
        </dd>

        <dt>Discount</dt>
        <dd>
          {moneyLabel(row.discount_amount)}
        </dd>

        <dt>Final Amount</dt>
        <dd>
          <strong>
            {moneyLabel(netAmount(row))}
          </strong>
        </dd>

        <dt>Paid</dt>
        <dd>
          {moneyLabel(row.paid_amount)}
        </dd>
      </dl>

      <div className="hti-balance">
        <span>
          Balance Due
        </span>

        <strong>
          {moneyLabel(balance(row))}
        </strong>
      </div>

      {selectedDetail &&
        String(selectedDetail.id) ===
          String(row.id) && (
          <div className="hti-items-preview">
            <h3>
              Bill Items
            </h3>

            {selectedDetail.items?.length ? (
              selectedDetail.items.map(
                (item) => (
                  <div
                    key={item.id}
                    className="hti-item-preview-row"
                  >
                    <span>
                      {item.description}
                    </span>

                    <strong>
                      {moneyLabel(item.amount)}
                    </strong>
                  </div>
                )
              )
            ) : (
              <p>
                No item information available.
              </p>
            )}

            {selectedDetail.notes && (
              <p className="hti-notes">
                {selectedDetail.notes}
              </p>
            )}
          </div>
        )}
    </>
  );

                                          
             
                                          

  return (
    <div className="hti-page">
      {          }

      <section className="hti-hero">
        <nav className="hti-crumb">
          <Link to="/dashboard">
            Dashboard
          </Link>

          <ChevronRight size={15} />

          <strong>
            Invoices
          </strong>
        </nav>

        <div className="hti-hero-main">
          <div>
            <span className="hti-eyebrow">
              <ShieldCheck size={15} />

              SMART BILLING CENTER
            </span>

            <h1>
              Invoices & Billing
            </h1>

            <p>
              Manage patient invoices, track
              collections and keep payments
              organized.
            </p>
          </div>

          <div
            className="hti-hero-art"
            aria-hidden="true"
          >
            <div className="hti-art-halo" />

            <div className="hti-art-receipt">
              <Receipt size={40} />
              <i />
              <i />
              <i />
            </div>

            <span className="hti-art-check">
              <CheckCircle2 size={23} />
            </span>
          </div>

          <div className="hti-hero-quote">
            Care with clarity.
            <br />

            <strong>
              Billing with confidence.
            </strong>
          </div>
        </div>
      </section>

      {               }

      <section
        className="hti-kpis"
        aria-label="Billing overview"
      >
        {kpis.map((card) => (
          <motion.article
            className={`hti-kpi hti-tone-${card.tone}`}
            key={card.label}
            whileHover={
              reduced
                ? undefined
                : { y: -3 }
            }
          >
            <span className="hti-kpi-icon">
              <card.icon size={22} />
            </span>

            <div>
              <small>
                {card.label}
              </small>

              <strong
                className={
                  card.label ===
                  'Total Collected'
                    ? 'hti-currency-value'
                    : ''
                }
              >
                {card.value}
              </strong>

              <span>
                {card.detail}
              </span>
            </div>

            <span
              className="hti-bar-art"
              aria-hidden="true"
            >
              <i />
              <i />
              <i />
            </span>
          </motion.article>
        ))}
      </section>

      {                 }

      <section className="hti-controls">
        <div
          className="hti-tabs"
          role="group"
          aria-label="Invoice status filters"
        >
          {STATUS_OPTIONS.map(
            ([value, label]) => (
              <button
                key={value}
                type="button"
                className={
                  status === value
                    ? 'active'
                    : ''
                }
                onClick={() => {
                  setStatus(value);
                  setPage(1);
                }}
              >
                {label}
              </button>
            )
          )}
        </div>

        {canBilling && (
          <button
            type="button"
            className="hti-primary"
            onClick={openCreate}
          >
            <Plus size={17} />

            New Invoice
          </button>
        )}
      </section>

      {                }

      <section className="hti-filter-bar">
        <label className="hti-search">
          <Search size={17} />

          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search invoice #, patient name or ID..."
            aria-label="Search invoices"
          />
        </label>

        <label className="hti-date">
          <CalendarDays size={17} />

          <input
            type="date"
            value={date}
            onChange={(e) =>
              setDate(e.target.value)
            }
            aria-label="Filter invoices by date"
          />
        </label>

        <select
          value={sort}
          aria-label="Sort invoices"
          onChange={(e) =>
            setSort(e.target.value)
          }
        >
          <option value="newest">
            Newest First
          </option>

          <option value="oldest">
            Oldest First
          </option>

          <option value="amount_high">
            Amount High–Low
          </option>

          <option value="amount_low">
            Amount Low–High
          </option>
        </select>

        <button
          type="button"
          className="hti-outline"
          onClick={resetFilters}
        >
          <RefreshCw size={15} />

          Reset
        </button>

        <button
          type="button"
          className="hti-outline"
          disabled={!visible.length}
          onClick={() =>
            csvExport(visible)
          }
        >
          <Download size={15} />

          Export CSV
        </button>
      </section>


      {              }

      {notice && (
        <div
          className="hti-alert hti-success"
          role="status"
        >
          <CheckCircle2 size={17} />

          {notice}

          <button
            type="button"
            onClick={() =>
              setNotice('')
            }
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && (
        <div
          className="hti-alert hti-error"
          role="alert"
        >
          {error}

          <button
            type="button"
            onClick={reload}
          >
            <RefreshCw size={15} />

            Retry
          </button>
        </div>
      )}

      {                    }

      <div className="hti-workspace">
        {                   }

        <section className="hti-table-panel">
          <header className="hti-panel-head">
            <div>
              <h2>
                <FileText size={19} />

                Invoice Register

                <span>
                  ({total ?? '—'})
                </span>
              </h2>

              <p>
                Patient invoices and payment
                balances
              </p>
            </div>

            <button
              type="button"
              className="hti-refresh"
              onClick={reload}
              disabled={loading}
              title="Refresh invoices"
            >
              <RefreshCw size={17} />
            </button>
          </header>

          <div className="hti-table-wrap">
            <table className="hti-table">
              <thead>
                <tr>
                  <th>Sr. No.</th>
                  <th>Patient</th>
                  <th>Issued</th>
                  <th>Total (PKR)</th>
                  <th>Paid (PKR)</th>
                  <th>Due (PKR)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="hti-empty"
                    >
                      Loading invoices...
                    </td>
                  </tr>
                ) : !visible.length ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="hti-empty"
                    >
                      No invoices found for these
                      filters.
                    </td>
                  </tr>
                ) : (
                  visible.map((row, serialIndex) => (
                    <tr
                      key={row.id}
                      className={
                        String(row.id) ===
                        String(selectedId)
                          ? 'is-selected'
                          : ''
                      }
                    >
                      <td>
                        <button
                          type="button"
                          className="hti-invoice-link"
                          title={codeOf(row)}
                          onClick={() =>
                            setSelectedId(row.id)
                          }
                        >
                          {(page - 1) * pageSize + serialIndex + 1}
                        </button>
                      </td>

                      <td>
                        <div className="hti-table-patient">
                          <span className="hti-mini-avatar">
                            {initials(
                              nameOf(row)
                            )}
                          </span>

                          <div>
                            <strong>
                              {nameOf(row)}
                            </strong>

                            <small>
                              {row.patient
                                ?.patient_id ||
                                ''}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        {dateLabel(
                          row.created_at
                        )}
                      </td>

                      <td className="hti-money">
                        {money(
                          row.total_amount
                        )}
                      </td>

                      <td className="hti-money">
                        {money(
                          row.paid_amount
                        )}
                      </td>

                      <td className="hti-money hti-due">
                        {money(balance(row))}
                      </td>

                      <td>
                        <Status
                          value={row.status}
                        />
                      </td>

                      <td>
                        <div className="hti-row-actions">
                          <button
                            type="button"
                            title="View invoice details"
                            aria-label={`View ${codeOf(
                              row
                            )}`}
                            onClick={() =>
                              viewInvoice(row)
                            }
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            type="button"
                            title="Open invoice and payments"
                            aria-label={`Open ${codeOf(
                              row
                            )}`}
                            onClick={() =>
                              navigate(
                                `/invoices/${row.id}`
                              )
                            }
                          >
                            <ArrowRight size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {                }

          <footer className="hti-pagination">
            <span>
              {visible.length} shown on page{' '}
              {page}
              {' · '}

              {total == null
                ? 'Total unavailable'
                : `${total} invoices total`}
            </span>

            <div>
              <button
                type="button"
                disabled={
                  page <= 1 || loading
                }
                onClick={() =>
                  setPage(
                    (v) => v - 1
                  )
                }
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <strong>
                Page {page} / {lastPage}
              </strong>

              <button
                type="button"
                disabled={
                  page >= lastPage ||
                  loading
                }
                onClick={() =>
                  setPage(
                    (v) => v + 1
                  )
                }
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </footer>
        </section>

        {                           }

        <aside className="hti-side-panel">
          <header className="hti-side-head">
            <h2>
              Invoice Summary
            </h2>

            {shownDetail && (
              <Status
                value={shownDetail.status}
              />
            )}
          </header>

          {!shownDetail ? (
            <div className="hti-no-detail">
              <Receipt size={32} />

              <p>
                Select an invoice to view
                its balance.
              </p>
            </div>
          ) : (
            <>
              {detailLoading && (
                <p className="hti-detail-note">
                  Loading invoice items...
                </p>
              )}

              {detailError && (
                <p className="hti-detail-note">
                  Additional details unavailable:
                  {' '}
                  {detailError}
                </p>
              )}

              {info(shownDetail)}

              <div className="hti-side-actions">
                <Link
                  className="hti-primary"
                  to={`/invoices/${shownDetail.id}`}
                >
                  <CreditCard size={16} />

                  Open / Collect Payment

                  <ArrowRight size={15} />
                </Link>

                <Link
                  className="hti-outline"
                  to={`/invoices/${shownDetail.id}`}
                >
                  <Printer size={15} />

                  View Printable Invoice
                </Link>
              </div>

              <div className="hti-side-help">
                <ShieldCheck size={17} />

                <span>
                  Payments, discounts and
                  refunds use the existing
                  invoice details workflow.
                </span>
              </div>
            </>
          )}
        </aside>
      </div>

      {                                        
                                 
                                              }

      {viewOpen && selected && (
        <Dialog
          title={serialOf(selected) == null ? "Invoice details" : `Invoice ${serialOf(selected)}`}
          subtitle="Invoice details and payment summary"
          close={() =>
            setViewOpen(false)
          }
          busy={false}
        >
          <div className="hti-view-body">
            {info(
              shownDetail || selected
            )}

            {detailLoading && (
              <p className="hti-detail-note">
                Loading items and payment
                details...
              </p>
            )}
          </div>

          <footer className="hti-dialog-foot">
            <button
              type="button"
              className="hti-outline"
              onClick={() =>
                setViewOpen(false)
              }
            >
              Close
            </button>

            <Link
              className="hti-primary"
              to={`/invoices/${selected.id}`}
            >
              <CreditCard size={16} />

              Open Invoice / Payments

              <ArrowRight size={15} />
            </Link>
          </footer>
        </Dialog>
      )}

      {                                        
                              
                                              }

      {createOpen && (
        <Dialog
          title="Create New Invoice"
          subtitle="Build a patient bill with one or more services"
          close={() =>
            setCreateOpen(false)
          }
          busy={saving}
        >
          <form onSubmit={submitCreate}>
            <div className="hti-form-body">

              {             }

              <div className="hti-form-section">
                <h3>
                  <UserRound size={17} />
                  Patient
                </h3>

                {canPatients && (
                  <>
                    <label>
                      Search Patient

                      <input
                        value={patientQuery}
                        onChange={(e) => {
                          setPatientQuery(e.target.value);
                          setPatientId('');
                          setPatients([]);
                          setPatientError('');
                          setPatientsLoading(e.target.value.trim().length >= 2);
                        }}
                        maxLength={100}
                        autoComplete="off"
                        placeholder="Type name, phone or patient number..."
                      />
                    </label>

                    <label>
                      Choose from results

                      <select
                        required
                        aria-label="Choose patient for new invoice"
                        value={
                          patients.some(
                            (p) =>
                              String(p.id) ===
                              String(patientId)
                          )
                            ? patientId
                            : ''
                        }
                        onChange={(e) =>
                          setPatientId(
                            e.target.value
                          )
                        }
                      >
                        <option value="">
                          Select patient
                        </option>

                        {patients.map((p) => (
                          <option
                            key={p.id}
                            value={p.id}
                          >
                            {p.full_name}
                            {' · '}
                            {p.patient_id}
                          </option>
                        ))}
                      </select>
                    </label>

                    {patientQuery.trim().length < 2 && (
                      <small className="hti-form-hint">
                        Enter at least 2 characters to find a patient.
                      </small>
                    )}

                    {!patientsLoading && patientQuery.trim().length >= 2 && patients.length === 0 && !patientError && (
                      <small className="hti-form-hint">
                        No matching patients. Try a name, phone or patient number.
                      </small>
                    )}

                    {patientsLoading && (
                      <small className="hti-form-hint">
                        Searching patients...
                      </small>
                    )}

                    {patientError && (
                      <p className="hti-field-error">
                        {patientError}
                      </p>
                    )}
                  </>
                )}

                <p className="hti-form-hint">
                  Choose a patient from the search results.
                  Their internal reference is applied automatically.
                </p>
              </div>

              {                   }

              <div className="hti-form-section">
                <div className="hti-section-title">
                  <h3>
                    <FilePlus2 size={17} />

                    Invoice Items
                  </h3>

                  <button
                    type="button"
                    className="hti-outline"
                    onClick={() =>
                      setItems((v) => [
                        ...v,
                        blankItem(),
                      ])
                    }
                  >
                    <Plus size={15} />

                    Add Item
                  </button>
                </div>

                {items.map(
                  (item, index) => (
                    <div
                      className="hti-line-item"
                      key={item.key}
                    >
                      <div className="hti-item-number">
                        Service {index + 1}

                        {items.length > 1 && (
                          <button
                            type="button"
                            title="Remove item"
                            onClick={() =>
                              setItems((v) =>
                                v.filter(
                                  (x) =>
                                    x.key !==
                                    item.key
                                )
                              )
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      <div className="hti-form-grid">
                        <label>
                          Service Type *

                          <select
                            value={
                              item.item_type
                            }
                            onChange={(e) =>
                              changeItem(
                                item.key,
                                'item_type',
                                e.target.value
                              )
                            }
                          >
                            {ITEM_TYPES.map(
                              ([value, label]) => (
                                <option
                                  key={value}
                                  value={value}
                                >
                                  {label}
                                </option>
                              )
                            )}
                          </select>
                        </label>

                        <label>
                          Amount (PKR) *

                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={
                              item.amount
                            }
                            onChange={(e) =>
                              changeItem(
                                item.key,
                                'amount',
                                e.target.value
                              )
                            }
                            placeholder="0.00"
                          />
                        </label>
                      </div>

                      <label>
                        Description *

                        <input
                          required
                          value={
                            item.description
                          }
                          onChange={(e) =>
                            changeItem(
                              item.key,
                              'description',
                              e.target.value
                            )
                          }
                          placeholder="e.g. Consultation fee"
                        />
                      </label>
                    </div>
                  )
                )}
              </div>

              {                         }

              <div className="hti-form-section">
                <div className="hti-form-grid">
                  <label>
                    Discount (PKR)

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discount}
                      disabled={!canRevenue}
                      title={!canRevenue ? 'Only Admin or Manager can apply a discount' : undefined}
                      onChange={(e) =>
                        setDiscount(
                          e.target.value
                        )
                      }
                    />
                  </label>

                  <label>
                    Notes

                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) =>
                        setNotes(
                          e.target.value
                        )
                      }
                      placeholder="Optional internal notes"
                    />
                  </label>
                </div>

                <div className="hti-create-summary">
                  <div>
                    <span>
                      Subtotal
                    </span>

                    <strong>
                      {moneyLabel(itemsTotal)}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Discount
                    </span>

                    <strong>
                      − {moneyLabel(discountNumber)}
                    </strong>
                  </div>

                  <div className="hti-create-total">
                    <span>
                      Amount Due
                    </span>

                    <strong>
                      {moneyLabel(invoiceTotal)}
                    </strong>
                  </div>
                </div>
              </div>

              {formError && (
                <p
                  className="hti-field-error"
                  role="alert"
                >
                  {formError}
                </p>
              )}
            </div>

            <footer className="hti-dialog-foot">
              <button
                type="button"
                className="hti-outline"
                onClick={() =>
                  setCreateOpen(false)
                }
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="hti-primary"
                disabled={saving}
              >
                <Plus size={16} />

                {saving
                  ? 'Creating...'
                  : 'Create Invoice'}
              </button>
            </footer>
          </form>
        </Dialog>
      )}
    </div>
  );
}