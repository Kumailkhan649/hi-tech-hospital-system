
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Printer,
  ReceiptText,
  CreditCard,
  LoaderCircle,
  ExternalLink,
} from 'lucide-react';

import { getInvoices, getInvoice } from '../api/invoices.js';
import { printMedicalDocument } from '../utils/hospitalPrint.js';

import './lab-documents-center.css';

function messageFrom(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    'Unable to load billing records.'
  );
}

function formatMoney(value) {
  return `PKR ${Number(value || 0).toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function LabDocumentsCenter({
  row,
  onPrintSlip,
  onPrintReport,
  canAccessBilling,
}) {
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [invoices, setInvoices] = useState([]);
  const [warning, setWarning] = useState('');
  const [searchedCount, setSearchedCount] = useState(0);

  useEffect(() => {
    setLoading(false);
    setSearched(false);
    setInvoices([]);
    setWarning('');
    setSearchedCount(0);
  }, [row?.id]);

  const result =
    row?.result && typeof row.result === 'object'
      ? row.result
      : null;

  const verified = !!(
    result?.verified_at &&
    row?.status === 'completed'
  );

  async function findBilling() {
    if (!canAccessBilling || loading) return;

    if (!row?.patient?.id) {
      setWarning(
        'Patient ID is unavailable. Locate the receipt from Invoices.'
      );
      return;
    }

    setLoading(true);
    setWarning('');
    setSearched(false);
    setInvoices([]);
    setSearchedCount(0);

    try {
      const linked = [];
      let scanned = 0;
      const maxPages = 5;
      let morePages = false;
      let incomplete = false;

      for (let page = 1; page <= maxPages; page += 1) {
        const response = await getInvoices({
          patient_id: row.patient.id,
          page,
        });

        const data = response?.data;

        const entries = Array.isArray(data?.data)
          ? data.data
          : [];

        const lastPage = Number(
          data?.last_page ??
          data?.meta?.last_page ??
          1
        );

        if (!entries.length) break;

        scanned += entries.length;

        const details = await Promise.allSettled(
          entries.map((item) => getInvoice(item.id))
        );

        details.forEach((outcome) => {
          if (outcome.status !== 'fulfilled') {
            incomplete = true;
            return;
          }

          const body = outcome.value?.data;

          const invoice =
            body?.invoice ||
            body?.data?.invoice ||
            body?.data ||
            body;

          if (!Array.isArray(invoice?.items)) {
            incomplete = true;
            return;
          }

          const exactMatch = invoice.items.some(
            (item) =>
              item.item_type === 'lab_test' &&
              item.item_id != null &&
              Number(item.item_id) === Number(row.id)
          );

          if (exactMatch) {
            linked.push(invoice);
          }
        });

        if (page >= lastPage) break;

        if (page === maxPages) {
          morePages = true;
        }
      }

      setInvoices(linked);
      setSearchedCount(scanned);
      setSearched(true);

      if (morePages || incomplete) {
        setWarning(
          'Some billing records could not be checked. ' +
          'Use Invoices to review any missing or older records.'
        );
      }
    } catch (error) {
      setWarning(messageFrom(error));
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }

  async function printBillingDocument(
    type,
    invoice,
    payment = null
  ) {
    try {
      await printMedicalDocument({
        type,
        record: invoice,
        ...(payment ? { payment } : {}),
        paper: type === 'payment' ? 'thermal' : 'a4',
      });
    } catch (error) {
      setWarning(messageFrom(error));
    }
  }

  return (
    <section
      className="htld-center"
      aria-label="Laboratory documents and receipts"
    >
      <div className="htld-heading">
        <h3>
          <Printer size={17} />
          Documents &amp; Receipts
        </h3>
        <p>
          All printing options for this request
          are organized here.
        </p>
      </div>

      <div className="htld-actions">
        <button
          type="button"
          className="htld-choice"
          onClick={onPrintSlip}
        >
          <FileText size={20} />

          <span>
            <strong>Request Slip</strong>
            <small>Investigation request · 80 mm</small>
          </span>
        </button>

        <button
          type="button"
          className="htld-choice"
          onClick={onPrintReport}
          disabled={!result?.id}
        >
          <Printer size={20} />

          <span>
            <strong>Lab Report</strong>

            <small>
              {result?.id
                ? `${verified ? 'Verified' : 'Draft'} · A4`
                : 'Available after result entry'}
            </small>
          </span>
        </button>

        <button
          type="button"
          className="htld-choice"
          onClick={findBilling}
          disabled={!canAccessBilling || loading}
        >
          {loading ? (
            <LoaderCircle
              size={20}
              className="htld-spin"
            />
          ) : (
            <ReceiptText size={20} />
          )}

          <span>
            <strong>Billing &amp; Receipt</strong>

            <small>
              {!canAccessBilling
                ? 'Authorized billing access only'
                : loading
                  ? 'Finding related invoice...'
                  : 'Invoice and actual payments'}
            </small>
          </span>
        </button>
      </div>

      {warning && (
        <p className="htld-warning" role="status">
          {warning}
        </p>
      )}

      {searched && canAccessBilling && (
        <div className="htld-billing">
          {invoices.length ? (
            invoices.map((invoice) => {
              const payments = (
                Array.isArray(invoice.payments)
                  ? invoice.payments
                  : []
              ).filter((payment) => !payment.is_refunded);

              return (
                <div
                  className="htld-invoice"
                  key={invoice.id}
                >
                  <div className="htld-invoice-top">
                    <div>
                      <strong>
                        {invoice.invoice_number ||
                          `Invoice #${invoice.id}`}
                      </strong>

                      <small>
                        Linked laboratory item ·{' '}
                        {invoice.status || '—'}
                      </small>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        printBillingDocument(
                          'invoice',
                          invoice
                        )
                      }
                    >
                      <FileText size={15} />
                      Print Invoice
                    </button>
                  </div>

                  {payments.length ? (
                    payments.map((payment) => (
                      <div
                        className="htld-payment"
                        key={payment.id}
                      >
                        <div>
                          <strong>
                            Receipt #{payment.id}
                          </strong>

                          <small>
                            {formatMoney(payment.amount)}
                            {' · '}
                            {payment.payment_method ||
                              'Payment'}
                          </small>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            printBillingDocument(
                              'payment',
                              invoice,
                              payment
                            )
                          }
                        >
                          <CreditCard size={15} />
                          Print Receipt
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="htld-note">
                      No payment recorded.
                      Payment receipt unavailable.
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <p className="htld-note">
              No invoice with an exactly linked
              Lab Request item was found among{' '}
              {searchedCount} recent patient invoices.

              A payment receipt requires an existing
              matching invoice and payment record.
            </p>
          )}

          <Link
            to="/invoices"
            className="htld-invoices-link"
          >
            <ExternalLink size={14} />
            Open Invoices
          </Link>
        </div>
      )}

      {!canAccessBilling && (
        <p className="htld-footnote">
          Payment receipts are handled by
          authorized billing staff in Invoices.
        </p>
      )}
    </section>
  );
}
