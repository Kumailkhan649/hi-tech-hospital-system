
const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const money = (value) => number(value).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xml = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pdfText = (value) => String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, ' ').replace(/[\\()]/g, '\\$&').slice(0, 100);
const methodNames = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', insurance: 'Insurance', reference: 'Reference', free: 'Waived / Free' };

function prepare(report) {
  if (!report?.daily) throw new Error('Report data is unavailable.');
  const daily = report.daily;
  const summary = daily.summary || {};
  const rows = Array.isArray(report.rows) ? report.rows : daily.service_billing?.rows || [];
  const allPayments = Array.isArray(report.payments) ? report.payments : daily.payments?.by_method || [];
  const selectedMethod = report.method || 'all';
  const payments = allPayments.filter((row) => selectedMethod === 'all' || row.method === selectedMethod);
  const label = (value) => !value || value === 'all' ? 'All' : String(value).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const period = report.scope === 'all' ? 'All Records' : `Single Day: ${report.date || daily.date || ''}`;
  const filters = `Department: ${label(report.department)}  |  Service: ${label(report.service)}  |  Payment: ${label(selectedMethod)}`;
  const gross = rows.reduce((sum, row) => sum + number(row.gross_billed), 0);
  const items = rows.reduce((sum, row) => sum + number(row.count), 0);
  const collected = number(report.collected ?? payments.filter((row) => row.included_in_collections).reduce((sum, row) => sum + number(row.recorded_amount), 0));
  const totals = [number(summary.new_patients?.value), number(summary.consultations?.value), number(summary.lab_tests?.value), number(summary.radiology_scans?.value)];
  const metrics = [
    ['Patient registrations (report period)', totals[0]],
    ['All-time registered patients', number(summary.patients_total_all_time)],
    ['Consultations created', totals[1]],
    ['Laboratory requests created', totals[2]],
    ['Radiology requests created', totals[3]],
    ['Appointments (current status)', number(daily.appointments?.total)],
    ['Billed service items (selected services)', items],
    ['Gross service billing (PKR)', gross],
    ['Recorded collections (PKR)', collected]
  ];
  return { rows, payments, period, filters, gross, items, collected, totals, metrics, date: String(daily.generated_at || new Date().toISOString()).replace('T', ' ').slice(0, 19) + ` ${daily.timezone || 'UTC'}` };
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function name(report, extension) {
  const suffix = report.scope === 'all' ? 'all-records' : String(report.date || report.daily?.date || 'daily').replace(/[^0-9-]/g, '');
  return `hitech-report-${suffix}.${extension}`;
}

function pdfPage(data, pageIndex, pages) {
  const lines = [];
  const box = (x, y, w, h, fill) => lines.push(`${fill} rg ${x} ${y} ${w} ${h} re f`);
  const text = (s, x, y, size = 9, bold = false, fill = '0.08 0.19 0.34') => lines.push(`${fill} rg BT /${bold ? 'B' : 'R'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfText(s)}) Tj ET`);
  const navy = '0.04 0.15 0.31';
  const pale = '0.91 0.95 1';
  const muted = '0.36 0.45 0.57';
  box(0, 524, 842, 71, navy);
  box(0, 520, 842, 4, '0.09 0.47 0.95');
  text('HI TECH DIAGNOSTIC CENTRE', 29, 563, 19, true, '1 1 1');
  text('OPERATIONAL & FINANCIAL REPORT', 30, 542, 10, false, '0.8 0.9 1');
  text('MANAGEMENT REPORT', 683, 563, 10, true, '1 1 1');
  text(data.period, 683, 543, 9, false, '1 1 1');
  text(data.filters, 30, 503, 8, false, muted);
  text(`Generated: ${data.date}`, 30, 488, 8, false, muted);
  const titles = ['REGISTRATIONS', 'CONSULTATIONS', 'LAB REQUESTS', 'RADIOLOGY'];
  titles.forEach((title, i) => {
    const x = 30 + 199 * i;
    box(x, 415, 186, 58, pale);
    box(x, 415, 4, 58, i === 2 ? '0.49 0.29 0.85' : '0.09 0.47 0.95');
    text(title, x + 13, 450, 8, true, muted);
    text(data.totals[i], x + 13, 423, 20, true, navy);
  });
  text('SERVICE BILLING', 30, 395, 11, true);
  text('PAYMENTS BY METHOD', 524, 395, 11, true);
  box(30, 363, 477, 24, pale);
  box(523, 363, 289, 24, pale);
  [['SERVICE', 38], ['DEPARTMENT', 204], ['COUNT', 360], ['GROSS PKR', 425], ['METHOD', 531], ['TXNS', 674], ['AMOUNT PKR', 736]].forEach(([title, x]) => text(title, x, 371, 8, true));
  const services = data.rows.slice(pageIndex * 6, (pageIndex + 1) * 6);
  const payments = data.payments.slice(pageIndex * 6, (pageIndex + 1) * 6);
  for (let i = 0; i < 6; i++) {
    const y = 342 - i * 25;
    if (i % 2) {
      box(30, y - 8, 477, 23, '0.97 0.98 1');
      box(523, y - 8, 289, 23, '0.97 0.98 1');
    }
    const service = services[i];
    if (service) {
      text(String(service.service || '').slice(0, 24), 38, y, 8);
      text(String(service.department || '').slice(0, 18), 204, y, 8);
      text(number(service.count), 360, y, 8);
      text(money(service.gross_billed), 425, y, 8);
    }
    const payment = payments[i];
    if (payment) {
      text(methodNames[payment.method] || payment.method, 531, y, 8);
      text(number(payment.transaction_count), 674, y, 8);
      text(money(payment.recorded_amount), 736, y, 8);
    }
  }
  box(30, 178, 477, 25, pale);
  box(523, 178, 289, 25, pale);
  text(pageIndex === 0 ? 'TOTAL GROSS BILLING' : 'CONTINUED', 38, 187, 8, true);
  text(pageIndex === 0 ? money(data.gross) : '', 425, 187, 8, true);
  text(pageIndex === 0 ? 'RECORDED COLLECTIONS' : 'CONTINUED', 531, 187, 8, true);
  text(pageIndex === 0 ? money(data.collected) : '', 736, 187, 8, true);
  if (pageIndex === 0) {
    [['BILLED ITEMS', data.items], ['GROSS BILLING / PKR', money(data.gross)], ['COLLECTIONS / PKR', money(data.collected)], ['APPOINTMENTS', data.metrics[5][1]]].forEach(([title, value], i) => {
      const x = 30 + 199 * i;
      box(x, 85, 186, 78, i === 2 ? '0.90 0.97 0.94' : pale);
      text(title, x + 13, 141, 8, true, muted);
      text(value, x + 13, 109, 17, true, navy);
    });
  }
  text('Gross billing means invoice items before invoice discounts; it is not collected cash.', 30, 63, 8, false, muted);
  text('Collections exclude refunded and waived payments. Clinical counts are not invoice-item counts.', 30, 49, 8, false, muted);
  box(30, 37, 782, 1, '0.85 0.90 0.96');
  text('Internal management report | Generated from saved hospital records', 30, 22, 8, false, muted);
  text(`Page ${pageIndex + 1} of ${pages}`, 753, 22, 8, true, muted);
  return lines.join('\n') + '\n';
}

export function createReportPdf(report) {
  const data = prepare(report);
  const count = Math.max(1, Math.ceil(data.rows.length / 6), Math.ceil(data.payments.length / 6));
  const objects = ['', ''];
  const ids = [];
  for (let i = 0; i < count; i++) {
    const page = objects.length + 1;
    const content = page + 1;
    ids.push(page);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /R ${3 + count * 2} 0 R /B ${4 + count * 2} 0 R >> >> /Contents ${content} 0 R >>`);
    const stream = pdfPage(data, i, count);
    objects.push(`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}endstream`);
  }
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Count ${count} /Kids [${ids.map((id) => `${id} 0 R`).join(' ')}] >>`;
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  let output = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, i) => {
    offsets.push(new TextEncoder().encode(output).length);
    output += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = new TextEncoder().encode(output).length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => { output += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([output], { type: 'application/pdf' });
}

export function downloadReportPdf(report) {
  save(createReportPdf(report), name(report, 'pdf'));
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let i = 0; i < 8; i++) value = value & 1 ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});

function zip(files) {
  const encode = new TextEncoder();
  const local = [];
  const central = [];
  let offset = 0;
  let centralLength = 0;
  files.forEach(([path, content]) => {
    const filename = encode.encode(path);
    const bytes = encode.encode(content);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = new Uint8Array(30 + filename.length);
    const h = new DataView(header.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, bytes.length, true);
    h.setUint32(22, bytes.length, true);
    h.setUint16(26, filename.length, true);
    header.set(filename, 30);
    local.push(header, bytes);
    const record = new Uint8Array(46 + filename.length);
    const d = new DataView(record.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x0800, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, bytes.length, true);
    d.setUint32(24, bytes.length, true);
    d.setUint16(28, filename.length, true);
    d.setUint32(42, offset, true);
    record.set(filename, 46);
    central.push(record);
    offset += header.length + bytes.length;
    centralLength += record.length;
  });
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, centralLength, true);
  e.setUint32(16, offset, true);
  return new Blob([...local, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const cell = (value, style = 0, formula = '') => ({ value, style, formula });

function worksheet(rows, widths, merges = [], freeze = 0, filter = '') {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const body = rows.map(({ index, values, height = 24 }) => {
    const entries = values.map((entry, i) => {
      if (entry === null || entry === undefined) return '';
      const c = typeof entry === 'object' && 'value' in entry ? entry : cell(entry);
      const ref = `${String.fromCharCode(65 + i)}${index}`;
      if (c.formula) return `<c r="${ref}" s="${c.style}"><f>${xml(c.formula)}</f><v>${number(c.value)}</v></c>`;
      if (typeof c.value === 'number') return `<c r="${ref}" s="${c.style}"><v>${number(c.value)}</v></c>`;
      return `<c r="${ref}" s="${c.style}" t="inlineStr"><is><t>${xml(c.value)}</t></is></c>`;
    }).join('');
    return `<row r="${index}" ht="${height}" customHeight="1">${entries}</row>`;
  }).join('');
  const merged = merges.length ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` : '';
  const panes = freeze ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freeze + 1}" sqref="A${freeze + 1}"/></sheetView></sheetViews>` : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${panes}<cols>${cols}</cols><sheetData>${body}</sheetData>${merged}${filter ? `<autoFilter ref="${filter}"/>` : ''}</worksheet>`;
}

function styles() {
  const fonts = [
    '<font><sz val="11"/><name val="Calibri"/><color rgb="FF183654"/></font>',
    '<font><b/><sz val="18"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>',
    '<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>',
    '<font><b/><sz val="18"/><name val="Calibri"/><color rgb="FF17365B"/></font>'
  ];
  const fills = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF0B2D54"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1672E7"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE9F3FF"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF6F9FE"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE6F7F0"/></patternFill></fill>'
  ];
  const specs = [[0,0,0],[1,2,0],[2,3,0],[0,4,0],[0,5,0],[0,4,2],[0,5,2],[0,4,4],[0,5,4],[0,4,10],[0,5,10],[3,4,4],[3,6,4]];
  const xfs = specs.map(([font, fill, format]) => `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="${format ? 1 : 0}" applyAlignment="1"><alignment vertical="center"/></xf>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${specs.length}">${xfs}</cellXfs></styleSheet>`;
}

export function createReportXlsx(report) {
  const data = prepare(report);
  const overview = [];
  const services = [];
  const payments = [];
  const add = (sheet, index, values, height = 24) => sheet.push({ index, values, height });
  add(overview, 1, [cell('HI TECH DIAGNOSTIC CENTRE', 1)], 38);
  add(overview, 2, [cell('Operational & Financial Management Report', 2)], 28);
  add(overview, 4, [cell(`Period: ${data.period}`, 0)], 25);
  add(overview, 5, [cell(`Generated: ${data.date}`, 0)]);
  add(overview, 6, [cell(data.filters, 0)], 27);
  const titles = ['REGISTRATIONS', 'CONSULTATIONS', 'LAB REQUESTS', 'RADIOLOGY'];
  add(overview, 8, titles.map((title) => cell(title, 2)), 27);
  add(overview, 9, data.totals.map((value) => cell(value, 11)), 42);
  add(overview, 12, [cell('GROSS BILLING (PKR)', 2), null, cell('COLLECTIONS (PKR)', 2)], 27);
  add(overview, 13, [cell(data.gross, 11), null, cell(data.collected, 12)], 42);
  add(overview, 16, [cell('OPERATIONAL METRICS', 2)], 28);
  add(overview, 17, [cell('METRIC', 2), null, cell('VALUE', 2)], 27);
  data.metrics.forEach(([label, value], i) => add(overview, 18 + i, [cell(label, i % 2 ? 4 : 3), null, cell(value, label.includes('(PKR)') ? (i % 2 ? 8 : 7) : (i % 2 ? 6 : 5))], 26));
  add(overview, 29, [cell('Gross billing is not cash collection; waived and refunded payments are excluded from collections.', 0)], 29);
  add(services, 1, [cell('HI TECH DIAGNOSTIC CENTRE', 1)], 38);
  add(services, 2, [cell('Service Billing Detail', 2)], 28);
  add(services, 4, [cell(data.period, 0)]);
  add(services, 5, [cell(data.filters, 0)]);
  add(services, 7, ['SERVICE','DEPARTMENT','COUNT','GROSS BILLED (PKR)','SHARE %'].map((title) => cell(title, 2)), 28);
  data.rows.forEach((row, i) => {
    const index = i + 8;
    const style = i % 2 ? 4 : 3;
    add(services, index, [cell(row.service, style), cell(row.department, style), cell(number(row.count), i % 2 ? 6 : 5), cell(number(row.gross_billed), i % 2 ? 8 : 7), cell(data.gross ? number(row.gross_billed) / data.gross : 0, i % 2 ? 10 : 9, `IFERROR(D${index}/$D$${data.rows.length + 8},0)`)], 25);
  });
  const serviceTotal = 8 + data.rows.length;
  add(services, serviceTotal, [cell('TOTAL', 2), cell('', 2), cell(data.items, 5, `SUM(C8:C${serviceTotal - 1})`), cell(data.gross, 7, `SUM(D8:D${serviceTotal - 1})`), cell(data.gross ? 1 : 0, 9, `SUM(E8:E${serviceTotal - 1})`)], 29);
  add(services, serviceTotal + 2, [cell('Invoice item values before invoice-level discounts; not actual collections.', 0)], 27);
  add(payments, 1, [cell('HI TECH DIAGNOSTIC CENTRE', 1)], 38);
  add(payments, 2, [cell('Recorded Collections by Payment Method', 2)], 28);
  add(payments, 4, [cell(data.period, 0)]);
  add(payments, 5, [cell(data.filters, 0)]);
  add(payments, 7, ['PAYMENT METHOD','TRANSACTIONS','AMOUNT (PKR)','IN COLLECTIONS'].map((title) => cell(title, 2)), 28);
  data.payments.forEach((row, i) => add(payments, i + 8, [cell(methodNames[row.method] || row.method, i % 2 ? 4 : 3), cell(number(row.transaction_count), i % 2 ? 6 : 5), cell(number(row.recorded_amount), i % 2 ? 8 : 7), cell(row.included_in_collections ? 'Yes' : 'No', i % 2 ? 4 : 3)], 25));
  const paymentTotal = 8 + data.payments.length;
  add(payments, paymentTotal, [cell('TOTAL COLLECTIONS', 2), cell('', 2), cell(data.collected, 7, `SUMIF(D8:D${paymentTotal - 1},"Yes",C8:C${paymentTotal - 1})`), cell('', 2)], 29);
  add(payments, paymentTotal + 2, [cell('Refunded and waived payments are excluded from collected amounts.', 0)], 27);
  const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return zip([
    ['[Content_Types].xml', `${decl}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${[1,2,3].map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${decl}<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${decl}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${['Overview','Services','Payments'].map((title,i) => `<sheet name="${title}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${decl}<Relationships xmlns="${rel}">${[1,2,3].map((i) => `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles()],
    ['xl/worksheets/sheet1.xml', worksheet(overview, [45,20,32,25], ['A1:D1','A2:D2','A4:D4','A5:D5','A6:D6','A12:B12','C12:D12','A13:B13','C13:D13','A16:D16','A17:B17','C17:D17','A29:D29', ...data.metrics.map((_,i) => `A${18+i}:B${18+i}`)])],
    ['xl/worksheets/sheet2.xml', worksheet(services, [28,27,15,25,16], ['A1:E1','A2:E2','A4:E4','A5:E5',`A${serviceTotal+2}:E${serviceTotal+2}`], 7, data.rows.length ? `A7:E${serviceTotal-1}` : '')],
    ['xl/worksheets/sheet3.xml', worksheet(payments, [30,21,26,22], ['A1:D1','A2:D2','A4:D4','A5:D5',`A${paymentTotal+2}:D${paymentTotal+2}`], 7, data.payments.length ? `A7:D${paymentTotal-1}` : '')]
  ]);
}

export function downloadReportExcel(report) {
  save(createReportXlsx(report), name(report, 'xlsx'));
}
