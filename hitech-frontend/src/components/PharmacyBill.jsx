
import { useEffect, useState } from 'react';
import {
  CheckCircle2, CreditCard, Loader2,
  Printer, ReceiptText, X
} from 'lucide-react';
import { recordPharmacyPayment, getPharmacyCollection, confirmPharmacyCollection } from '../api/dispensing.js';
import './pharmacy-bill.css';
import useHospitalBranding from '../hooks/useHospitalBranding.js';
import { getHospitalBranding } from '../api/hospitalBranding.js';
import './pharmacy-receipt-enhancements.css';
import { requestSiteConfirm } from './siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS



const money = (value) => Number(value || 0).toLocaleString('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const dateText = (value) => value
  ? new Date(value).toLocaleString('en-PK', {
      timeZone: 'Asia/Karachi',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  : '—';


export default function PharmacyBill({ invoice, onChange, onClose }) {
  const branding = useHospitalBranding();
  const [hospitalContact, setHospitalContact] = useState(null);

  useEffect(() => {
    let active = true;

    getHospitalBranding()
      .then((data) => {
        if (active) setHospitalContact(data || null);
      })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  const hospital = { ...branding, ...(hospitalContact || {}) };

  const clinicAddress = [
    hospital.address,
    [hospital.city, hospital.province].filter(Boolean).join(', '),
    hospital.country
  ].filter(Boolean).join(' | ');

  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [collection, setCollection] = useState(null);
  const [collectionLoading, setCollectionLoading] = useState(true);
  const [collectionBusy, setCollectionBusy] = useState(false);
  const [collectionError, setCollectionError] = useState('');
  const [canConfirmCollection, setCanConfirmCollection] = useState(false);

  useEffect(() => {
    let active = true;

    setCollection(null);
    setCollectionLoading(true);
    setCollectionError('');
    setCanConfirmCollection(false);

    async function loadCollection() {
      try {
        const response = await getPharmacyCollection(invoice.id);

        if (!active) return;

        setCollection(response.data?.collection || null);
        setCanConfirmCollection(
          response.data?.can_confirm === true
        );
      } catch (err) {
        if (!active) return;

        setCollectionError(
          err.response?.data?.message ||
          'Unable to load medicine collection status.'
        );
      } finally {
        if (active) setCollectionLoading(false);
      }
    }

    loadCollection();

    return () => {
      active = false;
    };
  }, [invoice.id]);

  async function confirmMedicineHandover() {
    if (
      collectionBusy ||
      collectionLoading ||
      collection?.confirmed ||
      !canConfirmCollection
    ) {
      return;
    }

    const accepted = await requestSiteConfirm(
      'Confirm that these medicines have physically been handed to the patient or authorized recipient? This action is permanent and will notify the prescribing doctor.'
    );

    if (!accepted) return;

    setCollectionBusy(true);
    setCollectionError('');

    try {
      const response = await confirmPharmacyCollection(invoice.id);

      if (response.data?.collection?.confirmed !== true) {
        throw new Error('Server did not confirm medicine handover.');
      }

      setCollection(response.data.collection);
    } catch (err) {
      setCollectionError(
        err.response?.data?.message ||
        err.message ||
        'Unable to confirm medicine handover.'
      );
    } finally {
      setCollectionBusy(false);
    }
  }

  useEffect(() => {
    setAmount(Number(invoice.balance_due || 0).toFixed(2));
  }, [invoice.id, invoice.balance_due]);

  async function recordPayment(event) {
    event.preventDefault();
    setError('');

    const value = Number(amount);

    if (
      !Number.isFinite(value) ||
      value < 0.01 ||
      value > Number(invoice.balance_due) ||
      !/^\d+(\.\d{1,2})?$/.test(amount)
    ) {
      setError('Enter a valid amount up to the balance due.');
      return;
    }

    if (!await requestSiteConfirm(
      `Have you actually received PKR ${money(value)} by ${method.replace('_', ' ')}?`
    )) return;

    setSaving(true);

    try {
      const response = await recordPharmacyPayment(invoice.id, {
        amount: value,
        payment_method: method,
        reference_number: reference.trim() || null
      });

      onChange(response.data.invoice);
      setReference('');
    } catch (err) {
      const first = Object.values(
        err.response?.data?.errors || {}
      )[0];

      setError(
        first?.[0] ||
        err.response?.data?.message ||
        'Could not save payment.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="pb-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <section
        className="pb-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Pharmacy bill"
      >
        <header className="pb-toolbar">
          <strong>
            <ReceiptText size={18} />
            Pharmacy Bill & Receipt
          </strong>

          <div>
            <button
              type="button"
              onClick={() => window.print()}
            >
              <Printer size={16} />
              Print / Save PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

                  <div
            style={{
              padding: '12px 18px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              background: '#fff'
            }}
          >
            <div style={{ flex: '1 1 220px' }}>
              <strong style={{ display: 'block', fontSize: 13 }}>
                Medicine collection
              </strong>

              {collectionLoading ? (
                <small>Checking collection status...</small>
              ) : collection?.confirmed ? (
                <small role="status">
                  Confirmed by {collection.confirmed_by_name || 'authorized staff'}
                  {collection.confirmed_at
                    ? ` on ${new Date(collection.confirmed_at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}`
                    : ''}
                </small>
              ) : (
                <small>
                  Confirm only after physical medicine handover.
                  Payment status remains separate.
                </small>
              )}

              {collectionError && (
                <p role="alert" style={{ color: '#b42318', fontSize: 12, margin: '5px 0 0' }}>
                  {collectionError}
                </p>
              )}
            </div>

            {!collectionLoading &&
              !collection?.confirmed &&
              canConfirmCollection && (
                <button
                  type="button"
                  onClick={confirmMedicineHandover}
                  disabled={collectionBusy}
                  style={{
                    border: '1px solid #4c297a',
                    background: '#4c297a',
                    color: '#fff',
                    borderRadius: 7,
                    padding: '9px 13px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: collectionBusy ? 'wait' : 'pointer',
                    opacity: collectionBusy ? 0.65 : 1
                  }}
                >
                  {collectionBusy
                    ? 'Confirming...'
                    : 'Confirm Medicine Collected'}
                </button>
              )}

            {collection?.confirmed && (
              <span
                role="status"
                style={{ fontSize: 12, color: '#236348', fontWeight: 600 }}
              >
                Collection confirmed
              </span>
            )}
          </div>
          <div className="pb-print-area">

          <div className="pb-head">
            <div className="pb-hospital-brand">
              {branding.logo_url && (
                <img
                  src={branding.logo_url}
                  alt="Hospital logo"
                  className="pb-hospital-logo"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              )}

              <div>
                <h2>
                  {hospital.hospital_name || 'Hi Tech Diagnostic Centre'}
                </h2>

                <p>Pharmacy Medicine Bill</p>
    <div className="pb-hospital-contact">
      {clinicAddress && <span>Address: {clinicAddress}</span>}
      {hospital.phone && <span>Phone: {hospital.phone}</span>}
      {hospital.email && <span>Email: {hospital.email}</span>}
    </div>
              </div>
            </div>


            <span className={`pb-status pb-${invoice.status}`}>
              {invoice.status === 'paid'
                ? 'PAID RECEIPT'
                : invoice.status === 'partial'
                  ? 'PARTIALLY PAID'
                  : 'PAYMENT DUE'}
            </span>
          </div>

          <div className="pb-info">
            <div>
              <small>Bill Number</small>
              <b>{invoice.invoice_number}</b>
            </div>
            <div>
              <small>Date</small>
              <b>{dateText(invoice.created_at)}</b>
            </div>
            <div>
              <small>{invoice.patient ? 'Patient' : 'Customer'}</small>
              <b>{invoice.patient?.full_name || invoice.walk_in_customer_name || 'Walk-in Customer'}</b>
            </div>
            <div>
              <small>{invoice.patient ? 'Patient ID' : 'Customer Type'}</small>
              <b>
                {invoice.patient?.patient_id || invoice.patient?.id || 'Walk-in (unregistered)'}
              </b>
            </div>
            {invoice.walk_in_customer_phone && (
              <div><small>Contact (walk-in)</small><b>{invoice.walk_in_customer_phone}</b></div>
            )}
            <div>
              <small>Dispensed By</small>
              <b>{invoice.created_by || '—'}</b>
            </div>
          </div>

          <div className="pb-scroll">
            <table className="pb-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Medicine</th>
                  <th>Qty</th>
                  <th>Unit Price (PKR)</th>
                  <th>Amount (PKR)</th>
                </tr>
              </thead>

              <tbody>
                {invoice.items?.map((item, index) => (
                  <tr key={item.dispensed_medicine_id}>
                    <td>{index + 1}</td>
                    <td>{item.medicine_name}</td>
                    <td>
                      {item.quantity} {item.unit || ''}
                    </td>
                    <td>{money(item.unit_price)}</td>
                    <td>{money(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pb-totals">
            <div>
              <span>Subtotal</span>
              <b>PKR {money(invoice.subtotal)}</b>
            </div>
            <div>
              <span>Discount</span>
              <b>PKR {money(invoice.discount)}</b>
            </div>
            <div className="pb-grand">
              <span>Grand Total</span>
              <b>PKR {money(invoice.grand_total)}</b>
            </div>
            <div>
              <span>Amount Received</span>
              <b>PKR {money(invoice.paid_amount)}</b>
            </div>
            <div className="pb-due">
              <span>Balance Due</span>
              <b>PKR {money(invoice.balance_due)}</b>
            </div>
          </div>

          {invoice.payments?.length > 0 && (
            <div className="pb-payments">
              <strong>Recorded Payments</strong>

              {invoice.payments.map((payment) => (
                <div key={payment.id}>
                  <span>
                    {dateText(payment.created_at)}
                    {' · '}
                    {payment.payment_method.replace('_', ' ')}
                  </span>
                  <b>PKR {money(payment.amount)}</b>
                </div>
              ))}
            </div>
          )}

          <p className="pb-footnote">
            {invoice.status === 'paid'
              ? 'Payment received. Thank you.'
              : 'This document is a pharmacy bill. An outstanding balance remains; it is not a fully paid receipt.'}
          </p>
          {hospital.receipt_footer_text && (
            <p className="pb-custom-footer">
              {hospital.receipt_footer_text}
            </p>
          )}
        </div>

        {Number(invoice.balance_due) > 0 && (
          <form
            className="pb-payment-form"
            onSubmit={recordPayment}
          >
            <h3>
              <CreditCard size={17} />
              Record Received Payment
            </h3>

            <p>
              Only record money actually received.
              Card and bank payments must be confirmed
              outside this software.
            </p>

            <div className="pb-fields">
              <label>
                Amount received (PKR)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={invoice.balance_due}
                  required
                  value={amount}
                  onChange={(event) =>
                    setAmount(event.target.value)
                  }
                />
              </label>

              <label>
                Method
                <select
                  value={method}
                  onChange={(event) =>
                    setMethod(event.target.value)
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">
                    Bank Transfer
                  </option>
                </select>
              </label>

              <label>
                Reference (optional)
                <input
                  value={reference}
                  maxLength={255}
                  onChange={(event) =>
                    setReference(event.target.value)
                  }
                />
              </label>
            </div>

            {error && (
              <p className="pb-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="pb-pay-button"
              type="submit"
              disabled={saving}
            >
              {saving ? (
                <Loader2 size={16} className="hd-spin" />
              ) : (
                <CheckCircle2 size={16} />
              )}

              {saving
                ? 'Recording...'
                : 'Confirm Received Payment'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
