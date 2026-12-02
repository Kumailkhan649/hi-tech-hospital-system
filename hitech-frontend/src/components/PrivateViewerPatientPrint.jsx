// HITECH_VIEWER_ROLE_LETTERHEAD_PRINT - patient/linked-invoice print, selected visit only.
// Uses the SAME header and footer image modules as main hospital patient print.
import React from 'react'
import printHeader from '../assets/patient-c4/patientPrintC4Header.png'
import printFooter from '../assets/patient-c4/patientPrintC4Footer.png'

function readable(value) {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}
function dateOnly(value) {
  if (!value) return '—'
  const text = String(value)
  const part = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!part) return text
  return `${part[3]}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(part[2]) - 1]}-${part[1]}`
}
function displayName(patient) {
  return patient?.name || patient?.full_name || [patient?.first_name, patient?.last_name].filter(Boolean).join(' ') || '—'
}
function amount(value) {
  const num = Number(value)
  return Number.isFinite(num) ? num.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : readable(value)
}
function ageOf(patient) {
  if (patient?.age !== null && patient?.age !== undefined && patient?.age !== '') return patient.age
  const dob = patient?.date_of_birth || patient?.dob
  if (!dob) return '—'
  const birth = new Date(dob)
  if (Number.isNaN(birth.getTime())) return '—'
  const current = new Date()
  let years = current.getFullYear() - birth.getFullYear()
  if (current.getMonth() < birth.getMonth() || (current.getMonth() === birth.getMonth() && current.getDate() < birth.getDate())) years--
  return years >= 0 && years <= 130 ? years : '—'
}
function Info({ label, children }) {
  return <div className="ppv-print-info"><dt>{label}</dt><dd>{readable(children)}</dd></div>
}
function InvoiceBody({ visit, invoice }) {
  const all = Array.isArray(visit.invoice_items) ? visit.invoice_items : []
  const items = all.filter(item => String(item.invoice_id) === String(invoice.id))
  // When only one invoice exists and items are present without IDs, accept already-scoped items.
  const rows = items.length ? items : (visit.invoices.length === 1 ? all.filter(item => !item.invoice_id) : [])
  const payable = invoice.grand_total ?? invoice.total_amount ?? invoice.net_total ?? invoice.total ?? invoice.amount
  const paid = invoice.paid_amount ?? invoice.amount_paid
  const due = invoice.balance_due ?? invoice.due_amount ?? invoice.remaining_amount
  return <section className="ppv-print-invoice">
    <h2>Invoice Details</h2>
    <div className="ppv-print-invoice-meta"><span><b>Invoice No.</b> {readable(invoice.invoice_number || invoice.invoice_no || invoice.id)}</span>
      <span><b>Invoice date</b> {dateOnly(invoice.invoice_date || invoice.created_at)}</span>
      <span><b>Status</b> {readable(invoice.status)}</span></div>
    {rows.length > 0 && <table><thead><tr><th>Services / Description</th><th>Qty</th><th>Rate (PKR)</th><th>Amount (PKR)</th></tr></thead>
      <tbody>{rows.map((item, index) => <tr key={item.id || index}>
        <td>{readable(item.description || item.item_name || item.service_name || item.name || item.test_name)}</td>
        <td>{readable(item.quantity ?? item.qty ?? 1)}</td>
        <td>{amount(item.unit_price ?? item.price ?? item.rate)}</td>
        <td>{amount(item.total_amount ?? item.total ?? item.amount)}</td>
      </tr>)}</tbody></table>}
    <div className="ppv-print-financials">
      {payable !== undefined && payable !== null && <div><span>Total (PKR)</span><b>{amount(payable)}</b></div>}
      {paid !== undefined && paid !== null && <div><span>Paid (PKR)</span><b>{amount(paid)}</b></div>}
      {due !== undefined && due !== null && <div><span>Balance (PKR)</span><b>{amount(due)}</b></div>}
    </div>
  </section>
}
export default function PrivateViewerPatientPrint({ job }) {
  if (!job?.visit) return null
  const visit = job.visit
  const patient = visit.patient || {}
  const invoices = job.mode === 'invoice' && Array.isArray(visit.invoices) ? visit.invoices : []
  const patientNo = patient.patient_code || patient.patient_id || patient.id || visit.patient_id
  const registered = patient.registered_at || patient.registration_date || patient.created_at
  const appointment = visit.appointment || {}
  return <div className="ppv-print-stage" aria-label="Hospital patient print document">
    {(invoices.length ? invoices : [null]).map((invoice, index) => <article className="ppv-print-paper" key={invoice?.id || index}>
      <img className="ppv-print-letterhead" src={printHeader} alt="Hi Tech Diagnostic Centre letterhead" />
      <div className="ppv-print-body">
        <h1>Patient Information</h1>
        <dl className="ppv-print-patient-grid">
          <Info label="PATIENT ID">{patientNo}</Info>
          <Info label="FULL NAME">{displayName(patient)}</Info>
          <Info label="PHONE">{patient.phone || patient.mobile || patient.contact_number}</Info>
          <Info label="DATE OF BIRTH">{dateOnly(patient.date_of_birth || patient.dob)}</Info>
          <Info label="AGE">{ageOf(patient)}</Info>
          <Info label="REGISTERED ON">{dateOnly(registered)}</Info>
        </dl>
        {invoice && <InvoiceBody visit={visit} invoice={invoice} />}
        {invoice && <div className="ppv-print-visit-meta">Authorized visit #{readable(visit.appointment_id)} · Service date {dateOnly(visit.service_date || appointment.appointment_date)}</div>}
      </div>
      <img className="ppv-print-footer-art" src={printFooter} alt="Hi Tech Diagnostic Centre official Urdu footer" />
    </article>)}
  </div>
}
