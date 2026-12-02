import { useState } from 'react';
import axiosClient from '../api/axiosClient.js';

const today = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (key) => parts.find((part) => part.type === key)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
};

function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function escapeCsv(value) {
  const text = String(value ?? '');
  const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function createCsv(data) {
  const summary = data.summary || {};
  const rows = [
    ['HI TECH DIAGNOSTIC CENTRE', 'OPERATIONAL AND FINANCIAL REPORT'],
    ['Report Period', data.period],
    ['Date From', data.date_from],
    ['Date To', data.date_to],
    ['Generated At', data.generated_at],
    [],
    ['Metric', 'Value'],
    ['Total Registered Patients (All Time)', summary.patients_total_all_time],
    ['New Patients', summary.new_patients?.value],
    ['Consultations', summary.consultations?.value],
    ['Lab Requests', summary.lab_tests?.value],
    ['Radiology Requests', summary.radiology_scans?.value],
    ['Appointments', data.appointments?.total],
    ['Gross Billed PKR', data.service_billing?.gross_before_invoice_discounts],
    ['Recorded Collections PKR', data.payments?.recorded_collections],
    [],
    ['Service', 'Department', 'Items', 'Gross Billed PKR'],
    ...(data.service_billing?.rows || []).map((row) => [
      row.service, row.department, row.count, row.gross_billed,
    ]),
    [],
    ['Payment Method', 'Transactions', 'Amount PKR', 'Included In Collections'],
    ...(data.payments?.by_method || []).map((row) => [
      row.method, row.transaction_count, row.recorded_amount,
      row.included_in_collections ? 'Yes' : 'No',
    ]),
    [],
    ['Note', 'Gross billing and recorded collections are different measures.'],
    ['Note', 'Refunds and waivers are excluded from collections.'],
    ['Note', 'Historical totals may change after subsequent refunds.'],
  ];
  return new Blob(
    ['\ufeff', rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')],
    { type: 'text/csv;charset=utf-8' }
  );
}

const fieldStyle = {
  padding: '10px 12px',
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  width: '100%',
  background: '#fff',
  color: '#172033',
};

export default function PeriodReportDownloads() {
  const [period, setPeriod] = useState('monthly');
  const [date, setDate] = useState(today);
  const [format, setFormat] = useState('pdf');
  const [generated, setGenerated] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  async function generate(event) {
    event.preventDefault();
    if (!date || loading) return;
    setLoading(true);
    setError('');
    setGenerated(null);
    try {
      const response = await axiosClient.get('/reports/period-analytics', {
        params: { period, date },
      });
      const data = response.data;
      if (!data?.summary || !data?.service_billing || !data?.payments ||
          data.period !== period || !data.date_from || !data.date_to) {
        throw new Error('The reporting API returned an incomplete response.');
      }
      setGenerated(data);
    } catch (err) {
      setError(err?.response?.status === 403
        ? 'Your account is not authorized to generate this report.'
        : err?.response?.status === 401
          ? 'Your session has expired. Please sign in again.'
          : err?.response?.data?.message || err.message || 'Report generation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function download() {
    if (!generated || downloading) return;
    setDownloading(true);
    setError('');
    try {
      const name = `hitech-${generated.period}-${generated.date_from}-to-${generated.date_to}`;
      if (format === 'csv') {
        saveFile(createCsv(generated), `${name}.csv`);
      } else {
        const exports = await import('../utils/dailyReportExports.js');
        const payload = {
          daily: generated,
          rows: generated.service_billing.rows,
          payments: generated.payments.by_method,
          date: generated.date,
          date_from: generated.date_from,
          date_to: generated.date_to,
          period: generated.period,
          department: 'all',
          service: 'all',
          method: 'all',
          scope: 'day',
        };
        if (format === 'pdf') {
          saveFile(exports.createReportPdf(payload), `${name}.pdf`);
        } else {
          const blob = await exports.createReportXlsx(payload);
          saveFile(blob, `${name}.xlsx`);
        }
      }
    } catch (err) {
      setError(err.message || 'Report download failed.');
    } finally {
      setDownloading(false);
    }
  }

  function updatePeriod(value) {
    setPeriod(value);
    setGenerated(null);
    setError('');
  }

  function updateDate(value) {
    setDate(value);
    setGenerated(null);
    setError('');
  }

  return (
    <section style={{
      background: '#fff',
      border: '1px solid #dbe5f1',
      borderRadius: 16,
      padding: 22,
      margin: '22px 0',
      boxShadow: '0 4px 18px rgba(15, 45, 85, 0.05)',
    }}>
      <h2 style={{ margin: '0 0 6px', color: '#14375d', fontSize: 21 }}>
        Generate Period Report
      </h2>
      <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 13 }}>
        Download hospital operational and financial summaries for a selected period.
      </p>
      <form onSubmit={generate} style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
        gap: 12,
        alignItems: 'end',
      }}>
        <label style={{ display: 'grid', gap: 7, fontSize: 13 }}>
          <strong>Report Period</strong>
          <select aria-label="Period report type" style={fieldStyle}
            value={period} onChange={(event) => updatePeriod(event.target.value)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>
        <label style={{ display: 'grid', gap: 7, fontSize: 13 }}>
          <strong>Select Date</strong>
          <input aria-label="Period report date" type="date" required
            style={fieldStyle} value={date}
            onChange={(event) => updateDate(event.target.value)}/>
        </label>
        <label style={{ display: 'grid', gap: 7, fontSize: 13 }}>
          <strong>Export Format</strong>
          <select aria-label="Period report export format" style={fieldStyle}
            value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="pdf">PDF Document</option>
            <option value="xlsx">Excel Spreadsheet</option>
            <option value="csv">CSV File</option>
          </select>
        </label>
        <button type="submit" disabled={loading}
          style={{
            ...fieldStyle, background: '#1769e8', color: '#fff',
            border: 0, fontWeight: 600, cursor: loading ? 'wait' : 'pointer',
          }}>
          {loading ? 'Generating...' : 'Generate Report'}
        </button>
      </form>
      {error && (
        <p role="alert" style={{ color: '#b42318', margin: '14px 0 0' }}>
          {error}
        </p>
      )}
      {generated && (
        <div style={{
          marginTop: 18, padding: 15, borderRadius: 10,
          background: '#f1f7ff', display: 'flex',
          alignItems: 'center', justifyContent: 'space-between',
          gap: 14, flexWrap: 'wrap',
        }}>
          <div>
            <strong style={{ color: '#123b66' }}>
              {generated.period.toUpperCase()} REPORT READY
            </strong>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              {generated.date_from} to {generated.date_to}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Gross billing: PKR {Number(generated.service_billing.gross_before_invoice_discounts || 0).toLocaleString('en-PK')}
              {' | '}
              Collections: PKR {Number(generated.payments.recorded_collections || 0).toLocaleString('en-PK')}
            </div>
          </div>
          <button type="button" disabled={downloading} onClick={download}
            style={{
              border: 0, borderRadius: 8, padding: '11px 18px',
              background: '#0f766e', color: '#fff',
              fontWeight: 600, cursor: downloading ? 'wait' : 'pointer',
            }}>
            {downloading ? 'Preparing Download...' : `Download ${format.toUpperCase()}`}
          </button>
        </div>
      )}
    </section>
  );
}
