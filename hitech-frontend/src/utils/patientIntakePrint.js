// HITECH_C4_DOTTED_BLACK_V2
// APPROVED_ORIGINAL_BLUE_C4_LAYOUT_20261117
// HITECH_C4_FINAL_LETTERHEAD_V1
// Printed artwork is the user-approved clinic letterhead.
// The patient fields below are always loaded from the existing patient API.
import { getPatient } from '../api/patients.js';
import patientC4Header from '../assets/patient-c4/patientPrintC4Header.png';
import patientC4Footer from '../assets/patient-c4/patientPrintC4Footer.png';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function unwrapPatient(response) {
  return response?.data?.data || response?.data?.patient || response?.data || null;
}

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function formatDate(value) {
  if (!hasValue(value)) return '';
  const text = String(value);
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, yyyy, mm, dd] = match;
    const dt = new Date(Number(yyyy), Number(mm) - 1, Number(dd), 12);
    if (!Number.isNaN(dt.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric',
      }).format(dt).replace(/ /g, '-');
    }
  }
  return escapeHtml(text.slice(0, 25));
}

function ageFromDob(value) {
  if (!hasValue(value)) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)) {
    age--;
  }
  return age >= 0 && age <= 120 ? String(age) : '';
}

function field(label, value) {
  if (!hasValue(value)) return '<div class="patient-field"></div>';
  return `<div class="patient-field"><span class="patient-label">${escapeHtml(label)}</span><strong class="patient-value">${escapeHtml(value)}</strong></div>`;
}

function assetUrl(source) {
  return escapeHtml(new URL(source, window.location.href).href);
}

function formHtml(patient) {
  const patientId = patient.patient_id || patient.id;
  const fields = [
    ['Patient ID', patientId],
    ['Full Name', patient.full_name],
    ['Phone', patient.phone],
    ['Date of Birth', formatDate(patient.date_of_birth)],
    ['Age', ageFromDob(patient.date_of_birth)],
    ['Registered On', formatDate(patient.created_at)],
  ];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Patient Letterhead - ${escapeHtml(patientId)}</title>
<style>
  @page { size: 229mm 324mm; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { background: #e6eaf1; color: #071d63; font-family: Arial, Helvetica, sans-serif; }
  .print-tools { display: flex; justify-content: center; gap: 12px; padding: 14px; }
  .print-tools button { border: 0; border-radius: 7px; padding: 11px 18px; background: #1268c8; color: white; font: 600 13px Arial, sans-serif; cursor: pointer; }
  .print-tools button:last-child { background: #526275; }
  .sheet { width: 229mm; height: 324mm; background: #fff; margin: 0 auto 24px; position: relative; overflow: hidden; box-shadow: 0 8px 30px #15243b20; }
  .clinic-art { position: absolute; left: 0; width: 100%; height: auto; display: block; }
  .clinic-header { top: 0; }
  .clinic-footer { bottom: 0; }
  .patient-section { position: absolute; left: 7.6mm; right: 7.6mm; top: 53.4mm; }
  .patient-section h2 { font-size: 18px; font-weight: 750; color: #001464; margin: 0 0 3.1mm; line-height: 1.2; }
  .patient-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 7mm; row-gap: 3.2mm; }
  .patient-field { min-height: 8.3mm; min-width: 0; }
  .patient-label { display: block; font-size: 10.6px; line-height: 1.25; text-transform: uppercase; font-weight: 500; color: #061f69; margin-bottom: 1.1mm; }
  .patient-value { display: block; font-size: 14.6px; line-height: 1.25; overflow-wrap: anywhere; color: #001659; font-weight: 750; }
  .patient-bottom-rule { margin-top: 1.4mm; border-bottom: 2px dotted #000000; width: 100%; }
  @media print {
    html, body { width: 229mm; height: 324mm; background: white; }
    .print-tools { display: none !important; }
    .sheet { margin: 0; width: 229mm; height: 324mm; box-shadow: none; page-break-after: avoid; }
    .clinic-art { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  }
  @media screen and (max-width: 940px) {
    .sheet { transform-origin: top center; }
  }
</style>
<script>
  async function printPatientForm() {
    await Promise.all(Array.from(document.images).map((img) =>
      img.complete ? Promise.resolve() : new Promise((resolve) => {
        img.onload = resolve; img.onerror = resolve;
      })
    ));
    window.print();
  }
</script>
</head>
<body>
<div class="print-tools"><button onclick="printPatientForm()">Print / Save PDF</button><button onclick="window.close()">Close</button></div>
<main class="sheet">
  <img class="clinic-art clinic-header" src="${assetUrl(patientC4Header)}" alt="Doctor and hospital clinic header"/>
  <section class="patient-section" aria-label="Patient information">
    <h2>Patient Information</h2>
    <div class="patient-grid">${fields.map(([label, value]) => field(label, value)).join('')}</div>
    <div class="patient-bottom-rule"></div>
  </section>
  <img class="clinic-art clinic-footer" src="${assetUrl(patientC4Footer)}" alt="Clinic and doctor footer"/>
</main>
</body>
</html>`;
}

// Keep the existing Patients page printer callback and read-only API behaviour.
export async function printPatientIntake(patientId) {
  const preview = window.open('', '_blank');
  if (!preview) throw new Error('Please allow pop-ups for this site to print.');
  preview.document.write('<!doctype html><title>Preparing patient form</title><p style="font-family:Arial;padding:24px">Loading saved patient details...</p>');
  preview.document.close();

  try {
    const response = await getPatient(patientId);
    const patient = unwrapPatient(response);
    if (!patient?.id) throw new Error('Patient record could not be loaded.');
    if (preview.closed) return;
    preview.document.open();
    preview.document.write(formHtml(patient));
    preview.document.close();
    preview.focus();
  } catch (error) {
    if (!preview.closed) {
      preview.document.open();
      preview.document.write('<!doctype html><title>Print unavailable</title><p style="font-family:Arial;padding:24px">Patient form could not be loaded. Please close this tab and try again.</p>');
      preview.document.close();
    }
    throw error;
  }
}
