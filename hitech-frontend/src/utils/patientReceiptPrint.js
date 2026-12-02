// HITECH STEP46: Print a saved consultation invoice, or explicitly create one
// using the existing authorized Invoices API. No automatic payment or duplicate
// invoice creation on opening the Print Receipt menu.
import { getInvoice, getInvoices, createInvoice } from '../api/invoices.js';
import axiosClient from '../api/axiosClient.js';

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const money = (value) => new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Math.max(0, Number(value) || 0));
const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

// STEP 51: Browser-local draft fee preference, separately keyed by patient ID.
// This never changes an invoice or marks a payment as received.
const feeStorageKey = (patientId) => `hitech:patient-receipt-fee:v1:${String(patientId)}`;
function readSavedPatientFee(patientId) {
  try {
    const raw = window.localStorage.getItem(feeStorageKey(patientId));
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (record?.v !== 1 || typeof record.isFree !== 'boolean') return null;
    const amount = round(record.amount);
    if (!record.isFree && (!Number.isFinite(amount) || amount <= 0 || amount > 99999999)) return null;
    return { amount: record.isFree ? 0 : amount, isFree: record.isFree };
  } catch (_) {
    return null;
  }
}
function persistPatientFee(patientId, amount, isFree) {
  if (patientId == null) throw Error('Patient record is missing.');
  try {
    window.localStorage.setItem(feeStorageKey(patientId), JSON.stringify({
      v: 1,
      amount: isFree ? 0 : amount,
      isFree: Boolean(isFree),
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {
    throw Error('Unable to save the fee in this browser. Check browser storage settings.');
  }
}

// A stable key per patient and fee ensures a retry never records a second payment.
// It must be stored BEFORE the first network request so lost responses are safe.
function getCashReceiptKey(patientId, amount) {
  const key = `hitech:cash-consultation-receipt:v1:${String(patientId)}:${amount.toFixed(2)}`;
  let saved;
  try { saved = window.localStorage.getItem(key); } catch (_) {
    throw Error('Browser storage is unavailable. Cash confirmation cannot be submitted safely.');
  }
  if (saved && /^[a-f0-9-]{36}$/i.test(saved)) return saved;
  if (!window.crypto?.randomUUID) throw Error('A secure receipt reference could not be generated.');
  const value = window.crypto.randomUUID();
  try { window.localStorage.setItem(key, value); } catch (_) {
    throw Error('Unable to save retry protection. Please enable browser storage.');
  }
  return value;
}

const backNavigation = "<nav class=\"receipt-nav noprint\" aria-label=\"Receipt navigation\"> <button type=\"button\" id=\"receipt-back-to-patients\" aria-label=\"Back to Patients\"> <span aria-hidden=\"true\">&#8592;</span> Back to Patients</button></nav>";

function shell(title, content, paper = false, sheetHeightMm = 110) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(title)}</title>
  <style>
  @page{size:${paper ? `80mm ${Math.max(70, Math.min(240, Number(sheetHeightMm) || 110))}mm` : 'auto'};margin:0}*{box-sizing:border-box}
  body{margin:0;background:#e9f0f9;font-family:Arial,Helvetica,sans-serif;color:#152d4d}
  .paper{background:white;width:${paper?'80mm':'auto'};max-width:${paper?'80mm':'440px'};min-height:0;margin:16px auto;
  padding:${paper?'4mm 4mm':'25px'};box-shadow:0 8px 32px #152d4d22;border-radius:${paper?'0':'15px'}}
  h1{font-size:${paper?'15px':'20px'};margin:0;color:#113a6b}.sub{font-size:10px;letter-spacing:.1em;font-weight:700;color:#43709f}
  h2{font-size:16px;margin:9px 0}.muted{color:#64748b;font-size:12px;line-height:1.5}
  .center{text-align:center}.rule{border:0;border-top:1px dashed #9caac0;margin:11px 0}
  .line{display:flex;justify-content:space-between;gap:14px;font-size:11px;margin:8px 0}
  .line strong{text-align:right;overflow-wrap:anywhere}.total{font-size:14px;font-weight:800}
  .items{width:100%;border-collapse:collapse;font-size:11px;margin:8px 0}.items td{padding:6px 1px;border-bottom:1px dashed #d4dce8}
  .items td:last-child{text-align:right;white-space:nowrap}.stamp{font-size:11px;text-align:center;font-weight:800;
  padding:9px;border:1px solid #afc3de;border-radius:4px;margin:12px 0}
  .stamp.unpaid{color:#9b3a0e;border-color:#e1a36d}.stamp.paid{color:#066340;border-color:#80c3a4}
  .tools{display:flex;justify-content:center;gap:10px;padding:12px;flex-wrap:wrap}
  button{cursor:pointer;border:0;background:#1269d5;color:white;font-size:13px;font-weight:700;border-radius:9px;padding:11px 14px}
  button.ghost{background:#e7eef8;color:#163c72}button:disabled{opacity:.55;cursor:wait}
  .receipt-nav{position:sticky;top:0;z-index:50;display:flex;justify-content:flex-start;align-items:center;
  padding:11px 16px;background:rgba(233,240,249,.96);border-bottom:1px solid #ceddf0;
  backdrop-filter:blur(10px)}
  .receipt-nav button{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#153b6c;
  border:1px solid #bcd0e8;box-shadow:0 3px 12px #1c42651b;font-size:14px;padding:10px 15px}
  .receipt-nav button:hover{background:#eaf2fc}
  .receipt-nav button:focus-visible{outline:3px solid #5596ee;outline-offset:2px}
  .paper > .receipt-nav{position:static;z-index:auto;display:flex;justify-content:flex-start;background:transparent;border:0;box-shadow:none;backdrop-filter:none;padding:0 0 12px;margin:0 0 9px}
  .paper > .receipt-nav button{font-size:12px;padding:8px 12px;box-shadow:none}
  .field{display:block;font-size:12px;font-weight:700;margin:15px 0 7px}
  input[type=number]{width:100%;height:42px;border:1px solid #baccdf;border-radius:8px;padding:9px;font-size:15px}
  .check{display:flex;align-items:center;gap:9px;margin:16px 0;font-size:13px}
  .notice{background:#f1f6ff;border:1px solid #d5e5ff;border-radius:9px;padding:11px;font-size:12px;line-height:1.6}
  .warning{background:#fff3e7;border-color:#f0cda9;color:#844a17}.error{color:#b42318;font-size:12px;min-height:17px}
  .ref{font-size:10px;overflow-wrap:anywhere;text-align:center}.foot{font-size:10px;color:#64748b;text-align:center;line-height:1.5}
  .actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}.actions button{flex:1}
  .actions button.cash-paid{background:#0b8156;color:#fff;flex-basis:100%;font-weight:800}
  .cash-confirm{font-size:12px;color:#264a6d;display:flex;align-items:center;gap:8px;margin-top:14px}
  .cash-confirm input{width:16px;height:16px;accent-color:#0b8156;flex-shrink:0}
  .actions button[hidden]{display:none!important}.fee-save-status{color:#167049;font-size:11px;min-height:15px;margin:6px 0 0}
  @media print{html,body{width:${paper?'80mm':'auto'};margin:0!important;padding:0!important;background:white}.tools,.noprint{display:none!important}.paper{box-shadow:none;border:0;margin:0!important;padding:${paper?'3mm 3mm':'0'}!important;border-radius:0;max-width:${paper?'80mm':'none'};width:${paper?'80mm':'auto'};min-height:0!important;break-inside:avoid;page-break-inside:avoid}}
  </style></head><body>${paper ? backNavigation : ''}${content}</body></html>`;
}

function write(preview, html) {
  if (preview.closed) return false;
  preview.document.open();
  preview.document.write(html);
  preview.document.close();
  // This receipt is opened in a new about:blank tab; the browser Back arrow
  // therefore has no /patients entry. Provide an explicit in-app return.
  const backBtn = preview.document.getElementById('receipt-back-to-patients');
  if (backBtn) backBtn.addEventListener('click', () => {
    if (preview.closed) return;
    try {
      if (preview.opener && !preview.opener.closed) {
        if (preview.opener.location.pathname !== '/patients') {
          preview.opener.location.assign('/patients');
        }
        preview.opener.focus();
        preview.close();
        if (preview.closed) return;
      }
    } catch (_) { /* Browser may restrict opener access. */ }
    // If this tab cannot close (e.g. browser restrictions), navigate it back.
    try { preview.location.assign(window.location.origin + '/patients'); } catch (_) {}
  });
  return true;
}

function toolbar(preview) {
  const printBtn = preview.document.getElementById('receipt-print');
  const closeBtn = preview.document.getElementById('receipt-close');
  if (printBtn) printBtn.addEventListener('click', () => { if (!preview.closed) preview.print(); });
  if (closeBtn) closeBtn.addEventListener('click', () => { if (!preview.closed) preview.close(); });
}
const bar = `<div class="tools"><button type="button" id="receipt-print">Print</button>
<button id="hitech-receipt-back-btn" type="button" class="ghost" onclick="try{if(window.opener&&!window.opener.closed){window.opener.focus();}}catch(e){}window.close();">Back</button>
<script id="hitech-step52c-move-back-above-receipt">
(function () {
  function alignReceiptBackButton() {
    var controls = Array.prototype.slice.call(document.querySelectorAll('button, a, [role="button"]'));
    var label = function (el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); };
    var printButtons = controls.filter(function (el) { return label(el) === 'Print'; });
    var closeButtons = controls.filter(function (el) { return label(el) === 'Close'; });
    if (printButtons.length !== 1 || closeButtons.length !== 1) { return; }
    var printButton = printButtons[0];
    var closeButton = closeButtons[0];
    var back = controls.filter(function (el) { return /Back to Patients/i.test(label(el)); })[0] ||
      document.getElementById('hitech-receipt-back-btn');
    if (!back || back === printButton || back === closeButton) { return; }

    var toolbar = printButton.parentElement;
    if (!toolbar || !toolbar.contains(closeButton)) {
      toolbar = printButton.parentElement;
      while (toolbar && !toolbar.contains(closeButton)) { toolbar = toolbar.parentElement; }
    }
    if (!toolbar || toolbar === document.body) { return; }

    var redundant = document.getElementById('hitech-receipt-back-btn');
    if (redundant && redundant !== back) { redundant.remove(); }
    toolbar.insertBefore(back, printButton);
    // An existing header/back class may pin the button to the left of the page.
    // Clear only positioning on this one control; do not restyle the receipt.
    var clearPosition = { position: 'static', top: 'auto', right: 'auto', bottom: 'auto',
      left: 'auto', inset: 'auto', transform: 'none', float: 'none', margin: '0' };
    Object.keys(clearPosition).forEach(function (name) {
      back.style.setProperty(name, clearPosition[name], 'important');
    });
    back.style.setProperty('display', 'inline-flex', 'important');
    back.style.setProperty('align-items', 'center', 'important');
    back.style.setProperty('white-space', 'nowrap', 'important');
    back.style.setProperty('order', '-1', 'important');
    toolbar.style.setProperty('display', 'flex');
    toolbar.style.setProperty('align-items', 'center');
    toolbar.style.setProperty('justify-content', 'center');
    toolbar.style.setProperty('gap', '8px');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', alignReceiptBackButton, { once: true });
  } else {
    alignReceiptBackButton();
  }
})();
</script>
          <button type="button" id="receipt-close" class="ghost">Close</button></div>`;

// hitech-step52d-return-to-fee-form: receipt-only navigation; no financial writes.
function enableReceiptReturnToFee(preview, patient) {
  if (preview.closed || !patient?.id) return;
  const doc = preview.document;
  const printButton = doc.getElementById('receipt-print');
  const controls = printButton?.closest('.tools');
  if (!controls) return;

  // STEP52B and STEP52C may have moved the older Back button. Remove those
  // receipt-only controls while leaving the fee form's Back to Patients intact.
  ['receipt-back-to-patients', 'hitech-receipt-back-btn'].forEach((id) => {
    const old = doc.getElementById(id);
    if (old) old.remove();
  });
  const oldNav = doc.querySelector('nav.receipt-nav');
  if (oldNav) oldNav.remove();

  const back = doc.createElement('button');
  back.type = 'button';
  back.id = 'hitech-step52d-fee-back';
  back.className = 'ghost';
  back.textContent = '\u2190 Back to Fee';
  controls.insertBefore(back, printButton);

  let returning = false;
  back.addEventListener('click', async () => {
    if (returning || preview.closed) return;
    returning = true;
    back.disabled = true;
    try {
      // Refresh the existing consultation invoice before displaying the form.
      // A confirmed PAID invoice remains recorded; nothing is reversed/created.
      const current = await findExistingConsultation(patient.id);
      if (preview.closed) return;
      if (current.incomplete) {
        renderFeeSelector(preview, patient, null, true);
      } else {
        renderFeeSelector(preview, patient, current.invoice);
      }
    } catch (_) {
      if (!preview.closed) renderFeeSelector(preview, patient, null, true);
    }
  });
}
function renderOfficial(preview, invoice, patient) {
  const total = round(invoice.total_amount);
  const discount = round(invoice.discount_amount);
  const final = Math.max(0, round(total - discount));
  const paid = round(invoice.paid_amount);
  const balance = Math.max(0, round(final - paid));
  const isFree = invoice.status === 'free' || final === 0;
  const settled = isFree || balance === 0;
  const status = isFree ? 'FREE / SETTLED' : balance > 0 ? (paid > 0 ? 'PARTIALLY PAID' : 'UNPAID') : 'PAID';
  const invoiceNo = invoice.invoice_number || `INV-${String(invoice.id).padStart(6, '0')}`;
  const name = invoice.patient?.full_name || patient.full_name || 'Patient';
  const hospitalId = invoice.patient?.patient_id || patient.patient_id || '—';
  const date = invoice.created_at ? new Date(invoice.created_at).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const rows = items.map(item => `<tr><td>${esc(item.description || item.item_type || 'Consultation')}</td><td>PKR ${money(item.amount)}</td></tr>`).join('');
  const content = `${bar}<main class="paper">
  <div class="center"><h1>HI TECH DIAGNOSTIC CENTRE</h1>
  <div class="sub">CONSULTATION INVOICE / PAYMENT SLIP</div></div><hr class="rule"/>
  <div class="line"><span>Date</span><strong>${esc(date)}</strong></div>
  <div class="line"><span>Patient</span><strong>${esc(name)}</strong></div>
  <div class="line"><span>Patient ID</span><strong>${esc(hospitalId)}</strong></div>
  <div class="line"><span>Invoice reference</span><strong>${esc(invoiceNo)}</strong></div>
  <hr class="rule"/><table class="items"><tbody>${rows}</tbody></table>
  <div class="line"><span>Subtotal</span><strong>PKR ${money(total)}</strong></div>
  <div class="line"><span>Discount</span><strong>PKR ${money(discount)}</strong></div>
  <hr class="rule"/><div class="line total"><span>Final Amount</span><strong>PKR ${money(final)}</strong></div>
  <div class="line"><span>Amount Received</span><strong>PKR ${money(paid)}</strong></div>
  <div class="line"><span>Balance Due</span><strong>PKR ${money(balance)}</strong></div>
  <div class="stamp ${settled?'paid':'unpaid'}">${status}</div>
  <p class="foot">${isFree ? 'Free consultation; no cash collection recorded.' : settled ? 'Reflects recorded invoice payments.' : 'Outstanding balance remains; not a fully paid receipt.'}</p>
  <hr class="rule"/><p class="ref">Original accounting invoice: ${esc(invoiceNo)}</p>
  <p class="foot">Thank you for visiting Hi Tech Diagnostic Centre.</p>
  </main>`;
  if (write(preview, shell(`Consultation invoice - ${hospitalId}`, content, true, Math.max(132, 122 + items.length * 10)))) {
    toolbar(preview);
    enableReceiptReturnToFee(preview, patient);
  }
}

function renderDraft(preview, patient, fee, isFree) {
  const amount = isFree ? 0 : fee;
  const name = patient.full_name || 'Patient';
  const id = patient.patient_id || '—';
  const date = new Date().toLocaleDateString('en-GB');
  const content = `${bar}<main class="paper"><div class="center"><h1>HI TECH DIAGNOSTIC CENTRE</h1>
  <div class="sub">PROVISIONAL FEE CHALLAN</div></div><hr class="rule"/>
  <div class="line"><span>Date</span><strong>${esc(date)}</strong></div>
  <div class="line"><span>Patient</span><strong>${esc(name)}</strong></div>
  <div class="line"><span>Patient ID</span><strong>${esc(id)}</strong></div>
  <div class="line"><span>Consultation fee</span><strong>PKR ${money(amount)}</strong></div>
  <hr class="rule"/><div class="line total"><span>Total</span><strong>PKR ${money(amount)}</strong></div>
  <div class="line"><span>Payment recorded</span><strong>PKR 0.00</strong></div>
  <div class="stamp unpaid">${isFree ? 'FREE / PROVISIONAL' : 'PAYMENT DUE / NOT PAID'}</div>
  <p class="foot">Provisional challan only. No payment has been recorded. To print an official PAID receipt, record the actual payment against a saved invoice first.</p>
  </main>`;
  if (write(preview, shell('Provisional Fee Challan', content, true, 85))) {
    toolbar(preview);
    enableReceiptReturnToFee(preview, patient);
  }
}

async function findExistingConsultation(patientId) {
  // Confirm that we exhausted the matching invoices before offering a new charge.
  for (let page = 1; page <= 5; page += 1) {
    const result = await getInvoices({ page, patient_id: patientId });
    const envelope = result?.data;
    const records = Array.isArray(envelope?.data) ? envelope.data : [];
    for (const candidate of records) {
      if (!candidate?.id || String(candidate.patient_id) !== String(patientId)) continue;
      const response = await getInvoice(candidate.id);
      const invoice = response?.data?.invoice ?? response?.data?.data?.invoice;
      if (invoice && String(invoice.patient_id) === String(patientId) &&
          Array.isArray(invoice.items) && invoice.items.some(item => item.item_type === 'consultation')) {
        return {invoice};
      }
    }
    const lastPage = Number(envelope?.last_page || envelope?.meta?.last_page || 1);
    if (!records.length || page >= lastPage) return {invoice: null};
  }
  return {invoice: null, incomplete: true};
}

// hitech-step52e-remove-fee-form-cash-controls | UI-only; no finance/database changes.
function renderFeeSelector(preview, patient, existingInvoice = null, lookupFailed = false) {
  // Every Print Receipt click opens this fee form FIRST, even if an invoice exists.
  const name = patient.full_name || 'Patient';
  const hospitalId = patient.patient_id || '—';
  const existingTotal = existingInvoice
    ? Math.max(0, round(round(existingInvoice.total_amount) - round(existingInvoice.discount_amount)))
    : null;
  const existingFree = !!existingInvoice && (existingInvoice.status === 'free' || existingTotal === 0);
  const previouslySaved = readSavedPatientFee(patient.id);
  const defaultAmount = previouslySaved ? previouslySaved.amount : existingInvoice ? existingTotal : 1500;
  const defaultFree = previouslySaved ? previouslySaved.isFree : existingFree;
  const content = `<main class="paper">${backNavigation}<div class="sub">HI TECH DIAGNOSTIC CENTRE</div>
    <h2>Choose consultation fee</h2><p class="muted">${esc(name)} · ${esc(hospitalId)}</p>
    ${lookupFailed ? '<p class="notice warning" role="alert">Invoice lookup unavailable; official billing disabled.</p>' : ''}
    <label class="field" for="patient-receipt-fee">Consultation fee (PKR)</label>
    <input id="patient-receipt-fee" type="number" min="0" max="99999999" step="0.01" value="${defaultAmount.toFixed(2)}" ${(defaultFree || previouslySaved) ? 'disabled' : ''}/>
    <label class="check"><input type="checkbox" id="patient-receipt-free" ${defaultFree ? 'checked' : ''} ${previouslySaved ? 'disabled' : ''}/> Free consultation (PKR 0)</label>
    <div class="actions fee-save-actions">
      <button type="button" id="patient-receipt-save-fee" ${previouslySaved ? 'hidden' : ''}>Save Fee</button>
      <button type="button" id="patient-receipt-edit-fee" class="ghost" ${previouslySaved ? '' : 'hidden'}>Edit Fee</button>
      <button type="button" id="patient-receipt-cancel-edit" class="ghost" hidden>Cancel Edit</button>
    </div>
    <p class="fee-save-status" id="patient-receipt-fee-status" role="status">${previouslySaved ? 'Saved fee' : ''}</p>
    <div class="actions">
      <button type="button" id="patient-receipt-print-selected" ${previouslySaved ? '' : 'disabled'}>Print Selected Fee</button>
      ${existingInvoice ? '<button type="button" id="patient-receipt-print-saved" class="ghost">Print Saved Invoice</button>' : ''}
      ${!existingInvoice && !lookupFailed ? `<button type="button" id="patient-receipt-create" class="ghost" ${previouslySaved ? '' : 'disabled'}>Create Invoice & Print</button>` : ''}
    </div>
    <p class="error" id="patient-receipt-error" role="alert"></p>
  </main>`;
  if (!write(preview, shell(`Consultation fee - ${hospitalId}`, content))) return;
  const field = preview.document.getElementById('patient-receipt-fee');
  const free = preview.document.getElementById('patient-receipt-free');
  const selected = preview.document.getElementById('patient-receipt-print-selected');
  const saved = preview.document.getElementById('patient-receipt-print-saved');
  const create = preview.document.getElementById('patient-receipt-create');
  const error = preview.document.getElementById('patient-receipt-error');
  const saveBtn = preview.document.getElementById('patient-receipt-save-fee');
  const editBtn = preview.document.getElementById('patient-receipt-edit-fee');
  const cancelBtn = preview.document.getElementById('patient-receipt-cancel-edit');
  const savedStatus = preview.document.getElementById('patient-receipt-fee-status');
  let savedChoice = previouslySaved;
  let editing = !savedChoice;
  const syncEditor = () => {
    field.disabled = !editing || free.checked;
    free.disabled = !editing;
    saveBtn.hidden = !editing;
    editBtn.hidden = editing;
    cancelBtn.hidden = !editing || !savedChoice;
    selected.disabled = editing;
    if (create) create.disabled = editing;
    savedStatus.textContent = editing ? '' : 'Saved fee';
  };
  free.addEventListener('change', () => { field.disabled = !editing || free.checked; syncEditor(); });
  const amountValue = () => {
    const fee = free.checked ? 0 : Number(field.value);
    if (!free.checked && (field.value.trim() === '' || !Number.isFinite(fee) || fee <= 0 || fee > 99999999)) {
      throw Error('Enter a positive consultation fee, or choose Free.');
    }
    return round(fee);
  };
  saveBtn.addEventListener('click', () => {
    try {
      error.textContent = '';
      const amount = amountValue();
      persistPatientFee(patient.id, amount, free.checked);
      savedChoice = { amount, isFree: free.checked };
      editing = false;
      syncEditor();
    } catch (e) {
      error.textContent = e?.message || 'Unable to save consultation fee.';
    }
  });
  editBtn.addEventListener('click', () => {
    error.textContent = '';
    editing = true;
    syncEditor();
    if (!free.checked) { field.focus(); field.select(); }
  });
  cancelBtn.addEventListener('click', () => {
    if (!savedChoice) return;
    free.checked = savedChoice.isFree;
    field.value = savedChoice.amount.toFixed(2);
    error.textContent = '';
    editing = false;
    syncEditor();
  });
  syncEditor();
  const openPrinter = () => {
    if (!preview.closed) { preview.focus(); preview.print(); }
  };
  selected.addEventListener('click', () => {
    try {
      error.textContent = '';
      const chosen = amountValue();
      const matchesSaved = existingInvoice && chosen === existingTotal && (free.checked === existingFree);
      if (matchesSaved) renderOfficial(preview, existingInvoice, patient);
      else renderDraft(preview, patient, chosen, free.checked);
      openPrinter();
    } catch (e) { error.textContent = e?.message || 'Could not print selected fee.'; }
  });
  if (saved) saved.addEventListener('click', () => {
    renderOfficial(preview, existingInvoice, patient);
    openPrinter();
  });
  if (create) create.addEventListener('click', async () => {
    let fee;
    try { fee = amountValue(); } catch (e) { error.textContent = e.message; return; }
    create.disabled = true;
    selected.disabled = true;
    error.textContent = 'Checking for an existing consultation invoice...';
    try {
      const recheck = await findExistingConsultation(patient.id);
      if (recheck.incomplete) throw Error('Could not verify all earlier invoices. Open Invoices to avoid a duplicate charge.');
      if (recheck.invoice) {
        const currentTotal = Math.max(0, round(round(recheck.invoice.total_amount) - round(recheck.invoice.discount_amount)));
        if (currentTotal !== fee) throw Error('An invoice now exists with a different fee. Reopen Print Receipt to view it; no new invoice was created.');
        renderOfficial(preview, recheck.invoice, patient);
        openPrinter();
        return;
      }
      // Explicit click only. The print button above does NOT create invoices.
      const response = await createInvoice({
        patient_id: patient.id,
        discount_amount: 0,
        notes: 'Patient consultation fee from Print Receipt',
        items: [{ item_type: 'consultation', description: free.checked ? 'Free Consultation' : 'Consultation Fee', amount: fee }],
      });
      const committed = response?.data?.invoice;
      if (!committed?.id) throw Error('Invoice response not confirmed. Check Invoices before trying again.');
      let invoice = committed;
      try {
        const detail = await getInvoice(committed.id);
        invoice = detail?.data?.invoice ?? detail?.data?.data?.invoice ?? committed;
      } catch (_) { /* Payment data in response remains the authoritative fallback. */ }
      renderOfficial(preview, invoice, patient);
      openPrinter();
    } catch (e) {
      error.textContent = e?.response?.data?.message || e?.message || 'Unable to create invoice. Check Invoices before retrying.';
      create.disabled = false;
      selected.disabled = false;
    }
  });
}

export async function printPatientReceipt(patient) {
  const preview = window.open('', '_blank');
  if (!preview) throw Error('Please allow pop-ups to print receipts.');
  write(preview, shell('Preparing patient receipt', '<main class="paper"><h2>Checking saved consultation invoices...</h2><p class="muted">Please do not close this window.</p></main>'));
  try {
    if (!patient?.id) throw Error('Patient record is missing.');
    const existing = await findExistingConsultation(patient.id);
    if (preview.closed) return;
    if (existing.incomplete) throw Error('Too many invoices to verify safely. Open Invoices to find the existing consultation invoice.');
    renderFeeSelector(preview, patient, existing.invoice);
    preview.focus();
  } catch (e) {
    // A failed read must never lead to an unverified official charge.
    // Still allow a clearly marked provisional, unpaid challan to be printed.
    if (!preview.closed && patient?.id) {
      renderFeeSelector(preview, patient, null, true);
      preview.focus();
      return;
    }
    throw e;
  }
}
