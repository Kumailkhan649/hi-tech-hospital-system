import { getHospitalSettings } from '../api/hospitalSettings.js';
import {
  getHospitalBranding
} from '../api/hospitalBranding.js';
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS

                                            
                                         
                                      
                               
                                            

const escapeHTML = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char]
  );

function money(value) {
  const amount = Number(value) || 0;

  return `PKR ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

function printDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function textLabel(value) {
  return String(value || '—')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function invoiceNumber(record) {
  return (
    record.invoice_number ||
    `Invoice #${record.id || '—'}`
  );
}

function getPatient(record) {
  return record.patient || {};
}

function patientName(record) {
  const patient = getPatient(record);

  return (
    patient.full_name ||
    patient.name ||
    '—'
  );
}

function calculateBill(record) {
  const subtotal =
    Number(record.total_amount) || 0;

  const discount =
    Number(record.discount_amount) || 0;

  const paid =
    Number(record.paid_amount) || 0;

  const net = Math.max(
    0,
    subtotal - discount
  );

  return {
    subtotal,
    discount,
    paid,
    net,
    due: Math.max(0, net - paid),
  };
}

                                            
                           
                                            

function infoRow(label, value) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return '';
  }

  return `
    <div class="hp-row">
      <span>${escapeHTML(label)}</span>
      <strong>${escapeHTML(value)}</strong>
    </div>
  `;
}

function patientSection(record) {
  const patient = getPatient(record);

  return `
    <div class="hp-details">

      <section>
        <small>PATIENT DETAILS</small>

        <h3>${escapeHTML(patientName(record))}</h3>

        ${infoRow(
          'Patient ID',
          patient.patient_id || patient.id
        )}

        ${infoRow('Phone', patient.phone)}
        ${infoRow('Address', patient.address)}
      </section>

      <section>
        <small>DOCUMENT INFORMATION</small>

        ${infoRow(
          'Invoice Number',
          invoiceNumber(record)
        )}

        ${infoRow(
          'Issued',
          printDate(record.created_at)
        )}

        ${infoRow(
          'Status',
          record.status
            ? textLabel(record.status)
            : null
        )}
      </section>

    </div>
  `;
}

function makeTable(headings, rows) {
  const header = headings.map(
    (item) => `<th>${escapeHTML(item)}</th>`
  ).join('');

  const body = rows.length
    ? rows.map((columns) => `
        <tr>
          ${columns.map(
            (value) =>
              `<td>${escapeHTML(value)}</td>`
          ).join('')}
        </tr>
      `).join('')
    : `
      <tr>
        <td
          class="hp-empty"
          colspan="${headings.length}"
        >
          No saved records available
        </td>
      </tr>
    `;

  return `
    <table>
      <thead>
        <tr>${header}</tr>
      </thead>

      <tbody>${body}</tbody>
    </table>
  `;
}

function totalSection(record) {
  const bill = calculateBill(record);

  return `
    <div class="hp-totals">

      ${infoRow(
        'Subtotal',
        money(bill.subtotal)
      )}

      ${infoRow(
        'Discount',
        `- ${money(bill.discount)}`
      )}

      <div class="hp-row hp-grand">
        <span>Net Amount</span>
        <strong>${money(bill.net)}</strong>
      </div>

      ${infoRow(
        'Paid / Settled',
        money(bill.paid)
      )}

      <div class="hp-row hp-due">
        <span>Balance Due</span>
        <strong>${money(bill.due)}</strong>
      </div>

    </div>
  `;
}

                                            
                               
                                            

function invoiceTemplate(record) {
  const items = Array.isArray(record.items)
    ? record.items
    : [];

  const payments = Array.isArray(record.payments)
    ? record.payments
    : [];

  const itemRows = items.map(
    (item, index) => [
      index + 1,
      item.description || '—',
      textLabel(item.item_type),
      money(item.amount),
    ]
  );

  const paymentRows = payments.map(
    (payment) => [
      printDate(payment.created_at),
      textLabel(payment.payment_method),
      money(payment.amount),
      payment.is_refunded
        ? 'REFUNDED'
        : payment.payment_method === 'free'
          ? 'WAIVED'
          : 'RECEIVED',
    ]
  );

  return `
    ${patientSection(record)}

    <h2>Billable Services</h2>

    ${makeTable(
      ['#', 'Description', 'Service', 'Amount'],
      itemRows
    )}

    ${totalSection(record)}

    <h2>Payment History</h2>

    ${makeTable(
      ['Date', 'Method', 'Amount', 'Status'],
      paymentRows
    )}

    ${
      record.notes
        ? `
          <div class="hp-note">
            <strong>Invoice Notes</strong>
            <p>${escapeHTML(record.notes)}</p>
          </div>
        `
        : ''
    }
  `;
}

                                            
                                 
                                            

function paymentTemplate(record, payment) {
  if (!payment) return null;

  const waived =
    payment.payment_method === 'free';

  const bill = calculateBill(record);

  const doctor =
    record.consultant?.name ||
    record.doctor?.user?.name ||
    record.doctor?.name;

  return `
    ${patientSection(record)}

    <h2>Patient Payment Receipt</h2>

    ${infoRow('Consultant', doctor)}

    ${infoRow(
      'Transaction Number',
      payment.id
    )}

    ${infoRow(
      'Transaction Date',
      printDate(payment.created_at)
    )}

    ${infoRow(
      'Payment Method',
      textLabel(payment.payment_method)
    )}

    ${infoRow(
      'Reference',
      payment.reference_number
    )}

    <div class="hp-payment-highlight">
      <span>
        ${
          waived
            ? 'BALANCE WAIVED'
            : 'PAYMENT RECEIVED'
        }
      </span>

      <strong>
        ${money(waived ? 0 : payment.amount)}
      </strong>
    </div>

    ${
      waived
        ? `
          <p class="hp-hint">
            Waived amount recorded:
            ${escapeHTML(money(payment.amount))}.
            No cash was received.
          </p>
        `
        : ''
    }

    ${infoRow(
      'Current Invoice Balance',
      money(bill.due)
    )}

    ${infoRow(
      'Cashier',
      payment.received_by?.name
    )}

    ${
      payment.is_refunded
        ? `
          <div class="hp-warning">
            REFUNDED TRANSACTION
            — Not valid as proof of received payment.
          </div>
        `
        : ''
    }
  `;
}

                                            
                                    
                                            

function investigationTemplate(record) {
  const items = (
    Array.isArray(record.items)
      ? record.items
      : []
  ).filter((item) =>
    ['lab_test', 'radiology'].includes(
      item.item_type
    )
  );

  if (!items.length) return null;

  const subtotal = items.reduce(
    (sum, item) =>
      sum + (Number(item.amount) || 0),
    0
  );

  const doctor =
    record.doctor?.user?.name ||
    record.doctor?.name ||
    record.referring_doctor;

  return `
    ${patientSection(record)}

    ${infoRow('Referred By', doctor)}

    <h2>Investigation / Diagnostic Services</h2>

    ${makeTable(
      ['#', 'Test / Investigation', 'Type', 'Amount'],
      items.map((item, index) => [
        index + 1,
        item.description || '—',
        textLabel(item.item_type),
        money(item.amount),
      ])
    )}

    <div class="hp-totals">

      <div class="hp-row hp-grand">
        <span>Investigations Subtotal</span>

        <strong>${money(subtotal)}</strong>
      </div>

    </div>

    <p class="hp-hint">
      Linked to ${escapeHTML(invoiceNumber(record))}.
      Full invoice discounts, payment receipts
      and remaining balance are available
      on the original invoice.
    </p>
  `;
}

                                            
                                   
                                            

function pharmacyTemplate(record) {
  const allItems = Array.isArray(record.items)
    ? record.items
    : [];

  const items = allItems.filter(
    (item) => item.item_type === 'pharmacy'
  );

  if (!items.length) return null;

  const pharmacySubtotal = items.reduce(
    (sum, item) =>
      sum + (Number(item.amount) || 0),
    0
  );

  return `
    ${patientSection(record)}

    <h2>Pharmacy Sale Items</h2>

    ${makeTable(
      ['#', 'Medicine', 'Qty', 'Rate', 'Amount'],
      items.map((item, index) => [
        index + 1,
        item.description || '—',

        item.quantity ??
          item.quantity_dispensed ??
          '—',

        item.unit_price != null
          ? money(item.unit_price)
          : item.rate != null
            ? money(item.rate)
            : '—',

        money(item.amount),
      ])
    )}

    <div class="hp-totals">

      <div class="hp-row hp-grand">
        <span>Pharmacy Subtotal</span>
        <strong>
          ${money(pharmacySubtotal)}
        </strong>
      </div>

    </div>

    ${
      items.length === allItems.length
        ? totalSection(record)
        : `
          <p class="hp-hint">
            This invoice also contains non-pharmacy
            services. Invoice-wide discounts and
            payments are shown on the full invoice.
          </p>
        `
    }

    <p class="hp-hint">
      Quantity and unit price are printed
      only when available in the saved record.
    </p>
  `;
}

                                            
                                       
                                            

function letterheadTemplate(record) {
  const doctor = record.doctor || {};

  const doctorName =
    doctor.user?.name ||
    doctor.name ||
    record.doctor_name ||
    '—';

  const qualifications =
    doctor.qualification ||
    record.qualification ||
    '';

  const specialization =
    doctor.specialization ||
    record.specialization ||
    '';

  const registration =
    doctor.license_number ||
    record.license_number ||
    '';

  const prescriptions = Array.isArray(
    record.prescriptions
  )
    ? record.prescriptions
    : [];

  return `
    <div class="hp-doctor">

      <div>
        <h2>${escapeHTML(doctorName)}</h2>

        ${
          qualifications
            ? `<p>${escapeHTML(qualifications)}</p>`
            : ''
        }

        ${
          specialization
            ? `<p>${escapeHTML(specialization)}</p>`
            : ''
        }

        ${
          registration
            ? `
              <p>
                Registration:
                ${escapeHTML(registration)}
              </p>
            `
            : ''
        }
      </div>

      <div class="hp-rx">Rx</div>

    </div>

    ${patientSection(record)}

    ${
      record.diagnosis
        ? `
          <h2>Diagnosis</h2>
          <p>${escapeHTML(record.diagnosis)}</p>
        `
        : ''
    }

    ${
      prescriptions.length
        ? `
          <h2>Prescription</h2>

          ${makeTable(
            [
              'Medicine',
              'Dosage',
              'Frequency',
              'Duration',
            ],
            prescriptions.map((item) => [
              item.medicine_name ||
                item.medicine?.name ||
                '—',
              item.dosage || '—',
              item.frequency || '—',
              item.duration || '—',
            ])
          )}
        `
        : `
          <div class="hp-writing-space"></div>
        `
    }

    ${
      record.instructions
        ? `
          <div class="hp-note">
            <strong>Instructions</strong>
            <p>${escapeHTML(record.instructions)}</p>
          </div>
        `
        : ''
    }

    ${infoRow(
      'Follow-up Date',
      record.follow_up_date
    )}
  `;
}

                                            
                    
                                            

const DOCUMENT_TYPES = {
  invoice: {
    title: 'Medical Invoice',
    paper: 'a4',
    render: invoiceTemplate,
  },

  payment: {
    title: 'Patient Payment Receipt',
    paper: 'thermal',
    render: paymentTemplate,
  },

  investigation: {
    title: 'Investigation Receipt',
    paper: 'thermal',
    render: investigationTemplate,
  },

  pharmacy: {
    title: 'Pharmacy Sale Receipt',
    paper: 'thermal',
    render: pharmacyTemplate,
  },

  letterhead: {
    title: 'Doctor Prescription / Letterhead',
    paper: 'a4',
    render: letterheadTemplate,
  },
};

                                            
            
                                            

function printStyles(paper) {
  const thermal = paper === 'thermal';

  return `
    @page {
      size: ${thermal ? '80mm 200mm' : 'A4'};
      margin: ${thermal ? '3mm' : '12mm'};
    }

    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #17385e;
      background: #edf3fa;
      font-size: ${thermal ? '10px' : '12px'};
    }

    .hp-toolbar {
      display: flex;
      justify-content: center;
      gap: 10px;
      position: sticky;
      top: 0;
      background: #dfecfa;
      padding: 12px;
      z-index: 10;
    }

    .hp-toolbar button {
      padding: 11px 15px;
      background: #086ce7;
      color: white;
      border: 0;
      border-radius: 8px;
      font-weight: bold;
      cursor: pointer;
    }

    .hp-toolbar .secondary {
      background: white;
      color: #256399;
      border: 1px solid #caddf1;
    }

    .hp-paper {
      width: ${thermal ? '80mm' : '210mm'};
      min-height: ${thermal ? 'auto' : '270mm'};
      margin: 18px auto;
      padding: ${thermal ? '7mm 4mm' : '17mm'};
      background: white;
      box-shadow: 0 12px 35px #18385920;
    }

    .hp-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      border-bottom: 3px solid #0872e9;
      padding-bottom: 13px;
    }

    .hp-brand img {
      width: ${thermal ? '33px' : '50px'};
      height: ${thermal ? '33px' : '50px'};
      object-fit: contain;
    }

    .hp-brand strong {
      display: block;
      color: #0d3564;
      font-size: ${thermal ? '14px' : '19px'};
    }

    .hp-brand small {
      display: block;
      color: #748ea8;
      margin-top: 5px;
      line-height: 1.5;
      overflow-wrap: anywhere;
    }

    .hp-title {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 16px 0;
      border-bottom: 1px solid #dfebf7;
    }

    .hp-title h1 {
      color: #124478;
      font-size: ${thermal ? '15px' : '23px'};
      margin: 0;
    }

    .hp-title small {
      color: #8197b0;
      overflow-wrap: anywhere;
      text-align: right;
    }

    .hp-details {
      display: grid;
      grid-template-columns:
        ${thermal ? '1fr' : '1fr 1fr'};
      gap: 17px;
      padding: 16px 0;
    }

    .hp-details small {
      display: block;
      margin-bottom: 7px;
      font-weight: bold;
      color: #096fdd;
    }

    .hp-details h3 {
      margin: 0 0 8px;
      color: #1b426d;
      font-size: 14px;
    }

    h2 {
      color: #1e507d;
      font-size: ${thermal ? '13px' : '16px'};
      margin: 19px 0 10px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: ${thermal ? '9px' : '11px'};
    }

    th,
    td {
      padding: ${thermal ? '6px 3px' : '10px 8px'};
      border-bottom: 1px solid #e1eaf5;
      text-align: left;
      vertical-align: top;
      overflow-wrap: anywhere;
    }

    th {
      color: #245c91;
      background: #eff7ff;
    }

    .hp-empty {
      text-align: center;
      color: #8a9eb3;
      padding: 20px;
    }

    .hp-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin: 9px 0;
    }

    .hp-row span {
      color: #6d89a5;
    }

    .hp-row strong {
      color: #244c76;
      text-align: right;
      overflow-wrap: anywhere;
    }

    .hp-totals {
      width: ${thermal ? '100%' : '55%'};
      margin: 20px 0 20px auto;
    }

    .hp-grand {
      border-top: 1px solid #d5e4f4;
      padding-top: 12px;
      font-weight: bold;
    }

    .hp-due {
      padding: 12px;
      border: 1px solid #d7e9fc;
      border-radius: 8px;
      background: #eaf5ff;
    }

    .hp-due strong {
      color: #086bda;
      font-size: ${thermal ? '13px' : '16px'};
    }

    .hp-payment-highlight {
      background: #e9f5ff;
      border: 1px solid #cfe5fa;
      border-radius: 10px;
      padding: 22px 10px;
      margin: 20px 0;
      text-align: center;
    }

    .hp-payment-highlight span {
      display: block;
      color: #336590;
      font-weight: bold;
      font-size: 11px;
    }

    .hp-payment-highlight strong {
      display: block;
      margin-top: 7px;
      color: #086add;
      font-size: ${thermal ? '22px' : '32px'};
    }

    .hp-note {
      padding: 12px;
      border: 1px solid #dfebf7;
      border-radius: 8px;
      background: #f8fbff;
      color: #617f9d;
      line-height: 1.6;
    }

    .hp-note p {
      white-space: pre-wrap;
    }

    .hp-hint {
      color: #728da8;
      font-size: 10px;
      line-height: 1.7;
    }

    .hp-warning {
      padding: 12px;
      background: #fff1f5;
      color: #b13d57;
      border-radius: 8px;
      font-weight: bold;
      text-align: center;
    }

    .hp-doctor {
      display: flex;
      justify-content: space-between;
      gap: 20px;
      padding: 18px 0;
      border-bottom: 1px dashed #b4d0eb;
    }

    .hp-doctor h2 {
      margin: 0 0 8px;
      font-size: 19px;
    }

    .hp-doctor p {
      margin: 5px 0;
      color: #66819b;
    }

    .hp-rx {
      color: #0b76de;
      font-family: Georgia, serif;
      font-style: italic;
      font-size: 48px;
    }

    .hp-writing-space {
      height: 120mm;
    }

    .hp-footer {
      margin-top: 30px;
      padding-top: 14px;
      border-top: 1px dashed #b3cbe3;
      text-align: center;
      color: #708ca7;
      line-height: 1.7;
      font-size: 10px;
      overflow-wrap: anywhere;
    }

    .hp-footer strong {
      color: #2b5a86;
    }

    @media print {
      html,
      body {
        background: white !important;
      }

      .hp-toolbar {
        display: none !important;
      }

      .hp-paper {
        width: 100% !important;
        min-height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        box-shadow: none !important;
      }

      table tr,
      .hp-details,
      .hp-totals {
        break-inside: avoid;
      }

      .hp-brand,
      th,
      .hp-due,
      .hp-payment-highlight {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  `;
}

                                            
                                
                                            

function buildDocument({
  type,
  record,
  payment,
  paper,
  hospital,
}) {
  const config = DOCUMENT_TYPES[type];

  const body =
    type === 'payment'
      ? config.render(record, payment)
      : config.render(record);

  if (!body) return null;

  const hospitalName =
    hospital?.hospital_name ||
    hospital?.name ||
    'Hi Tech Diagnostic Centre';

  const contact = [
    hospital?.address,
    hospital?.phone,
    hospital?.email,
  ]
    .filter(Boolean)
    .join(' · ');

  const footer =
    hospital?.receipt_footer_text ||
    'Thank you for choosing Hi Tech Diagnostic Centre.';


  const logo =
    hospital?.logo_url ||
    new URL('/logo.png', window.location.origin).href;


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
    ${escapeHTML(config.title)} -
    ${escapeHTML(invoiceNumber(record))}
  </title>

  <style>
    ${printStyles(paper)}
  </style>
</head>

<body>

  <div class="hp-toolbar">

    <button onclick="window.print()">
      Print / Save PDF
    </button>

    <button
      class="secondary"
      onclick="window.close()"
    >
      Close
    </button>

  </div>

  <article class="hp-paper">

    <header class="hp-brand">

      <img
        src="${escapeHTML(logo)}"
        alt="Hi Tech"
        onerror="this.style.display='none'"
      />

      <div>
        <strong>
          ${escapeHTML(hospitalName)}
        </strong>

        <small>
          ${escapeHTML(
            contact ||
              'Care Today, Healthier Tomorrow.'
          )}
        </small>
      </div>

    </header>

    <section class="hp-title">
      <h1>${escapeHTML(config.title)}</h1>

      <small>
        ${escapeHTML(invoiceNumber(record))}
      </small>
    </section>

    ${body}

    <footer class="hp-footer">

      <strong>
        ${escapeHTML(footer)}
      </strong>

      ${
        contact
          ? `<p>${escapeHTML(contact)}</p>`
          : ''
      }

      <p>
        Computer-generated document
        based on saved system records.
      </p>

    </footer>

  </article>
</body>
</html>
  `;
}

                                            
                          
                                            

export async function printMedicalDocument({
  type,
  record,
  payment,
  paper,
}) {
  const config = DOCUMENT_TYPES[type];

  if (!config) {
    throw new Error(
      `Unknown medical document type: ${type}`
    );
  }

  if (!record) {
    throw new Error(
      'A saved patient or transaction record is required.'
    );
  }

  if (type === 'payment' && !payment) {
    requestSiteAlert(
      'Select a saved payment to print its receipt.'
    );

    return;
  }

                                           
  const popup = window.open(
    '',
    '_blank',
    'width=950,height=900'
  );

  if (!popup) {
    requestSiteAlert(
      'Please allow popups for this website.'
    );

    return;
  }

  popup.document.write(`
    <p style="font:14px Arial;padding:30px">
      Preparing your document...
    </p>
  `);

  popup.document.close();


  let hospital = null;

  try {
    hospital = await getHospitalBranding();
  } catch (error) {
                                                         
    console.error(
      'Could not load hospital branding for printing:',
      error
    );
  }


  if (popup.closed) return;

  try {
    const html = buildDocument({
      type,
      record,
      payment,
      paper: paper || config.paper,
      hospital,
    });

    if (!html) {
      popup.document.body.textContent =
        'No matching saved items were found for this document.';

      return;
    }

    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
  } catch (error) {
    popup.document.body.textContent =
      `Unable to prepare document: ${
        error?.message || 'Unknown error'
      }`;
  }
}