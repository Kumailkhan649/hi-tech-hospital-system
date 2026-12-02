import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowDownRight, ArrowLeftRight, ArrowRight,
  Banknote, CalendarDays, ChevronLeft, ChevronRight,
  CreditCard, Download, FileDown, Filter, Landmark,
  Printer, ReceiptText, RefreshCw, Wallet,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import writeExcelFile from 'write-excel-file/browser';
import { getDailyReport } from '../api/payments.js';
import './cashier-daily-report.css';

const METHOD_LABELS = {
  cash: 'Cash',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  insurance: 'Insurance',
  reference: 'Reference',
};
const METHOD_COLORS = {
  cash: '#1768e8',
  card: '#13a989',
  bank_transfer: '#8058df',
  insurance: '#e49a3b',
  reference: '#617b9e',
};

const amount = (value) => Number(value || 0).toLocaleString('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const pkr = (value) => `PKR ${amount(value)}`;

function todayPK() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => parts.find((x) => x.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function dateLabel(day) {
  if (!day) return '—';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}
function shiftDate(day, offset) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function timeLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString('en-PK', {
    timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit',
  });
}
function failureText(err) {
  if (err?.response?.status === 403) return 'Your account does not have permission to read collection reports.';
  if (err?.response?.status === 401) return 'Session expired. Please sign in again.';
  if (err?.response?.status === 422) return 'The selected report date or filter is invalid.';
  return err?.response?.data?.message || 'Could not load payments. Check the API connection and try again.';
}
function saveBlob(blob, file) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

                                                                               
                                                                              
function exportPdf(report, rows) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(12, 47, 85);
  doc.rect(0, 0, 297, 31, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('HI TECH DIAGNOSTIC CENTRE', 12, 14);
  doc.setFontSize(10);
  doc.text('CASHIER - DAILY COLLECTION REPORT', 12, 22);
  doc.setTextColor(20, 47, 79);
  doc.setFontSize(10);
  doc.text(`Date: ${report.date}   |   Collection total: ${pkr(report.total_collected)}   |   Transactions: ${report.transaction_count}`, 12, 42);
  doc.setFontSize(8);
  doc.text(`Filter: ${METHOD_LABELS[report.selected_method] || 'All Methods'}    |    Transaction page: ${report.transactions?.current_page || 1} / ${report.transactions?.last_page || 1}`, 12, 48);
  const tableProps = {
    theme: 'striped',
    margin: { left: 12, right: 12 },
    styles: { fontSize: 9, cellPadding: 2.6 },
    headStyles: { fillColor: [21, 94, 178] },
  };
  autoTable(doc, {
    ...tableProps, startY: 54,
    head: [['Payment Method', 'Transactions', 'Collected (PKR)']],
    body: Object.entries(METHOD_LABELS).map(([key, label]) => [
      label, String(report.counts_by_method?.[key] || 0), amount(report.totals_by_method?.[key] || 0),
    ]),
    foot: [['TOTAL', String(report.transaction_count || 0), amount(report.total_collected || 0)]],
  });
  autoTable(doc, {
    ...tableProps, startY: (doc.lastAutoTable?.finalY || 92) + 11,
    head: [['Time (PKT)', 'Invoice', 'Patient', 'Method', 'Amount (PKR)', 'Received By']],
    body: rows.map((t) => [timeLabel(t.created_at), t.invoice_number || `#${t.invoice_id || '—'}`,
      t.patient_name || '—', METHOD_LABELS[t.payment_method] || t.payment_method,
      amount(t.amount), t.received_by || '—']),
  });
  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(90, 105, 126);
    doc.text('Collections exclude refunded and free/waived payments. Transaction detail is limited to the displayed page.', 12, 199);
    doc.text(`Page ${page} / ${count}`, 285, 199, { align: 'right' });
  }
  saveBlob(doc.output('blob'), `hitech-cashier-${report.date}-page-${report.transactions?.current_page || 1}.pdf`);
}

async function exportExcel(report, rows) {
  const head = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#154E87', textColor: '#FFFFFF' });
  const summary = [
    [head('HI TECH DIAGNOSTIC CENTRE'), head('DAILY CASHIER COLLECTIONS'), head('')],
    ['Date', report.date, ''],
    ['Total collected (PKR)', Number(report.total_collected || 0), ''],
    ['Total transactions', Number(report.transaction_count || 0), ''],
    ['Selected method', METHOD_LABELS[report.selected_method] || 'All Methods', ''],
    ['Filtered total (PKR)', Number(report.filtered_total || 0), ''],
    ['Note', 'Refunded and waived payments excluded', ''],
    ['', '', ''],
    [head('Payment method'), head('Transactions'), head('Collected (PKR)')],
    ...Object.entries(METHOD_LABELS).map(([key, label]) => [
      label, Number(report.counts_by_method?.[key] || 0), Number(report.totals_by_method?.[key] || 0),
    ]),
  ];
  const transactions = [
    [head('TRANSACTIONS - VISIBLE PAGE'), head(String(report.transactions?.current_page || 1)), head('')],
    ['Date', report.date, ''],
    ['Method', METHOD_LABELS[report.selected_method] || 'All Methods', ''],
    ['Important', 'Only the currently displayed transaction page is included', ''],
    ['', '', ''],
    [head('Time (PKT)'), head('Invoice'), head('Patient'), head('Method'), head('Amount (PKR)'), head('Received By')],
    ...rows.map((t) => [timeLabel(t.created_at), t.invoice_number || `#${t.invoice_id || ''}`,
      t.patient_name || '', METHOD_LABELS[t.payment_method] || t.payment_method,
      Number(t.amount || 0), t.received_by || '']),
  ];
  const blob = await writeExcelFile([
    { sheet: 'Collection Summary', data: summary, columns: [{ width: 33 }, { width: 45 }, { width: 26 }] },
    { sheet: 'Visible Transactions', data: transactions, columns: [{ width: 18 }, { width: 24 }, { width: 30 }, { width: 20 }, { width: 25 }, { width: 25 }] },
  ], { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
  saveBlob(blob, `hitech-cashier-${report.date}-page-${report.transactions?.current_page || 1}.xlsx`);
}

function Stat({ icon: Icon, label, value, detail, color = 'blue' }) {
  return (
    <article className={`cdr-stat cdr-stat-${color}`}>
      <div className="cdr-stat-icon"><Icon size={23} /></div>
      <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
    </article>
  );
}

export default function CashierDailyReport() {
  const [selectedDate, setSelectedDate] = useState(todayPK);
  const [reportDate, setReportDate] = useState(todayPK);
  const [method, setMethod] = useState('all');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getDailyReport(reportDate, { method, page })
      .then(({ data }) => {
        if (!active) return;
        setReport(data);
      })
      .catch((err) => {
        if (!active) return;
        setReport(null);
        setError(failureText(err));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reportDate, method, page, refresh]);

  const totals = report?.totals_by_method || {};
  const counts = report?.counts_by_method || {};
  const records = report?.transactions?.data || [];
  const maxPages = Number(report?.transactions?.last_page || 1);
  const currentPage = Number(report?.transactions?.current_page || page);
  const total = Number(report?.total_collected || 0);
  const cash = Number(totals.cash || 0);
  const nonCash = total - cash;
  const rows = useMemo(() => Object.entries(METHOD_LABELS).map(([key, label]) => ({
    key, label, total: Number(totals[key] || 0), count: Number(counts[key] || 0),
    share: total > 0 ? (Number(totals[key] || 0) / total) * 100 : 0,
  })), [totals, counts, total]);

  function applyDate(event) {
    event.preventDefault();
    if (!selectedDate) return;
    setPage(1);
    setReportDate(selectedDate);
    setRefresh((n) => n + 1);
  }
  function quickDate(value) {
    setSelectedDate(value);
    setReportDate(value);
    setPage(1);
    setRefresh((n) => n + 1);
  }
  async function downloadXlsx() {
    if (!report) return;
    setExporting(true);
    try { await exportExcel(report, records); }
    catch (err) { setError('Excel could not be generated. Please try again.'); }
    finally { setExporting(false); }
  }

  return (
    <main className="cdr-page">
      <header className="cdr-hero">
        <div className="cdr-hero-top"><Link to="/dashboard">Dashboard</Link><ChevronRight size={15}/><span>Daily Collection Report</span></div>
        <div className="cdr-hero-body">
          <div><span className="cdr-tag"><Wallet size={15}/> Cashier workspace</span>
            <h1>Daily Collection Report</h1>
            <p>Track received payments, daily totals and payment methods — based on saved hospital transactions.</p></div>
          <div className="cdr-hero-date"><CalendarDays size={23}/><div><small>Reporting date</small><strong>{dateLabel(reportDate)}</strong></div></div>
        </div>
      </header>

      <form className="cdr-toolbar" onSubmit={applyDate}>
        <label className="cdr-field"><span>Report date</span><input aria-label="Report date" type="date" required value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}/></label>
        <label className="cdr-field"><span>Payment method</span><select aria-label="Payment method" value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }}>
          <option value="all">All payment methods</option>{Object.entries(METHOD_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button className="cdr-primary" type="submit" disabled={loading}><Filter size={16}/> Generate Report</button>
        <button type="button" className="cdr-refresh" title="Refresh report" aria-label="Refresh report" onClick={() => setRefresh((x) => x + 1)} disabled={loading}><RefreshCw size={17}/></button>
      </form>

      <nav className="cdr-shortcuts" aria-label="Quick dates">
        <span>Quick view:</span><button type="button" onClick={() => quickDate(todayPK())}>Today</button>
        <button type="button" onClick={() => quickDate(shiftDate(todayPK(), -1))}>Yesterday</button>
        <button type="button" onClick={() => quickDate(shiftDate(todayPK(), -7))}>7 days ago</button>
      </nav>

      {error && <div className="cdr-message cdr-error" role="alert"><AlertCircle size={19}/><span>{error}</span><button type="button" onClick={() => setRefresh((x) => x + 1)}>Retry</button></div>}
      {loading && <div className="cdr-message" role="status">Loading authorized cashier transactions...</div>}

      <section className="cdr-stats" aria-label="Collections summary">
        <Stat icon={Wallet} label="Total collected" value={report ? pkr(total) : '—'} detail="Excludes refunds & waivers" color="blue"/>
        <Stat icon={Banknote} label="Cash payments" value={report ? pkr(cash) : '—'} detail={`${Number(counts.cash || 0)} transactions`} color="mint"/>
        <Stat icon={CreditCard} label="Non-cash collected" value={report ? pkr(nonCash) : '—'} detail="Card, transfer, insurance, reference" color="purple"/>
        <Stat icon={ReceiptText} label="Payment transactions" value={report ? Number(report.transaction_count || 0).toLocaleString('en-PK') : '—'} detail="Recorded on selected date" color="orange"/>
      </section>

      <section className="cdr-columns">
        <div className="cdr-panel">
          <div className="cdr-panel-heading"><div><h2>Collections by payment method</h2><p>Actual payments received on the selected date</p></div><ArrowLeftRight size={20}/></div>
          {!report ? <div className="cdr-empty">No collection data loaded.</div> : rows.every((r) => r.total === 0)
            ? <div className="cdr-empty">No collected payments for {dateLabel(reportDate)}. Choose another date to view records.</div>
            : <div className="cdr-methods">{rows.map((r) => <div className="cdr-method" key={r.key}>
              <div className="cdr-method-line"><strong>{r.label}</strong><span>{pkr(r.total)} <small>({r.count})</small></span></div>
              <div className="cdr-bar-track"><div style={{ width: `${Math.min(100, r.share)}%`, background: METHOD_COLORS[r.key] }} /></div>
            </div>)}</div>}
        </div>
        <div className="cdr-panel cdr-panel-actions">
          <div className="cdr-panel-heading"><div><h2>Report actions</h2><p>Print and download your authorized figures</p></div><Download size={20}/></div>
          <button type="button" onClick={() => window.print()}><Printer size={18}/> Print collection report <ArrowRight size={17}/></button>
          <button type="button" disabled={!report || loading} onClick={() => exportPdf(report, records)}><FileDown size={18}/> Download PDF <ArrowRight size={17}/></button>
          <button type="button" disabled={!report || loading || exporting} onClick={downloadXlsx}><Download size={18}/> {exporting ? 'Preparing Excel...' : 'Download Excel'} <ArrowRight size={17}/></button>
          <Link to="/invoices"><ReceiptText size={18}/> Go to invoices <ArrowRight size={17}/></Link>
          <p>PDF and Excel include the complete summary and <strong>the current transaction page only</strong>. Use pagination to view other transactions.</p>
        </div>
      </section>

      <section className="cdr-panel cdr-transactions">
        <div className="cdr-panel-heading cdr-heading-wrap"><div><h2>Recorded payments</h2><p>{METHOD_LABELS[method] || 'All methods'} · {dateLabel(reportDate)} · {report ? `${report.filtered_transaction_count || 0} matching payments` : 'Not loaded'}</p></div>
          {report && <div className="cdr-filtered"><small>Matching collection</small><strong>{pkr(report.filtered_total)}</strong></div>}
        </div>
        <div className="cdr-table-scroll"><table className="cdr-table"><thead><tr><th>Time</th><th>Invoice</th><th>Patient</th><th>Payment method</th><th>Reference</th><th>Received by</th><th className="cdr-amount-col">Amount</th></tr></thead>
          <tbody>{records.length ? records.map((t) => <tr key={t.id}>
            <td>{timeLabel(t.created_at)}</td>
            <td>{t.invoice_id ? <Link className="cdr-invoice-link" to={`/invoices/${t.invoice_id}`}>{t.invoice_number || `#${t.invoice_id}`}<ArrowDownRight size={13}/></Link> : '—'}</td>
            <td>{t.patient_name || '—'}</td>
            <td><span className="cdr-method-pill">{METHOD_LABELS[t.payment_method] || t.payment_method || '—'}</span></td>
            <td>{t.reference_number || '—'}</td><td>{t.received_by || '—'}</td><td className="cdr-amount-col">{pkr(t.amount)}</td>
          </tr>) : <tr><td className="cdr-empty-table" colSpan={7}>{loading ? 'Loading transactions...' : 'No payment transactions found for this date and method.'}</td></tr>}</tbody>
        </table></div>
        <div className="cdr-pagination"><span>Showing page {currentPage} of {maxPages} · {report?.transactions?.total || 0} matching transactions</span><div>
          <button type="button" disabled={loading || currentPage <= 1} onClick={() => setPage((x) => Math.max(1, x - 1))}><ChevronLeft size={17}/> Previous</button>
          <button type="button" disabled={loading || currentPage >= maxPages} onClick={() => setPage((x) => x + 1)}>Next <ChevronRight size={17}/></button>
        </div></div>
      </section>
      <footer className="cdr-footer"><Landmark size={16}/> Recorded collections exclude refunded and free/waived payments. Historical figures can change after later refunds. Gross billing is not the same as payments collected.</footer>
    </main>
  );
}
