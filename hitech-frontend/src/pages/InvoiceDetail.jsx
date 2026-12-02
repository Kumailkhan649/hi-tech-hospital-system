import InvoiceSettingsLogo from '../components/InvoiceSettingsLogo.jsx'; // HITECH_STEP53_LIVE_INVOICE_LOGO
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { printMedicalDocument } from '../utils/hospitalPrint.js';

import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock3,
  CreditCard,
  FileText,
  LoaderCircle,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';

import {
  getInvoice,
  updateInvoice,
  collectPayment,
  refundPayment,
} from '../api/invoices.js';

import './invoice-detail-step16.css';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const METHODS = [
  ['cash', 'Cash'],
  ['card', 'Card'],
  ['bank_transfer', 'Bank Transfer'],
  ['insurance', 'Insurance'],
  ['reference', 'Reference'],
  ['free', 'Free / Waive Balance'],
];

const roundMoney = (value) =>
  Math.round((Number(value) || 0) * 100) / 100;

function pkr(value) {
  return `PKR ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(value))}`;
}

function dateText(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function timeText(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleTimeString('en-PK', {
        hour: '2-digit',
        minute: '2-digit',
      });
}

function labelOf(value) {
  return String(value || '—')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (v) => v.toUpperCase());
}

function errorText(error) {
  const errors = error?.response?.data?.errors;

  return (
    (errors &&
      Object.values(errors)
        .flat()
        .filter(Boolean)
        .join(' · ')) ||
    error?.response?.data?.message ||
    error?.message ||
    'Request failed.'
  );
}

function initials(value) {
  return String(value || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('');
}

function StatusBadge({ status }) {
  return (
    <span
      className={`hid-status hid-status-${
        status || 'unknown'
      }`}
    >
      {labelOf(status)}
    </span>
  );
}

function IconCard({
  icon: Icon,
  label,
  value,
  tone,
  description,
  reduced,
}) {
  return (
    <motion.article
      className={`hid-stat hid-${tone}`}
      whileHover={
        reduced ? undefined : { y: -3 }
      }
    >
      <div className="hid-stat-icon">
        <Icon size={21} />
      </div>

      <div className="hid-stat-copy">
        <span>{label}</span>

        <strong>{value}</strong>

        <small>{description}</small>
      </div>
    </motion.article>
  );
}

export default function InvoiceDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const role =
    typeof user?.role === 'object'
      ? user.role?.slug
      : user?.role;

  const canBilling = [
    'admin',
    'manager',
    'cashier', 'receptionist',
    'super-admin',
  ].includes(role);

  const canRefund = [
    'admin',
    'manager',
    'super-admin',
  ].includes(role);

  const canDiscount = canRefund;

  const reduced = useReducedMotion();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [notice, setNotice] = useState('');
  const [operationError, setOperationError] = useState('');
  const [busy, setBusy] = useState('');

  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [refunding, setRefunding] = useState(null);
  const [refundReason, setRefundReason] = useState('');

                                          
                 
                                          

  const fetchInvoice = useCallback(
    async (initial = false) => {
      if (initial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setLoadError('');

      try {
        const response = await getInvoice(id);
        const next = response.data?.invoice;

        if (!next) {
          throw new Error(
            'Invoice record was not included in the response.'
          );
        }

        setInvoice(next);
        setDiscount(
          String(next.discount_amount ?? 0)
        );
        setNotes(next.notes || '');

        return next;
      } catch (error) {
        setLoadError(errorText(error));
        return null;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    setInvoice(null);
    setNotice('');
    setOperationError('');
    setAmount('');
    setRefunding(null);

    fetchInvoice(true);
  }, [fetchInvoice]);

                                          
                           
                                          

  const calculations = useMemo(() => {
    const subtotal = roundMoney(
      invoice?.total_amount
    );

    const appliedDiscount = roundMoney(
      invoice?.discount_amount
    );

    const paid = roundMoney(
      invoice?.paid_amount
    );

    return {
      subtotal,
      appliedDiscount,
      paid,

      net: roundMoney(
        Math.max(
          0,
          subtotal - appliedDiscount
        )
      ),

      due: roundMoney(
        Math.max(
          0,
          subtotal - appliedDiscount - paid
        )
      ),
    };
  }, [invoice]);

  const payments = invoice?.payments || [];

  const activePayments = payments.filter(
    (p) => !p.is_refunded
  );

  const refundCount = payments.filter(
    (p) => p.is_refunded
  ).length;

  const patientName =
    invoice?.patient?.full_name ||
    'Patient unavailable';

  const isWaiver = method === 'free';

  const invoiceIsClosed =
    ['paid', 'free'].includes(invoice?.status) ||
    calculations.due <= 0;

                                          
                  
                                          

  async function saveDiscount(event) {
    event.preventDefault();

    if (!canDiscount || busy) return;

    const next = Number(discount);

    if (
      !Number.isFinite(next) ||
      next < 0 ||
      next > calculations.subtotal
    ) {
      setOperationError(
        'Enter a discount between zero and the invoice subtotal.'
      );
      return;
    }

    if (
      roundMoney(
        calculations.subtotal - next
      ) < calculations.paid
    ) {
      setOperationError(
        'Discount cannot make the invoice total lower than money already paid.'
      );
      return;
    }

    setBusy('discount');
    setNotice('');
    setOperationError('');

    try {
      await updateInvoice(id, {
        discount_amount: roundMoney(next),
        notes: notes.trim(),
      });

      const current = await fetchInvoice();

      if (current) {
        setNotice(
          'Invoice discount and notes updated successfully.'
        );
      }
    } catch (error) {
      setOperationError(errorText(error));
    } finally {
      setBusy('');
    }
  }

                                          
                    
                                          

  async function savePayment(event) {
    event.preventDefault();

    if (!canBilling || busy || !invoice) {
      return;
    }

    const entered = Number(amount);

    if (calculations.due <= 0) {
      setOperationError(
        'This invoice has no outstanding balance.'
      );
      return;
    }

    if (
      !isWaiver &&
      (
        !Number.isFinite(entered) ||
        entered <= 0 ||
        roundMoney(entered) > calculations.due
      )
    ) {
      setOperationError(
        `Enter an amount above zero and no more than ${pkr(
          calculations.due
        )}.`
      );
      return;
    }

    if (
      isWaiver &&
      !await requestSiteConfirm(
        `Waive the entire outstanding balance of ${pkr(
          calculations.due
        )}? This will record a Free payment.`
      )
    ) {
      return;
    }

    setBusy('payment');
    setNotice('');
    setOperationError('');

    try {
      await collectPayment(id, {
        amount: isWaiver
          ? 0
          : roundMoney(entered),

        payment_method: method,

        reference_number:
          reference.trim() || null,

        notes:
          paymentNotes.trim() || null,
      });

      setAmount('');
      setReference('');
      setPaymentNotes('');
      setMethod('cash');

      const current = await fetchInvoice();

      if (current) {
        setNotice(
          isWaiver
            ? 'Remaining balance waived and Free payment recorded.'
            : 'Payment collected successfully.'
        );
      }
    } catch (error) {
      setOperationError(errorText(error));
    } finally {
      setBusy('');
    }
  }

                                          
                   
                                          

  async function confirmRefund(event) {
    event.preventDefault();

    if (
      !refunding ||
      !canRefund ||
      busy
    ) {
      return;
    }

    if (!refundReason.trim()) {
      setOperationError(
        'Enter a reason for this refund.'
      );
      return;
    }

    setBusy('refund');
    setOperationError('');
    setNotice('');

    try {
      await refundPayment(refunding.id, {
        refund_reason: refundReason.trim(),
      });

      setRefunding(null);
      setRefundReason('');

      const current = await fetchInvoice();

      if (current) {
        setNotice(
          'Payment refunded. Invoice balance has been recalculated.'
        );
      }
    } catch (error) {
      setOperationError(errorText(error));
    } finally {
      setBusy('');
    }
  }

                                          
            
                                          

  if (loading && !invoice) {
    return (
      <div className="hid-loading">
        <LoaderCircle
          className="hid-spin"
          size={25}
        />

        Loading invoice...
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="hid-loading">
        <CircleAlert size={26} />

        <strong>
          {loadError || 'Invoice not found.'}
        </strong>

        <button
          type="button"
          className="hid-btn hid-primary"
          onClick={() => fetchInvoice(true)}
        >
          Retry
        </button>

        <Link
          className="hid-btn hid-outline"
          to="/invoices"
        >
          <ArrowLeft size={16} />
          Back to Invoices
        </Link>
      </div>
    );
  }

  return (
    <div className="hid-page">

      {                                        
                
                                              }

      <section className="hid-hero hid-no-print">
        <nav className="hid-crumb">
          <Link to="/dashboard">
            Dashboard
          </Link>

          <span>›</span>

          <Link to="/invoices">
            Invoices
          </Link>

          <span>›</span>

          <strong>
            {invoice.invoice_number}
          </strong>
        </nav>

        <div className="hid-hero-content">
          <div>
            <span className="hid-eyebrow">
              <Receipt size={14} />
              BILLING & PAYMENT CENTER
            </span>

            <h1>
              Invoice Details{' '}
              <span>
                #{invoice.id}
              </span>
            </h1>

            <p>
              Review billed services, receive
              payments and manage the invoice
              record.
            </p>
          </div>

          <div className="hid-hero-actions">
            {invoice.items?.some((item) =>
  ['lab_test', 'radiology'].includes(
    item.item_type
  )
) && (
  <button
    type="button"
    className="hid-btn hid-outline"
    onClick={() =>
      printMedicalDocument({
        type: 'investigation',
        record: invoice,
        paper: 'thermal',
      })
    }
  >
    <Receipt size={16} />
    Investigation Receipt
  </button>
)}
            <Link
              className="hid-btn hid-outline"
              to="/invoices"
            >
              <ArrowLeft size={16} />
              Back to Invoices
            </Link>

            <button
              type="button"
              className="hid-btn hid-outline"
              disabled={refreshing || !!busy}
              onClick={() => fetchInvoice()}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              type="button"
              className="hid-btn hid-primary"
             onClick={() =>
  printMedicalDocument({
    type: 'invoice',
    record: invoice,
    paper: 'a4',
  })
}
            >
              <Printer size={16} />
              Print / Save PDF
            </button>
          </div>
        </div>
      </section>

      {                                        
                       
                                              }

      {loadError && (
        <div
          className="hid-message hid-danger hid-no-print"
          role="alert"
        >
          <CircleAlert size={17} />
          {loadError}
        </div>
      )}

      {operationError && (
        <div
          className="hid-message hid-danger hid-no-print"
          role="alert"
        >
          <CircleAlert size={17} />

          <span>
            {operationError}
          </span>

          <button
            type="button"
            onClick={() => setOperationError('')}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div
          className="hid-message hid-success hid-no-print"
          role="status"
        >
          <CheckCircle2 size={17} />

          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {                                        
                    
                                              }

      <section className="hid-stats hid-no-print">
        <IconCard
          icon={Receipt}
          label="Invoice Total"
          value={pkr(calculations.net)}
          description="After applied discount"
          tone="blue"
          reduced={reduced}
        />

        <IconCard
          icon={Wallet}
          label="Amount Paid"
          value={pkr(calculations.paid)}
          description="Non-refunded collections"
          tone="green"
          reduced={reduced}
        />

        <IconCard
          icon={Clock3}
          label="Balance Due"
          value={pkr(calculations.due)}
          description="Remaining payment"
          tone="amber"
          reduced={reduced}
        />

        <IconCard
          icon={CreditCard}
          label="Transactions"
          value={String(activePayments.length)}
          description={
            refundCount
              ? `${refundCount} refunded`
              : 'Recorded payments'
          }
          tone="purple"
          reduced={reduced}
        />
      </section>

      <div className="hid-workspace">

        {                                        
                                      
                                                }

        <section
          id="invoice-print-area"
          className="hid-document"
        >
          <header className="hid-doc-top">
            <div className="hid-brand">
              <InvoiceSettingsLogo
                src="/logo.png"
                alt="Hi Tech Diagnostic Centre"
              />

              <div>
                <h2>
                  Hi Tech Diagnostic Centre
                </h2>

                <p>
                  Care Today, Healthier Tomorrow.
                </p>
              </div>
            </div>

            <div className="hid-invoice-heading">
              <span>
                MEDICAL INVOICE
              </span>

              <h2>
                {invoice.invoice_number}
              </h2>

              <StatusBadge
                status={invoice.status}
              />
            </div>
          </header>

          <div className="hid-doc-rule" />

          {                            }

          <div className="hid-invoice-meta">

            <div className="hid-meta-group">
              <div className="hid-meta-icon">
                <UserRound size={18} />
              </div>

              <div>
                <small>
                  BILL TO
                </small>

                <strong>
                  {patientName}
                </strong>

                <span>
                  {invoice.patient?.patient_id ||
                    `Patient #${
                      invoice.patient?.id || '—'
                    }`}
                </span>

                {invoice.patient?.phone && (
                  <span>
                    {invoice.patient.phone}
                  </span>
                )}
              </div>
            </div>

            <div className="hid-meta-group">
              <div className="hid-meta-icon">
                <Receipt size={18} />
              </div>

              <div>
                <small>
                  INVOICE INFORMATION
                </small>

                <span>
                  Issued:{' '}
                  <strong>
                    {dateText(invoice.created_at)}
                  </strong>
                </span>

                <span>
                  Created by:{' '}
                  <strong>
                    {invoice.created_by?.name || '—'}
                  </strong>
                </span>

                <span>
                  Currency:{' '}
                  <strong>
                    PKR
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {                       }

          <div className="hid-doc-section-title">
            <FileText size={18} />

            <h3>
              Billable Services
            </h3>

            <small>
              {invoice.items?.length || 0} items
            </small>
          </div>

          <div className="hid-scroll-table">
            <table className="hid-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Service / Description</th>
                  <th>Category</th>

                  <th className="hid-right">
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody>
                {(invoice.items || []).length ? (
                  invoice.items.map(
                    (item, index) => (
                      <tr
                        key={item.id ?? index}
                      >
                        <td>
                          {index + 1}
                        </td>

                        <td className="hid-service-name">
                          {item.description}
                        </td>

                        <td>
                          {labelOf(
                            item.item_type
                          )}
                        </td>

                        <td className="hid-right hid-tabular">
                          {pkr(item.amount)}
                        </td>
                      </tr>
                    )
                  )
                ) : (
                  <tr>
                    <td
                      colSpan="4"
                      className="hid-empty"
                    >
                      No invoice items available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {                 }

          <div className="hid-doc-totals">
            <div className="hid-disclaimer">
              <ShieldCheck size={19} />

              <p>
                All charges are recorded in Pakistani
                Rupees. Please retain this invoice
                for your records.
              </p>
            </div>

            <div className="hid-total-list">
              <div>
                <span>
                  Subtotal
                </span>

                <strong>
                  {pkr(calculations.subtotal)}
                </strong>
              </div>

              <div>
                <span>
                  Discount
                </span>

                <strong>
                  − {pkr(calculations.appliedDiscount)}
                </strong>
              </div>

              <div className="hid-grand">
                <span>
                  Net Invoice Amount
                </span>

                <strong>
                  {pkr(calculations.net)}
                </strong>
              </div>

              <div>
                <span>
                  Amount Paid
                </span>

                <strong>
                  {pkr(calculations.paid)}
                </strong>
              </div>

              <div className="hid-due">
                <span>
                  Balance Due
                </span>

                <strong>
                  {pkr(calculations.due)}
                </strong>
              </div>
            </div>
          </div>

          {                     }

          <div className="hid-doc-section-title hid-payments-title">
            <CreditCard size={18} />

            <h3>
              Payment History
            </h3>

            <small>
              {payments.length} records
            </small>
          </div>

          <div className="hid-scroll-table">
            <table className="hid-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Reference</th>

                  <th className="hid-right">
                    Amount
                  </th>

                  <th>Status</th>

                  <th className="hid-no-print">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {payments.length ? (
                  payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <span className="hid-table-strong">
                          {dateText(
                            payment.created_at
                          )}
                        </span>

                        <small>
                          {timeText(
                            payment.created_at
                          )}
                        </small>
                      </td>

                      <td>
                        {labelOf(
                          payment.payment_method
                        )}
                      </td>

                      <td>
                        {payment.reference_number ||
                          '—'}
                      </td>

                      <td className="hid-right hid-tabular">
                        {pkr(payment.amount)}
                      </td>

                      <td>
                        <span
                          className={`hid-transaction-status ${
                            payment.is_refunded
                              ? 'refunded'
                              : 'received'
                          }`}
                        >
                          {payment.is_refunded
                            ? 'Refunded'
                            : 'Received'}
                        </span>
                      </td>

                      <td className="hid-no-print">
                        <button
  type="button"
  className="hid-refund"
  style={{ marginRight: 6 }}
  onClick={() =>
    printMedicalDocument({
      type: 'payment',
      record: invoice,
      payment,
      paper: 'thermal',
    })
  }
>
  <Receipt size={14} />
  Print Receipt
</button>
                        {canRefund &&
                        !payment.is_refunded ? (
                          <button
                            type="button"
                            className="hid-refund"
                            disabled={!!busy}
                            onClick={() => {
                              setRefunding(payment);
                              setRefundReason('');
                              setOperationError('');
                            }}
                          >
                            <RotateCcw size={14} />
                            Refund
                          </button>
                        ) : (
                          <span className="hid-muted">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan="6"
                      className="hid-empty"
                    >
                      No payments recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {                   }

          {invoice.notes && (
            <div className="hid-doc-notes">
              <strong>
                Invoice Notes
              </strong>

              <p>
                {invoice.notes}
              </p>
            </div>
          )}

          <footer className="hid-doc-footer">
            <span>
              Thank you for choosing Hi Tech
              Diagnostic Centre.
            </span>

            <span>
              Computer-generated invoice
            </span>
          </footer>
        </section>

        {                                        
                           
                                                }

        <aside className="hid-action-stack hid-no-print">

          {                      }

          <section className="hid-card">
            <header className="hid-card-title">
              <div className="hid-card-symbol">
                <Receipt size={20} />
              </div>

              <div>
                <h3>
                  Payment Overview
                </h3>

                <p>
                  Current invoice status
                </p>
              </div>

              <StatusBadge status={invoice.status} />
            </header>

            <div className="hid-card-content">
              <div className="hid-mini-line">
                <span>
                  Net Amount
                </span>

                <strong>
                  {pkr(calculations.net)}
                </strong>
              </div>

              <div className="hid-mini-line">
                <span>
                  Received
                </span>

                <strong>
                  {pkr(calculations.paid)}
                </strong>
              </div>

              <div className="hid-mini-due">
                <span>
                  Remaining
                </span>

                <strong>
                  {pkr(calculations.due)}
                </strong>
              </div>

              <div className="hid-progress-bar">
                <span
                  style={{
                    width: `${
                      calculations.net > 0
                        ? Math.min(
                            100,
                            Math.max(
                              0,
                              (calculations.paid /
                                calculations.net) *
                                100
                            )
                          )
                        : calculations.due === 0
                          ? 100
                          : 0
                    }%`,
                  }}
                />
              </div>

              <p className="hid-card-caption">
                Calculated from non-refunded payments.
              </p>
            </div>
          </section>

          {                     }

          {canBilling && !invoiceIsClosed && (
            <section className="hid-card">
              <header className="hid-card-title">
                <div className="hid-card-symbol green">
                  <CreditCard size={20} />
                </div>

                <div>
                  <h3>
                    Collect Payment
                  </h3>

                  <p>
                    Record a patient payment
                  </p>
                </div>
              </header>

              <form
                className="hid-form"
                onSubmit={savePayment}
              >
                <label>
                  Payment Method

                  <select
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setOperationError('');
                    }}
                    disabled={!!busy}
                  >
                    {METHODS.map(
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

                {isWaiver ? (
                  <div className="hid-waiver">
                    <CircleAlert size={17} />

                    This will mark the entire
                    remaining balance{' '}
                    {pkr(calculations.due)} as
                    Free after your confirmation.
                  </div>
                ) : (
                  <label>
                    Amount (PKR) *

                    <div className="hid-amount-field">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={amount}
                        onChange={(e) =>
                          setAmount(e.target.value)
                        }
                        placeholder="Enter amount"
                        disabled={!!busy}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setAmount(
                            String(calculations.due)
                          )
                        }
                        disabled={!!busy}
                      >
                        Full Due
                      </button>
                    </div>
                  </label>
                )}

                <label>
                  Reference Number (optional)

                  <input
                    value={reference}
                    maxLength={255}
                    onChange={(e) =>
                      setReference(e.target.value)
                    }
                    disabled={!!busy}
                    placeholder="Card / bank / receipt reference"
                  />
                </label>

                <label>
                  Notes (optional)

                  <textarea
                    rows={2}
                    value={paymentNotes}
                    onChange={(e) =>
                      setPaymentNotes(
                        e.target.value
                      )
                    }
                    disabled={!!busy}
                    placeholder="Internal payment notes..."
                  />
                </label>

                <button
                  type="submit"
                  className="hid-btn hid-primary hid-full"
                  disabled={!!busy}
                >
                  <Wallet size={16} />

                  {busy === 'payment'
                    ? 'Recording Payment...'
                    : isWaiver
                      ? 'Waive Remaining Balance'
                      : 'Collect Payment'}
                </button>
              </form>
            </section>
          )}

          {invoiceIsClosed && (
            <div className="hid-fully-paid">
              <CheckCircle2 size={18} />

              <span>
                No outstanding balance on this invoice.
              </span>
            </div>
          )}

          {                   }

          {canDiscount && (
            <section className="hid-card">
              <header className="hid-card-title">
                <div className="hid-card-symbol purple">
                  <Save size={19} />
                </div>

                <div>
                  <h3>
                    Adjust Discount
                  </h3>

                  <p>
                    Update discount and invoice notes
                  </p>
                </div>
              </header>

              <form
                className="hid-form"
                onSubmit={saveDiscount}
              >
                <label>
                  Discount Amount (PKR) *

                  <input
                    type="number"
                    required
                    min="0"
                    max={calculations.subtotal}
                    step="0.01"
                    value={discount}
                    onChange={(e) =>
                      setDiscount(e.target.value)
                    }
                    disabled={!!busy}
                  />
                </label>

                <label>
                  Invoice Notes

                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) =>
                      setNotes(e.target.value)
                    }
                    disabled={!!busy}
                    placeholder="Optional invoice notes..."
                  />
                </label>

                <p className="hid-card-caption">
                  Discount cannot exceed the subtotal
                  or reduce the net invoice below the
                  amount already paid.
                </p>

                <button
                  type="submit"
                  className="hid-btn hid-primary hid-full"
                  disabled={!!busy}
                >
                  <Save size={16} />

                  {busy === 'discount'
                    ? 'Saving...'
                    : 'Save Changes'}
                </button>
              </form>
            </section>
          )}

          <div className="hid-secure-note">
            <ShieldCheck size={18} />

            <span>
              All changes are processed by your
              existing Laravel billing API and
              server permissions.
            </span>
          </div>
        </aside>
      </div>

      {                                        
                                   
                                              }

      {refunding && (
        <div
          className="hid-modal-backdrop hid-no-print"
          onMouseDown={(event) => {
            if (
              event.currentTarget === event.target &&
              !busy
            ) {
              setRefunding(null);
            }
          }}
        >
          <section
            className="hid-refund-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hid-refund-title"
          >
            <header>
              <div>
                <h2 id="hid-refund-title">
                  <RotateCcw size={21} />
                  Refund Payment
                </h2>

                <p>
                  {pkr(refunding.amount)}
                  {' · '}
                  {labelOf(
                    refunding.payment_method
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setRefunding(null)
                }
                disabled={!!busy}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <form onSubmit={confirmRefund}>
              <div className="hid-refund-body">
                <p>
                  Refunds recalculate the invoice's
                  paid amount and outstanding
                  balance. Enter the reason
                  to proceed.
                </p>

                {operationError && (
                  <div
                    className="hid-message hid-danger"
                    role="alert"
                  >
                    <CircleAlert size={16} />
                    {operationError}
                  </div>
                )}

                <label>
                  Refund Reason *

                  <textarea
                    rows={3}
                    value={refundReason}
                    required
                    onChange={(e) =>
                      setRefundReason(
                        e.target.value
                      )
                    }
                    placeholder="Reason for refund..."
                    disabled={!!busy}
                  />
                </label>
              </div>

              <footer>
                <button
                  className="hid-btn hid-outline"
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    setRefunding(null)
                  }
                >
                  Cancel
                </button>

                <button
                  className="hid-btn hid-refund-confirm"
                  type="submit"
                  disabled={!!busy}
                >
                  <RotateCcw size={15} />

                  {busy === 'refund'
                    ? 'Refunding...'
                    : 'Confirm Refund'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}