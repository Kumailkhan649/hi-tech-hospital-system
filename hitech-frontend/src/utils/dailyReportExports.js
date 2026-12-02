
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import writeExcelFile from 'write-excel-file/browser';

const n = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const money = (value) => n(value).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const methods = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', insurance: 'Insurance', reference: 'Reference', free: 'Free / Waived' };
const nice = (value) => !value || value === 'all' ? 'All' : String(value).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function prepare(report) {
  if (!report?.daily) throw new Error('Report data is not available.');
  const daily = report.daily;
  const summary = daily.summary || {};
  const rows = Array.isArray(report.rows) ? report.rows : daily.service_billing?.rows || [];
  const method = report.method || 'all';
  const paymentRows = Array.isArray(report.payments) ? report.payments : daily.payments?.by_method || [];
  const payments = paymentRows.filter((row) => method === 'all' || row.method === method);
  const collected = payments.reduce((total, row) => total + (row.included_in_collections ? n(row.recorded_amount) : 0), 0);
  const gross = rows.reduce((total, row) => total + n(row.gross_billed), 0);
  const items = rows.reduce((total, row) => total + n(row.count), 0);
  const period = report.period ? `: ` + report.date_from + ' to ' + report.date_to : report.scope === 'all' ? 'All Records' : `Single Day: ${report.date || daily.date || ''}`;
  const filters = `Department: ${nice(report.department)} | Service: ${nice(report.service)} | Payment: ${nice(method)}`;
  const generated = String(daily.generated_at || new Date().toISOString()).replace('T', ' ').slice(0, 19);
  const registrations = n(summary.new_patients?.value);
  const consultations = n(summary.consultations?.value);
  const labs = n(summary.lab_tests?.value);
  const radiology = n(summary.radiology_scans?.value);
  const appointments = n(daily.appointments?.total);
  const metrics = [
    ['Registered patients (all-time)', n(summary.patients_total_all_time)],
    ['Patient registrations (period)', registrations],
    ['Consultations', consultations],
    ['Laboratory requests', labs],
    ['Radiology requests', radiology],
    ['Appointments', appointments],
    ['Billed service items', items],
    ['Gross service billing (PKR)', gross],
    ['Recorded collections (PKR)', collected]
  ];
  return { rows, payments, collected, gross, items, period, filters, generated, registrations, consultations, labs, radiology, appointments, metrics };
}

function filename(report, ext) {
  const period = report.period ? `--to-` : report.scope === 'all' ? 'all-records' : String(report.date || report.daily?.date || 'daily').replace(/[^0-9-]/g, '');
  return `hitech-report-${period}.${ext}`;
}

function section(doc, title, y) {
  doc.setFillColor(235, 244, 255);
  doc.roundedRect(12, y - 5, 273, 8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(14, 49, 90);
  doc.text(title, 16, y + 0.5);
}

export function createReportPdf(report) {
  const data = prepare(report);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const cards = [
    ['REGISTRATIONS', data.registrations],
    ['CONSULTATIONS', data.consultations],
    ['LAB REQUESTS', data.labs],
    ['RADIOLOGY', data.radiology]
  ];
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(13, 44, 83);
  doc.setFontSize(13);
  doc.text(data.period, 12, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(data.filters, 12, 45);
  cards.forEach(([label, value], index) => {
    const x = 12 + index * 70;
    doc.setFillColor(239, 246, 255);
    doc.roundedRect(x, 51, 65, 22, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(81, 99, 122);
    doc.text(label, x + 4, 58);
    doc.setFontSize(17);
    doc.setTextColor(10, 51, 99);
    doc.text(String(value), x + 4, 68);
  });
  section(doc, 'SERVICE BILLING', 83);
  const tableStyle = {
    theme: 'striped',
    margin: { left: 12, right: 12, top: 37, bottom: 18 },
    styles: { fontSize: 8, textColor: [17, 45, 82], cellPadding: 2, minCellHeight: 6 },
    headStyles: { fillColor: [11, 45, 83], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 249, 254] }
  };
  autoTable(doc, {
    ...tableStyle,
    startY: 89,
    head: [['Service', 'Department', 'Count', 'Gross billed (PKR)']],
    body: data.rows.map((r) => [String(r.service || ''), String(r.department || ''), String(n(r.count)), money(r.gross_billed)]),
    foot: [['TOTAL', '', String(data.items), money(data.gross)]],
    footStyles: { fillColor: [225, 237, 252], textColor: [10, 48, 91], fontStyle: 'bold' }
  });
  let y = (doc.lastAutoTable?.finalY || 120) + 10;
  if (y > 181) {
    doc.addPage();
    y = 42;
  }
  section(doc, 'PAYMENT COLLECTIONS', y);
  autoTable(doc, {
    ...tableStyle,
    startY: y + 6,
    head: [['Payment method', 'Transactions', 'Recorded amount (PKR)', 'Included']],
   
    
body: data.payments
  .filter((p) => n(p.transaction_count) > 0 || n(p.recorded_amount) > 0)
  .map((p) => [methods[p.method] || String(p.method), String(n(p.transaction_count)), money(p.recorded_amount), p.included_in_collections ? 'Yes' : 'No']),

    foot: [['COLLECTIONS', '', money(data.collected), '']],
    footStyles: { fillColor: [226, 247, 236], textColor: [10, 79, 55], fontStyle: 'bold' }
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFillColor(10, 43, 82);
    doc.rect(0, 0, 297, 27, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(255, 255, 255);
    doc.text('HI TECH DIAGNOSTIC CENTRE', 12, 14);
    doc.setFontSize(9);
    doc.setTextColor(210, 230, 255);
    doc.text('OPERATIONAL & FINANCIAL REPORT', 12, 21);
    doc.text(`Generated: ${data.generated} ${report.daily.timezone || 'UTC'}`, 285, 18, { align: 'right' });
    doc.setDrawColor(218, 230, 245);
    doc.line(12, 197, 285, 197);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 111, 132);
    doc.text('Gross invoice-item billing and recorded payment collections are different financial measures.', 12, 201);
    doc.text(`Page ${page} of ${pages}`, 285, 201, { align: 'right' });
  }
  return doc.output('blob');
}

export function downloadReportPdf(report) {
  const blob = createReportPdf(report);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename(report, 'pdf');
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

const brand = (value) => ({ value: String(value), backgroundColor: '#0B2D54', textColor: '#FFFFFF', fontWeight: 'bold', fontSize: 12 });
const header = (value) => ({ value: String(value), backgroundColor: '#176DE2', textColor: '#FFFFFF', fontWeight: 'bold' });
const rowText = (value, i) => ({ value: String(value ?? ''), backgroundColor: i % 2 ? '#F0F6FF' : '#FFFFFF' });
const rowNumber = (value, i, fmt = '#,##0') => ({ value: n(value), format: fmt, backgroundColor: i % 2 ? '#F0F6FF' : '#FFFFFF' });
const totalText = (value) => ({ value: String(value), backgroundColor: '#DFEFFF', fontWeight: 'bold' });
const totalNumber = (value, fmt = '#,##0.00') => ({ value: n(value), backgroundColor: '#DFEFFF', fontWeight: 'bold', format: fmt });
const cols = (...widths) => widths.map((width) => ({ width }));

export async function createReportXlsx(report) {
  const data = prepare(report);
  const meta = [
    [brand('HI TECH DIAGNOSTIC CENTRE'), brand('OPERATIONAL & FINANCIAL REPORT'), brand(''), brand('')],
    ['Report period', data.period, 'Generated', data.generated],
    ['Filters', data.filters, '', ''],
    ['', '', '', '']
  ];
  const overview = [
    ...meta,
    [header('PATIENT REGISTRATIONS'), header('CONSULTATIONS'), header('LAB REQUESTS'), header('RADIOLOGY')],
    [data.registrations, data.consultations, data.labs, data.radiology],
    [header('GROSS BILLING (PKR)'), header('COLLECTIONS (PKR)'), header('BILLED ITEMS'), header('APPOINTMENTS')],
    [data.gross, data.collected, data.items, data.appointments],
    ['', '', '', ''],
    [header('OPERATIONAL METRIC'), header('VALUE'), header(''), header('')],
    ...data.metrics.map(([label, value], i) => [rowText(label, i), rowNumber(value, i, label.includes('(PKR)') ? '#,##0.00' : '#,##0'), '', '']),
    ['', '', '', ''],
    ['Accounting note', 'Gross billing is not collected cash. Refunds and waivers are excluded from collections.', '', '']
  ];
  const services = [
    ...meta,
    [header('SERVICE'), header('DEPARTMENT'), header('ITEMS'), header('GROSS (PKR)')],
    ...data.rows.map((r, i) => [rowText(r.service, i), rowText(r.department, i), rowNumber(r.count, i), rowNumber(r.gross_billed, i, '#,##0.00')]),
    [totalText('TOTAL'), totalText(''), totalNumber(data.items, '#,##0'), totalNumber(data.gross)]
  ];
  const payments = [
    ...meta,
    [header('PAYMENT METHOD'), header('TRANSACTIONS'), header('RECORDED (PKR)'), header('IN COLLECTIONS')],
    ...data.payments.map((r, i) => [rowText(methods[r.method] || r.method, i), rowNumber(r.transaction_count, i), rowNumber(r.recorded_amount, i, '#,##0.00'), rowText(r.included_in_collections ? 'Yes' : 'No', i)]),
    [totalText('COLLECTIONS'), totalText(''), totalNumber(data.collected), totalText('')]
  ];
  return writeExcelFile([
    { sheet: 'Overview', data: overview, columns: cols(44, 62, 26, 28), stickyRowsCount: 4, showGridLines: false },
    { sheet: 'Services', data: services, columns: cols(30, 29, 18, 27), stickyRowsCount: 5, showGridLines: false },
    { sheet: 'Payments', data: payments, columns: cols(29, 20, 27, 23), stickyRowsCount: 5, showGridLines: false }
  ], { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
}

export async function downloadReportExcel(report) {
  const blob = await createReportXlsx(report);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename(report, 'xlsx');
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
