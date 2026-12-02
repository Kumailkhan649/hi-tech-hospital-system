import { getLabRequest } from '../api/labRequests.js';
import { getHospitalSettings } from '../api/hospitalSettings.js';
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                               
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));
}

function shown(value, fallback = '—') {
  return value === undefined ||
    value === null ||
    String(value).trim() === ''
    ? fallback
    : String(value);
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return shown(value);
  }

  return date.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function personName(person) {
  if (typeof person === 'string') {
    return shown(person);
  }

  return shown(
    person?.name ||
    person?.full_name ||
    person?.user?.name
  );
}

function detail(label, value) {
  return `
    <div class="field">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(shown(value))}</strong>
    </div>
  `;
}

                                                 
function structuredRows(finding) {
  let data = finding?.structured_data;

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return [];
    }
  }

  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray(data.parameters)
  ) {
    return [];
  }

  return data.parameters.filter((parameter) =>
    parameter &&
    typeof parameter === 'object' &&
    parameter.value !== undefined &&
    parameter.value !== null &&
    String(parameter.value).trim() !== ''
  );
}

const FLAG_LABELS = {
  normal: 'Normal',
  low: 'Low',
  high: 'High',
  abnormal: 'Abnormal',
  critical: 'Critical',
  not_assessed: 'Not assessed',
};

function flagHtml(value) {
  const key = String(value ?? 'not_assessed').toLowerCase();

  const valid = Object.prototype.hasOwnProperty.call(
    FLAG_LABELS,
    key
  )
    ? key
    : 'not_assessed';

  return `
    <span class="flag flag-${valid}">
      ${escapeHtml(FLAG_LABELS[valid])}
    </span>
  `;
}

                                                           
function resultsTable(rows) {
  return `
    <div class="results-wrap">
      <table class="results">
        <thead>
          <tr>
            <th style="width:34%">PARAMETER</th>
            <th style="width:14%">RESULT</th>
            <th style="width:17%">UNIT</th>
            <th style="width:21%">REFERENCE RANGE</th>
            <th style="width:14%">FLAG</th>
          </tr>
        </thead>

        <tbody>
          ${rows.map((parameter) => `
            <tr>
              <td class="parameter">
                ${escapeHtml(
                  shown(parameter.name || parameter.key)
                )}
              </td>

              <td class="value">
                ${escapeHtml(shown(parameter.value))}
              </td>

              <td>
                ${escapeHtml(shown(parameter.unit))}
              </td>

              <td>
                ${escapeHtml(shown(parameter.reference_range))}
              </td>

              <td>
                ${flagHtml(parameter.flag)}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <p class="results-caption">
      Reference ranges and flags are shown as saved by
      laboratory staff. Blank ranges are not inferred;
      flags are not automatically calculated.
    </p>
  `;
}

function htmlFor(record, hospital) {
  const patient = record.patient || {};
  const doctor = record.doctor || {};

  const finding =
    record.result && typeof record.result === 'object'
      ? record.result
      : null;

  const rows = structuredRows(finding);

  const legacyText =
    typeof finding?.result === 'string'
      ? finding.result.trim()
      : '';

  if (!finding || (!rows.length && !legacyText)) {
    throw new Error(
      'No saved laboratory findings are available for this request.'
    );
  }

  const verified = Boolean(
    finding.verified_at &&
    record.status === 'completed'
  );

  const hospitalName = shown(
    hospital?.hospital_name || hospital?.name,
    'Hi Tech Diagnostic Centre'
  );

  const hospitalContact = [
    hospital?.address,
    hospital?.phone,
    hospital?.email,
  ].filter(Boolean).join(' · ');

  const doctorName = personName(doctor.user || doctor);

  const technician = personName(
    finding.created_by || record.technician
  );

  const verifier = personName(
    finding.verified_by || record.approved_by
  );

  const reportNumber =
    `LAB-${String(record.id).padStart(5, '0')}`;

  const logoUrl = new URL(
    '/logo.png',
    window.location.origin
  ).href;

  const testName = shown(record.test_type);

  return `
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  />

  <title>
    ${escapeHtml(reportNumber)} | Laboratory Report
  </title>

  <style>
    @page {
      size: A4;
      margin: 13mm;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background: #e9f0f8;
      color: #153657;
      font: 12px Arial, Helvetica, sans-serif;
    }

    .toolbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      justify-content: center;
      gap: 10px;
      padding: 12px;
      background: #dceafa;
    }

    .toolbar button {
      border: 0;
      border-radius: 8px;
      padding: 11px 18px;
      background: #0869de;
      color: #ffffff;
      font-weight: bold;
      cursor: pointer;
    }

    .toolbar button.secondary {
      background: white;
      color: #205887;
      border: 1px solid #c3d9ef;
    }

    .sheet {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      margin: 18px auto;
      padding: 17mm;
      background: white;
      box-shadow: 0 12px 40px #0b34602a;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-bottom: 13px;
      border-bottom: 3px solid #086fe4;
    }

    .brand img {
      width: 52px;
      height: 52px;
      object-fit: contain;
    }

    .brand h1 {
      margin: 0 0 5px;
      font-size: 19px;
      color: #123c66;
    }

    .brand p {
      margin: 0;
      color: #6786a5;
      font-size: 10px;
      line-height: 1.5;
    }

    .heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      border-bottom: 1px solid #d8e8f7;
      padding: 16px 0;
    }

    .heading h2 {
      margin: 0;
      color: #075ca8;
      font-size: 15px;
    }

    .heading .report-no {
      text-align: right;
      color: #123c66;
      font-size: 13px;
      font-weight: bold;
    }

    .heading small {
      display: block;
      margin-top: 5px;
      font-size: 10px;
      font-weight: normal;
      color: #758fa8;
    }

    h3 {
      margin: 20px 0 9px;
      color: #075ca8;
      font-size: 11px;
      letter-spacing: .5px;
    }

    .details {
      display: grid;
      grid-template-columns: 1fr 1fr;
      column-gap: 22px;
    }

    .field {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid #e6edf5;
      font-size: 11px;
    }

    .field span {
      color: #758fa8;
      flex-shrink: 0;
    }

    .field strong {
      color: #214d78;
      text-align: right;
      overflow-wrap: anywhere;
    }

    .results-wrap {
      width: 100%;
    }

    .results {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 10px;
    }

    .results thead {
      background: #eaf4ff;
    }

    .results th {
      padding: 11px 7px;
      color: #175c98;
      text-align: left;
      font-size: 9px;
      line-height: 1.4;
      border: 1px solid #d6e7f8;
    }

    .results td {
      padding: 10px 7px;
      vertical-align: middle;
      border: 1px solid #e1ebf5;
      overflow-wrap: anywhere;
      line-height: 1.45;
    }

    .results tbody tr:nth-child(even) {
      background: #f7faff;
    }

    .results td.parameter {
      font-weight: bold;
      color: #214c77;
    }

    .results td.value {
      font-weight: bold;
      font-size: 11px;
      color: #123c66;
    }

    .flag {
      display: inline-block;
      padding: 4px 6px;
      border-radius: 6px;
      font-size: 9px;
      font-weight: bold;
      line-height: 1.25;
    }

    .flag-normal {
      background: #dff7ea;
      color: #117447;
    }

    .flag-low,
    .flag-high,
    .flag-abnormal {
      background: #fff0d9;
      color: #9a5809;
    }

    .flag-critical {
      background: #ffe2e3;
      color: #a82432;
    }

    .flag-not_assessed {
      color: #66829b;
      background: #edf3f8;
    }

    .results-caption {
      color: #7a8da0;
      font-size: 9px;
      line-height: 1.6;
      margin: 9px 0;
    }

    .finding {
      min-height: 95px;
      padding: 16px;
      background: #f7fbff;
      border: 1px solid #d8e8fa;
      border-radius: 9px;
      line-height: 1.8;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .notes {
      padding: 12px 14px;
      border-left: 3px solid #70b6ff;
      background: #f2f8fe;
      color: #486f96;
      line-height: 1.7;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .state {
      padding: 11px;
      margin: 22px 0 15px;
      border: 1px solid;
      border-radius: 8px;
      text-align: center;
      font-size: 11px;
      font-weight: bold;
    }

    .state.verified {
      color: #107247;
      border-color: #bee8d2;
      background: #e7f9ef;
    }

    .state.draft {
      color: #9b630d;
      border-color: #f1daad;
      background: #fff5e3;
    }

    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 45px;
    }

    .signature {
      padding-top: 9px;
      border-top: 1px solid #b8d2e9;
      color: #6b86a0;
      font-size: 10px;
    }

    .signature strong {
      display: block;
      margin-top: 6px;
      color: #1b4a75;
      font-size: 12px;
    }

    .footer {
      margin-top: 30px;
      border-top: 1px dashed #bfd1e3;
      padding-top: 12px;
      text-align: center;
      font-size: 9px;
      color: #849cb2;
      line-height: 1.7;
    }

    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-28deg);
      color: rgba(168, 78, 37, .08);
      letter-spacing: 5px;
      font-weight: 900;
      font-size: 45px;
      white-space: nowrap;
      pointer-events: none;
    }

    @media print {
      html,
      body {
        background: #ffffff;
      }

      .toolbar {
        display: none !important;
      }

      .sheet {
        width: auto;
        min-height: 0;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }

      .results thead {
        display: table-header-group;
      }

      .results tr,
      .details,
      .signatures,
      .state {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .results th,
      .results td,
      .flag,
      .state,
      .brand {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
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

  <main class="sheet">

    ${verified
      ? ''
      : '<div class="watermark">DRAFT · NOT VERIFIED</div>'
    }

    <header class="brand">
      <img
        src="${escapeHtml(logoUrl)}"
        alt="Hospital logo"
      />

      <div>
        <h1>${escapeHtml(hospitalName)}</h1>

        <p>
          ${escapeHtml(
            hospitalContact || 'Care Today, Healthier Tomorrow.'
          )}
        </p>
      </div>
    </header>

    <div class="heading">
      <h2>LABORATORY INVESTIGATION REPORT</h2>

      <div class="report-no">
        ${escapeHtml(reportNumber)}

        <small>
          ${verified
            ? 'VERIFIED REPORT'
            : 'UNVERIFIED DRAFT'
          }
        </small>
      </div>
    </div>

    <h3>PATIENT INFORMATION</h3>

    <section class="details">
      ${detail(
        'Patient Name',
        patient.full_name || patient.name
      )}

      ${detail(
        'Patient ID',
        patient.patient_id || patient.id
      )}

      ${detail('Phone', patient.phone)}
      ${detail('Gender', patient.gender)}
      ${detail('Age', patient.age)}

      ${detail(
        'Request Date',
        formatDate(record.created_at)
      )}
    </section>

    <h3>INVESTIGATION INFORMATION</h3>

    <section class="details">
      ${detail('Investigation', testName)}
      ${detail('Referring Doctor', doctorName)}

      ${detail(
        'Consultation',
        record.consultation_id
          ? `#${record.consultation_id}`
          : '—'
      )}

      ${detail(
        'Status',
        shown(record.status).replaceAll('_', ' ')
      )}

      ${detail('Lab Technician', technician)}

      ${detail(
        'Recorded At',
        formatDate(finding.created_at)
      )}
    </section>

    <h3>LABORATORY RESULTS</h3>

    ${rows.length
      ? resultsTable(rows)
      : `
        <section class="finding">
          ${escapeHtml(legacyText)}
        </section>
      `
    }

    ${finding.notes
      ? `
        <h3>TECHNICIAN NOTES</h3>

        <section class="notes">
          ${escapeHtml(finding.notes)}
        </section>
      `
      : ''
    }

    <section class="state ${verified ? 'verified' : 'draft'}">
      ${verified
        ? 'VERIFIED LABORATORY REPORT'
        : 'DRAFT — NOT VERIFIED. Not valid as a final laboratory report.'
      }
    </section>

    <section class="signatures">
      <div class="signature">
        Prepared By
        <strong>${escapeHtml(technician)}</strong>
      </div>

      <div class="signature">
        ${verified ? 'Verified By' : 'Verification Pending'}

        <strong>
          ${verified
            ? escapeHtml(verifier)
            : 'NOT VERIFIED'
          }
        </strong>
      </div>
    </section>

    <footer class="footer">
      ${escapeHtml(hospitalName)}

      <br />

      Computer-generated report based on saved laboratory records.
      No handwritten signature is implied.

      <br />

      ${verified
        ? `Verified: ${escapeHtml(
            formatDate(finding.verified_at)
          )}`
        : 'Results are subject to authorized review and verification.'
      }
    </footer>

  </main>
</body>
</html>
  `;
}

                                                                
export async function printLabReport({ id }) {
  const idNumber = Number(id);

  if (!Number.isInteger(idNumber) || idNumber < 1) {
    requestSiteAlert('A valid Lab Request ID is required.');
    return;
  }

                                                              
  const popup = window.open(
    '',
    '_blank',
    'width=1050,height=900'
  );

  if (!popup) {
    requestSiteAlert(
      'Please allow popups for this website to print reports.'
    );
    return;
  }

  popup.document.write(`
    <p style="font:14px Arial;padding:24px">
      Loading saved laboratory report...
    </p>
  `);

  popup.document.close();

  try {
    const [response, settings] = await Promise.all([
      getLabRequest(idNumber),
      getHospitalSettings().catch(() => null),
    ]);

    const record =
      response?.data?.data ||
      response?.data;

    if (!record?.id) {
      throw new Error('Lab Request was not found.');
    }

    const hospital =
      settings?.data?.data ||
      settings?.data?.settings ||
      settings?.data ||
      null;

    if (popup.closed) return;

    popup.document.open();
    popup.document.write(htmlFor(record, hospital));
    popup.document.close();
    popup.focus();

  } catch (error) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Unable to load laboratory report.';

    if (!popup.closed) {
      popup.document.body.innerHTML = `
        <div
          style="
            font:14px Arial;
            padding:30px;
            color:#a8394a;
          "
        >
          Unable to print report:
          ${escapeHtml(message)}
        </div>
      `;
    }
  }
}