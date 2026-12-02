import { getLabRequest } from '../api/labRequests.js';
import { getRadiologyRequest } from '../api/radiologyRequests.js';
import { getHospitalSettings } from '../api/hospitalSettings.js';
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const escapeHTML = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

const labelOf = (value) =>
  String(value || '—')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const testOf = (kind, record) => {
  const value = kind === 'lab'
    ? record.test_type
    : record.scan_type;

  const known = {
    xray: 'X-Ray',
    ct_scan: 'CT Scan',
    mri: 'MRI',
    echo: 'Echocardiography (Echo)',
    ultrasound: 'Ultrasound',
  };

  return known[value] || labelOf(value);
};

const displayDate = (value) => {
  if (!value) return '—';

  const d = new Date(value);

  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString('en-PK', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

function detail(label, value) {
  return `<div class="detail">
    <span>${escapeHTML(label)}</span>
    <strong>${escapeHTML(
      value == null || value === '' ? '—' : value
    )}</strong>
  </div>`;
}

function renderSlip(kind, record, hospital) {
  const patient = record.patient || {};
  const doctor = record.doctor || {};

  const number =
    `${kind === 'lab' ? 'LAB' : 'RAD'} Request #${record.id}`;

  const documentTitle = kind === 'lab'
    ? 'Laboratory Investigation Slip'
    : 'Radiology Investigation Slip';

  const doctorName =
    doctor.user?.name || doctor.name || '—';

  const hospitalName =
    hospital?.hospital_name || 'Hi Tech Diagnostic Centre';

  const contact = [
    hospital?.address,
    hospital?.phone,
    hospital?.email,
  ].filter(Boolean).join(' · ');

  const logo = new URL(
    '/logo.png',
    window.location.origin
  ).href;

  const test = testOf(kind, record);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta
  name="viewport"
  content="width=device-width,initial-scale=1"
/>
<title>
  ${escapeHTML(documentTitle)} — ${escapeHTML(number)}
</title>
<style>
  @page {
    size: 80mm 200mm;
    margin: 4mm;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: #eaf2fb;
    font-family: Arial, Helvetica, sans-serif;
    color: #133a65;
    font-size: 11px;
  }

  .toolbar {
    display: flex;
    justify-content: center;
    gap: 9px;
    padding: 12px;
    background: #dcecfb;
  }

  .toolbar button {
    padding: 11px 14px;
    border: none;
    border-radius: 7px;
    background: #076be7;
    color: white;
    font-weight: 700;
    cursor: pointer;
  }

  .toolbar .secondary {
    background: white;
    color: #26659e;
    border: 1px solid #cbdeef;
  }

  .paper {
    width: 80mm;
    margin: 16px auto;
    padding: 7mm 5mm;
    background: #fff;
    box-shadow: 0 8px 28px #14365a20;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    border-bottom: 3px solid #0b74e8;
    padding-bottom: 12px;
  }

  .brand img {
    width: 37px;
    height: 37px;
    object-fit: contain;
  }

  .brand strong {
    font-size: 15px;
    line-height: 1.2;
    color: #0c3461;
  }

  .brand small {
    display: block;
    font-size: 9px;
    color: #6986a5;
    margin-top: 4px;
    overflow-wrap: anywhere;
  }

  .title {
    text-align: center;
    padding: 13px 0;
    border-bottom: 1px dashed #b9cde1;
  }

  .title h1 {
    font-size: 15px;
    margin: 0 0 6px;
  }

  .title small {
    color: #7692af;
  }

  .section {
    margin: 15px 0;
  }

  h2 {
    color: #0d65bd;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: .6px;
    margin: 0 0 10px;
  }

  .detail {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 0;
    border-bottom: 1px solid #e7eef7;
  }

  .detail span {
    color: #6d89a6;
    flex-shrink: 0;
  }

  .detail strong {
    text-align: right;
    overflow-wrap: anywhere;
  }

  .test {
    border: 1px solid #d4e6f8;
    background: #f0f8ff;
    border-radius: 8px;
    padding: 13px;
    font-size: 13px;
    font-weight: 800;
    color: #124b87;
    overflow-wrap: anywhere;
  }

  .notice {
    border: 1px solid #ffe0b9;
    background: #fff8ed;
    border-radius: 8px;
    padding: 12px;
    color: #8d641e;
    font-size: 10px;
    line-height: 1.6;
  }

  .footer {
    text-align: center;
    border-top: 1px dashed #b6cce2;
    padding-top: 12px;
    margin-top: 22px;
    font-size: 10px;
    color: #718da8;
  }

  .footer strong {
    color: #24598e;
  }

  @media print {
    html,
    body {
      background: #fff !important;
    }

    .toolbar {
      display: none !important;
    }

    .paper {
      width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none !important;
    }

    .brand,
    .test,
    .notice {
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
  }
</style>
</head>
<body>
<div class="toolbar">
  <button
    type="button"
    onclick="window.print()"
  >
    Print / Save PDF
  </button>

  <button
    type="button"
    class="secondary"
    onclick="window.close()"
  >
    Close
  </button>
</div>

<article class="paper">
  <header class="brand">
    <img
      src="${escapeHTML(logo)}"
      alt="Hi Tech"
    />

    <div>
      <strong>
        ${escapeHTML(hospitalName)}
      </strong>

      <small>
        ${escapeHTML(
          contact || 'Care Today, Healthier Tomorrow.'
        )}
      </small>
    </div>
  </header>

  <div class="title">
    <h1>${escapeHTML(documentTitle)}</h1>
    <small>${escapeHTML(number)}</small>
  </div>

  <section class="section">
    <h2>Patient Details</h2>

    ${detail('Name', patient.full_name || patient.name)}
    ${detail('Patient ID', patient.patient_id || patient.id)}

    ${
      patient.gender
        ? detail('Gender', labelOf(patient.gender))
        : ''
    }

    ${
      patient.age != null
        ? detail('Age', patient.age)
        : ''
    }

    ${
      patient.phone
        ? detail('Phone', patient.phone)
        : ''
    }
  </section>

  <section class="section">
    <h2>Investigation Details</h2>

    ${detail('Request ID', number)}
    ${detail('Date / Time', displayDate(record.created_at))}
    ${detail('Requested By', doctorName)}

    ${
      record.consultation_id
        ? detail('Consultation', `#${record.consultation_id}`)
        : ''
    }

    ${detail('Status', labelOf(record.status))}

    <h2 style="margin-top:16px">
      Requested Test / Scan
    </h2>

    <div class="test">
      ${escapeHTML(test)}
    </div>
  </section>

  <div class="notice">
    <strong>
      INVESTIGATION REQUEST — NOT A PAYMENT RECEIPT.
    </strong>

    No charge, discount or payment is implied by this
    slip. For financial amounts, print the Investigation
    Billing Receipt from Invoices.
  </div>

  <footer class="footer">
    <strong>${escapeHTML(hospitalName)}</strong>

    Please keep this slip for your appointment
    and records.
  </footer>
</article>
</body>
</html>`;
}

  
                                       
                                   
  

export async function printInvestigationSlip({
  kind,
  id,
}) {
  if (!['lab', 'radiology'].includes(kind)) {
    throw new Error('Invalid investigation kind.');
  }

  if (
    !Number.isInteger(Number(id)) ||
    Number(id) <= 0
  ) {
    requestSiteAlert(
      'Select a valid saved investigation request.'
    );
    return;
  }

  const popup = window.open(
    '',
    '_blank',
    'width=600,height=850'
  );

  if (!popup) {
    requestSiteAlert(
      'Please allow popups for this website.'
    );
    return;
  }

  popup.document.write(`
    <p style="font-family:Arial;padding:25px">
      Loading real investigation details...
    </p>
  `);

  popup.document.close();

  try {
    const response = kind === 'lab'
      ? await getLabRequest(id)
      : await getRadiologyRequest(id);

    const record =
      response.data?.data || response.data;

    if (!record?.id) {
      throw new Error(
        'Investigation record not found.'
      );
    }

    let hospital = null;

    try {
      const settings = await getHospitalSettings();

      hospital =
        settings.data?.data ||
        settings.data?.settings ||
        settings.data;
    } catch {

    }

    popup.document.open();
    popup.document.write(
      renderSlip(kind, record, hospital)
    );
    popup.document.close();
    popup.focus();
  } catch (error) {
    const message =
      error.response?.data?.message ||
      error.message ||
      'Unable to load request.';

    popup.document.body.textContent =
      `Cannot print investigation slip: ${message}`;
  }
}