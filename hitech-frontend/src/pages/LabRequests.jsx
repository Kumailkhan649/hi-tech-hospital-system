import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Beaker, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, ClipboardList, Clock3, Download, ExternalLink,
  FileText, FlaskConical, Pencil, Plus, Printer, RefreshCw,
  Search, ShieldCheck, TestTubeDiagonal, UserRound, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getLabRequests, getLabRequest, createLabRequest, updateLabRequest,
} from '../api/labRequests.js';
import { uploadPatientDocument } from '../api/patients.js';
import { getInvestigationCatalog } from '../api/investigationCatalog.js';
import axiosClient from '../api/axiosClient.js';
import { printInvestigationSlip } from '../utils/investigationSlip.js';
import { printLabReport } from '../utils/labReportPrint.js';
import './lab-requests-step14.css';
import './lab-requests-step17.css';
import StructuredLabEditor from '../components/StructuredLabEditor.jsx';
import LabDocumentsCenter from '../components/LabDocumentsCenter.jsx';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const STATUS_OPTIONS = [
  ['', 'All Statuses'], ['pending', 'Pending'],
  ['sample_collected', 'Sample Collected'],
  ['processing', 'Processing'], ['completed', 'Completed'],
];
const labelStatus = (value) =>
  STATUS_OPTIONS.find(([status]) => status === value)?.[1] || value || 'Unknown';
const requestCode = (row) => `LAB-${String(row?.id ?? 0).padStart(5, '0')}`;
const patientName = (row) => row?.patient?.full_name || row?.patient?.name || 'Unknown patient';
const doctorName = (row) => row?.doctor?.user?.name || row?.doctor?.name || '—';
const resultOf = (row) => row?.result && typeof row.result === 'object' ? row.result : null;
const resultId = (row) => resultOf(row)?.id;
const hasResult = (row) => !!resultId(row);
const isVerified = (row) => !!(resultOf(row)?.verified_at || row?.status === 'completed');
const fileLink = (row) => {
  const file = resultOf(row)?.report_file || row?.report_file;
  if (typeof file !== 'string') return '';
  return /^(https?:\/\/|\/)/i.test(file) && !file.startsWith('//') ? file : '';
};
function errorText(error) {
  const validation = error?.response?.data?.errors;
  return (
    (validation && Object.values(validation).flat().filter(Boolean).join(' · ')) ||
    error?.response?.data?.message || error?.message || 'Request failed.'
  );
}
function listOf(response) { return Array.isArray(response?.data?.data) ? response.data.data : []; }
function totalOf(response) {
  const total = response?.data?.meta?.total ?? response?.data?.total;
  return total == null ? null : Number(total);
}
function shortDate(value) {
  const date = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '—';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}
function shortTime(value) {
  const d = new Date(value || '');
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-PK', {
    hour: '2-digit', minute: '2-digit',
  });
}
function csvDownload(rows) {
  const headings = ['Request', 'Patient', 'Patient ID', 'Doctor', 'Test', 'Date', 'Status', 'Result'];
  const cell = (value) => {
    let v = String(value ?? '');
    if (/^\s*[=+@-]/.test(v)) v = `'${v}`;
    return `"${v.replace(/"/g, '""')}"`;
  };
  const data = rows.map((row) => [
    requestCode(row), patientName(row), row.patient?.patient_id,
    doctorName(row), row.test_type, row.created_at, labelStatus(row.status),
    resultOf(row)?.result || '',
  ]);
  const csv = '\ufeff' + [headings, ...data].map((r) => r.map(cell).join(',')).join('\r\n');
  const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = 'hitech-lab-requests-current-page.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
function Status({ value }) {
  return <span className={`htl-status htl-status-${value}`}>{labelStatus(value)}</span>;
}
function Modal({ title, subtitle, children, onClose, busy = false }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [busy, onClose]);
  return createPortal(
    <div className="htl-overlay" onMouseDown={(e) => {
      if (e.target === e.currentTarget && !busy) onClose();
    }}>
      <section className="htl-dialog htl17-dialog" role="dialog" aria-modal="true" aria-labelledby="htl17-title">
        <header className="htl-dialog-head">
          <span className="htl-dialog-icon"><FlaskConical size={23} /></span>
          <div><h2 id="htl17-title">{title}</h2><p>{subtitle}</p></div>
          <button type="button" className="htl-x" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>, document.body
  );
}
function PatientDetails({ row }) {
  return <>
    <div className="htl-view-patient">
      <span className="htl-view-patient-icon"><UserRound size={23} /></span>
      <div className="htl-view-patient-info">
        <strong>{patientName(row)}</strong>
        <small>{row.patient?.patient_id || `Patient #${row.patient?.id ?? '—'}`}</small>
        {row.patient?.phone && <small>{row.patient.phone}</small>}
      </div>
      <Status value={row.status} />
    </div>
    <dl className="htl-view-grid htl17-info">
      <dt>Request</dt><dd>{requestCode(row)}</dd>
      <dt>Test</dt><dd>{row.test_type || '—'}</dd>
      <dt>Requested by</dt><dd>{doctorName(row)}</dd>
      <dt>Requested on</dt><dd>{shortDate(row.created_at)} · {shortTime(row.created_at)}</dd>
      <dt>Consultation</dt><dd>{row.consultation_id ? `#${row.consultation_id}` : '—'}</dd>
      {row.patient?.gender && <><dt>Gender</dt><dd>{row.patient.gender}</dd></>}
      {row.patient?.age != null && <><dt>Age</dt><dd>{row.patient.age}</dd></>}
      <dt>Verification</dt><dd>{isVerified(row) ? 'Verified / Final' : 'Not verified'}</dd>
      {resultOf(row)?.verified_by?.name && <><dt>Verified by</dt><dd>{resultOf(row).verified_by.name}</dd></>}
    </dl>
  </>;
}

export default function LabRequests() {
  const { user } = useAuth();
  const role = typeof user?.role === 'object' ? user.role?.slug : user?.role;
  const canCreate = ['super-admin', 'admin', 'manager', 'doctor'].includes(role);
  const canWorkflow = ['super-admin', 'admin', 'manager', 'laboratory_assistant'].includes(role);
  const canVerify = ['super-admin', 'admin', 'manager'].includes(role);
  const canUpload = ['super-admin', 'admin', 'manager'].includes(role);
  const reduced = useReducedMotion();

  const [rows, setRows] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [counts, setCounts] = useState({ total: null, pending: null, processing: null, completed: null });
  const [modal, setModal] = useState('');
  const [modalRow, setModalRow] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [consultationId, setConsultationId] = useState('');
  const [testType, setTestType] = useState('');
  const [catalogTests, setCatalogTests] = useState([]);
  const [catalogHint, setCatalogHint] = useState('');
  const [result, setResult] = useState('');
  const [notes, setNotes] = useState('');
  const [reportFile, setReportFile] = useState(null);

  useEffect(() => {
    if (modal !== 'create') return;

    let active = true;

    async function loadCatalog() {
      try {
        setCatalogHint('');
        const first = await getInvestigationCatalog({ per_page: 100 });
        const pagination = first.data?.catalog;
        const records = [...(pagination?.data || [])];
        const pages = Number(pagination?.last_page || 1);

        for (let page = 2; page <= pages; page++) {
          const response = await getInvestigationCatalog({
            per_page: 100,
            page,
          });
          records.push(...(response.data?.catalog?.data || []));
        }

        if (!active) return;

        const approved = records.filter(
          (item) => item.is_approved && item.test_name_source
        );

        setCatalogTests(approved);
        setCatalogHint(
          approved.length === 0
            ? 'No approved catalog tests yet. Manual entry remains available.'
            : ''
        );
      } catch {
        if (active) {
          setCatalogTests([]);
          setCatalogHint(
            'Catalog is not available yet. Manual entry remains available.'
          );
        }
      }
    }

    loadCatalog();

    return () => {
      active = false;
    };
  }, [modal]);

  const reload = () => setRefreshKey((n) => n + 1);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    getLabRequests({ page, ...(status ? { status } : {}) })
      .then((response) => {
        if (!alive) return;
        const fetched = listOf(response);
        const pages = Math.max(1, Number(response.data?.meta?.last_page ?? response.data?.last_page ?? 1));
        if (page > pages) { setPage(pages); return; }
        setRows(fetched); setLastPage(pages); setTotal(totalOf(response));
        setSelectedId((previous) => fetched.some((r) => String(r.id) === String(previous))
          ? previous : fetched[0]?.id ?? null);
      })
      .catch((e) => { if (alive) { setError(errorText(e)); setRows([]); setSelectedId(null); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [page, status, refreshKey]);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      getLabRequests({ page: 1 }),
      getLabRequests({ page: 1, status: 'pending' }),
      getLabRequests({ page: 1, status: 'processing' }),
      getLabRequests({ page: 1, status: 'completed' }),
    ]).then((responses) => {
      if (!alive) return;
      const values = responses.map((r) => r.status === 'fulfilled' ? totalOf(r.value) : null);
      setCounts({ total: values[0], pending: values[1], processing: values[2], completed: values[3] });
    });
    return () => { alive = false; };
  }, [refreshKey]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      const match = !needle || [
        row.id, requestCode(row), patientName(row), row.patient?.patient_id,
        doctorName(row), row.test_type, labelStatus(row.status),
      ].some((v) => String(v ?? '').toLowerCase().includes(needle));
      return match && (!date || String(row.created_at || '').slice(0, 10) === date);
    });
  }, [rows, search, date]);
  const selected = rows.find((row) => String(row.id) === String(selectedId)) || null;

  const kpis = [
    { title: 'Total Requests', value: counts.total, Icon: ClipboardList, tone: 'blue', detail: 'All recorded requests' },
    { title: 'Pending', value: counts.pending, Icon: Clock3, tone: 'amber', detail: 'Awaiting sample collection' },
    { title: 'Processing', value: counts.processing, Icon: Beaker, tone: 'violet', detail: 'Lab work in progress' },
    { title: 'Completed', value: counts.completed, Icon: CheckCircle2, tone: 'green', detail: 'Verified and finalized' },
  ];

  function openCreate() {
    setModalRow(null); setFormError(''); setConsultationId(''); setTestType(''); setModal('create');
  }
  async function openRecord(row, mode) {
    setSelectedId(row.id); setModalRow(row); setModal(mode); setModalLoading(true);
    setFormError(''); setReportFile(null);
    setResult(resultOf(row)?.result || ''); setNotes(resultOf(row)?.notes || '');
    try {
      const response = await getLabRequest(row.id);
      const fresh = response.data?.data || response.data;
      if (!fresh?.id) throw new Error('Request data is not available.');
      setModalRow(fresh);
      setResult(resultOf(fresh)?.result || ''); setNotes(resultOf(fresh)?.notes || '');
    } catch (e) { setFormError(errorText(e)); }
    finally { setModalLoading(false); }
  }
  function canEdit(row) {
    return canWorkflow && row && (role === 'super-admin' || !isVerified(row)) &&
      (hasResult(row) || row.status === 'processing');
  }
                                                      
function canUpdate(row) {
  return canEdit(row) || !!(
    canWorkflow &&
    row &&
    !isVerified(row) &&
    ['pending', 'sample_collected'].includes(row.status)
  );
}

                                                       
                                                      
function openUpdate(row) {
  openRecord(row, canEdit(row) ? 'result' : 'view');
}
  function printSlip(row) {
    if (!row) return;
    setSelectedId(row.id);
    printInvestigationSlip({ kind: 'lab', id: row.id });
  }
  function printReport(row) {
    if (!row || !hasResult(row)) return;
    setSelectedId(row.id);
    printLabReport({ id: row.id });
  }
  async function createRequest(e) {
    e.preventDefault();
    if (!canCreate || saving) return;
    setSaving(true); setFormError('');
    try {
      await createLabRequest({ consultation_id: Number(consultationId), test_type: testType.trim() });
      setModal(''); setNotice('Lab request created in Pending status.');
      setPage(1); setStatus(''); setDate(''); setSearch(''); reload();
    } catch (e) { setFormError(errorText(e)); }
    finally { setSaving(false); }
  }
  async function advance(row) {
    if (!row || !canWorkflow || actionBusy) return;
    const next = row.status === 'pending' ? 'sample_collected'
      : row.status === 'sample_collected' ? 'processing' : null;
    if (!next || !await requestSiteConfirm(`Change ${requestCode(row)} to ${labelStatus(next)}?`)) return;
    setActionBusy(true); setError('');
    try {
      await updateLabRequest(row.id, { status: next });
      setNotice(`${requestCode(row)} marked ${labelStatus(next)}.`);
      if (modalRow?.id === row.id) setModalRow({ ...modalRow, status: next });
      reload();
    } catch (e) { setError(errorText(e)); }
    finally { setActionBusy(false); }
  }
  async function saveResult(e) {
    e.preventDefault();
    if (!modalRow || !canEdit(modalRow) || saving || modalLoading) return;
    const content = result.trim();
    if (!content) { setFormError('Enter the actual lab findings.'); return; }
    setSaving(true); setFormError('');
    try {
      let reportUrl = fileLink(modalRow) || null;
      if (reportFile && canUpload) {
        const fd = new FormData();
        fd.append('title', `Lab Report - ${modalRow.test_type || requestCode(modalRow)}`);
        fd.append('file', reportFile);
        const uploaded = await uploadPatientDocument(modalRow.patient.id, fd);
        reportUrl = uploaded.data?.data?.file_url ?? uploaded.data?.file_url;
        if (!reportUrl) throw new Error('Report uploaded but its URL was not returned.');
      }
      const body = { result: content, notes: notes.trim() || null,
        ...(reportUrl ? { report_file: reportUrl } : {}) };
      if (hasResult(modalRow)) {
        await axiosClient.put(`/lab-results/${resultId(modalRow)}`, body);
      } else {
        await axiosClient.post(`/lab-requests/${modalRow.id}/result`, {
          lab_request_id: modalRow.id, ...body,
        });
      }
      setModal(''); setModalRow(null);
      setNotice('Lab findings saved. Only an authorized verifier can finalize the report.');
      reload();
    } catch (err) { setFormError(errorText(err)); }
    finally { setSaving(false); }
  }
  async function verify(row) {
    if (!canVerify || !resultId(row) || isVerified(row) || actionBusy) return;
    if (!await requestSiteConfirm(`Verify and finalize ${requestCode(row)}? This marks it Completed.`)) return;
    setActionBusy(true); setError('');
    try {
      await axiosClient.post(`/lab-results/${resultId(row)}/verify`);
      setNotice(`${requestCode(row)} verified and completed.`);
      if (modalRow?.id === row.id) setModal('');
      reload();
    } catch (e) { setError(errorText(e)); }
    finally { setActionBusy(false); }
  }
  function closeModal() { if (!saving) { setModal(''); setModalRow(null); setFormError(''); } }

  return <div className="htl-page htl17-page">
    <section className="htl-hero">
      <div className="htl-hero-text">
        <nav className="htl-breadcrumb"><Link to="/dashboard">Dashboard</Link><ChevronRight size={15} /><strong>Lab Requests</strong></nav>
        <h1>Lab Requests</h1>
        <p>Track laboratory tests, enter clinical results and print professional reports.</p>
      </div>

    </section>

    <section className="htl-kpis">
      {kpis.map(({ title, value, Icon, tone, detail }) =>
        <motion.article key={title} className={`htl-kpi htl-${tone}`} whileHover={reduced ? undefined : { y: -3 }}>
          <div className="htl-kpi-icon"><Icon size={23} /></div>
          <div><small>{title}</small><strong>{value == null ? '—' : value}</strong><span>{detail}</span></div>
          <div className="htl-bars" aria-hidden="true"><i /><i /><i /></div>
        </motion.article>
      )}
    </section>

    <section className="htl-toolbar">
      <label className="htl-search"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Search patient, doctor, request # or test..." aria-label="Search lab requests" /></label>
      <label className="htl-date"><CalendarDays size={16} /><input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" /></label>
      <select value={status} aria-label="Status" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
        {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button className="htl-reset" type="button" onClick={() => { setSearch(''); setStatus(''); setDate(''); setPage(1); }}>
        <RefreshCw size={15} />Reset
      </button>
      {canCreate && <button className="htl-primary" type="button" onClick={openCreate}><Plus size={16} />New Lab Request</button>}
    </section>

    {notice && <div className="htl-success" role="status"><CheckCircle2 size={17} />{notice}
      <button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
    {error && <div className="htl-error" role="alert">{error}
      <button type="button" onClick={reload}><RefreshCw size={15} />Retry</button></div>}

    <div className="htl-workspace">
      <section className="htl-list-panel">
        <div className="htl-panel-heading">
          <div><h2><FlaskConical size={19} />Lab Requests List <span>({total ?? '—'})</span></h2>
            <p>Patient-wise investigation requests and technician actions</p></div>
          <div className="htl-heading-actions">
            <button type="button" disabled={!visible.length} onClick={() => csvDownload(visible)}><Download size={16} />Export CSV</button>
            <button type="button" disabled={loading} onClick={reload} title="Refresh"><RefreshCw size={16} /></button>
          </div>
        </div>
        <div className="htl-table-scroll">
          <table className="htl-table">
            <thead><tr><th>#</th><th>Request</th><th>Patient</th><th>Test</th><th>Requested</th><th>Doctor</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8} className="htl-empty">Loading laboratory requests...</td></tr>
                : !visible.length ? <tr><td colSpan={8} className="htl-empty">No requests match these filters.</td></tr>
                 : visible.map((row) => (
  <tr
    key={row.id}
    className={`htl17-clickable-row ${
      String(selectedId) === String(row.id)
        ? 'is-selected'
        : ''
    }`}
    onClick={() => openRecord(row, 'view')}
  >
    <td className="htl-row-id">
      #{row.id}
    </td>

    <td>
      <button
        type="button"
        className="htl-request-link"
        title="View full lab request"
        onClick={(event) => {
          event.stopPropagation();
          openRecord(row, 'view');
        }}
      >
        {requestCode(row)}
      </button>
    </td>

    <td>
      <strong>{patientName(row)}</strong>
      <small>{row.patient?.patient_id || ''}</small>
    </td>

    <td title={row.test_type}>
      {row.test_type || '—'}
    </td>

    <td>
      {shortDate(row.created_at)}
    </td>

    <td>
      {doctorName(row)}
    </td>

    <td>
      <Status value={row.status} />
    </td>

    <td>
      <div className="htl17-row-actions">

        {canUpdate(row) && (
          <button
            type="button"
            className="htl17-icon htl17-edit"
            title={
              canEdit(row)
                ? 'Fill or edit lab result'
                : 'Update lab request status'
            }
            aria-label={`Update ${requestCode(row)}`}
            onClick={(event) => {
              event.stopPropagation();
              openUpdate(row);
            }}
          >
            <Pencil size={16} />
          </button>
        )}


      </div>
    </td>
  </tr>
))}
            </tbody>
          </table>
        </div>
        <footer className="htl-pagination">
          <span>{visible.length} shown on page {page} · {total == null ? 'Total unavailable' : `${total} total`}</span>
          <div>
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <strong>Page {page} / {lastPage}</strong>
            <button type="button" disabled={page >= lastPage || loading} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        </footer>
      </section>

      <aside className="htl-detail-panel">
        <div className="htl-detail-title"><h2>Lab Request Details</h2>{selected && <Status value={selected.status} />}</div>
        {!selected ? <div className="htl-no-detail"><TestTubeDiagonal size={30} /><p>Select a request to view its details.</p></div> : <>
          <div className="htl-patient-summary"><span><UserRound size={25} /></span><div>
            <strong>{patientName(selected)}</strong>
            <small>{selected.patient?.patient_id || `Patient #${selected.patient?.id ?? '—'}`}</small>
            {selected.patient?.phone && <small>{selected.patient.phone}</small>}
          </div></div>
          <dl className="htl-detail-grid">
            <dt>Request</dt><dd>{requestCode(selected)}</dd>
            <dt>Requested</dt><dd>{shortDate(selected.created_at)} · {shortTime(selected.created_at)}</dd>
            <dt>Doctor</dt><dd>{doctorName(selected)}</dd>
            <dt>Consultation</dt><dd>{selected.consultation_id ? `#${selected.consultation_id}` : '—'}</dd>
            <dt>Test</dt><dd>{selected.test_type || '—'}</dd>
            <dt>Status</dt><dd><Status value={selected.status} /></dd>
          </dl>
          <div className="htl-result-head"><h3><FileText size={17} />Result / Report</h3></div>
          <div className="htl-result-body">
            {resultOf(selected)?.result
              ? <p className="htl17-result-text">{resultOf(selected).result}</p>
              : <p className="htl-muted">No findings recorded yet.</p>}
            {resultOf(selected)?.notes && <p className="htl17-notes">Notes: {resultOf(selected).notes}</p>}
            {fileLink(selected) ? <a className="htl-file-link" href={fileLink(selected)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />View attached report</a>
              : <small>No report attached</small>}
          </div>
          <div className="htl-detail-actions htl17-detail-actions">

            {canWorkflow && ['pending', 'sample_collected'].includes(selected.status) && <button type="button" className="htl-primary"
              disabled={actionBusy} onClick={() => advance(selected)}><ArrowRight size={15} />{selected.status === 'pending' ? 'Mark Sample Collected' : 'Start Processing'}</button>}
            {canEdit(selected) && <button type="button" className="htl-primary" onClick={() => openRecord(selected, 'result')}>
              {hasResult(selected) ? <Pencil size={15} /> : <Plus size={15} />}{hasResult(selected) ? 'Edit Lab Result' : 'Fill Lab Result'}</button>}
            {canVerify && hasResult(selected) && !isVerified(selected) && <button type="button" className="htl-primary"
              disabled={actionBusy} onClick={() => verify(selected)}><ShieldCheck size={15} />Verify & Complete</button>}
            {selected.status === 'completed' && <p className="htl-complete-note"><CheckCircle2 size={16} />Result verified and finalized.</p>}
          </div>
          <p className="htl-panel-footnote">Completion requires result verification. Unverified findings must be printed as drafts.</p>
        </>}
      </aside>
    </div>

    {modal === 'view' && modalRow && <Modal title={`Lab Request — ${requestCode(modalRow)}`} subtitle="Patient, test and saved laboratory findings" onClose={closeModal}>
      <div className="htl-view-body">
        {modalLoading && <p className="htl-modal-hint">Loading latest details...</p>}
        {formError && <p className="htl-error" role="alert">{formError}</p>}
        <PatientDetails row={modalRow} />
        <h3 className="htl-view-heading"><FileText size={17} />Lab Findings</h3>
        <div className="htl-view-result">
          {!modalLoading && !formError && (
  <LabDocumentsCenter
    key={modalRow.id}
    row={modalRow}
    onPrintSlip={() => printSlip(modalRow)}
    onPrintReport={() => printReport(modalRow)}
    canAccessBilling={[
      'super-admin',
      'admin',
      'manager',
      'cashier',
    ].includes(role)}
  />
)}
          {resultOf(modalRow)?.result ? <p className="htl17-result-text">{resultOf(modalRow).result}</p>
            : <p className="htl-muted">No result has been recorded.</p>}
          {resultOf(modalRow)?.notes && <p className="htl17-notes">Technician notes: {resultOf(modalRow).notes}</p>}
          {fileLink(modalRow) && <a className="htl-file-link" href={fileLink(modalRow)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />Attached Report</a>}
        </div>
      </div>
      <footer className="htl-dialog-footer htl17-footer">
        <button type="button" className="htl-secondary" onClick={closeModal}>Close</button>
        {canWorkflow &&
  !modalLoading &&
  !formError &&
  ['pending', 'sample_collected'].includes(modalRow.status) && (
    <button
      type="button"
      className="htl-primary"
      disabled={actionBusy}
      onClick={() => advance(modalRow)}
    >
      <ArrowRight size={15} />

      {modalRow.status === 'pending'
        ? 'Mark Sample Collected'
        : 'Start Processing'}
    </button>
  )}
        {canEdit(modalRow) && !modalLoading && !formError && <button type="button" className="htl-primary" onClick={() => { setFormError(''); setModal('result'); }}><Pencil size={15} />{hasResult(modalRow) ? 'Edit Result' : 'Fill Result'}</button>}

      </footer>
    </Modal>}

    {modal === 'create' && <Modal title="New Lab Request" subtitle="Create an investigation for an existing consultation" onClose={closeModal} busy={saving}>
      <form onSubmit={createRequest}>
        <div className="htl-dialog-body">
          <label>Consultation ID *<input required type="number" min="1" step="1" value={consultationId} onChange={(e) => setConsultationId(e.target.value)} placeholder="e.g. 12" /></label>
          <label>Test Type *<input list="htl-approved-investigation-tests" required maxLength={255} value={testType} onChange={(e) => setTestType(e.target.value)} placeholder="e.g. Complete Blood Count (CBC)" /></label>
          <datalist id="htl-approved-investigation-tests">
            {catalogTests.map((item) => (
              <option
                key={item.id}
                value={item.test_name_source}
              />
            ))}
          </datalist>
          {catalogHint && (
            <p className="htl-modal-hint">{catalogHint}</p>
          )}
          <p className="htl-modal-hint">Use a valid Consultation ID. The backend prevents duplicate active tests.</p>
          {formError && <p className="htl-error" role="alert">{formError}</p>}
        </div>
        <footer className="htl-dialog-footer"><button type="button" className="htl-secondary" disabled={saving} onClick={closeModal}>Cancel</button>
          <button type="submit" className="htl-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Request'}</button></footer>
      </form>
    </Modal>}

  {modal === 'result' && modalRow && (
  <Modal
    title={`${
      resultId(modalRow)
        ? 'Edit'
        : 'Fill'
    } Lab Result — ${requestCode(modalRow)}`}
    subtitle="Laboratory technician worksheet · parameter-wise or legacy result entry"
    onClose={closeModal}
    busy={saving}
  >
    {modalLoading ? (
      <div className="htl-dialog-body">
        <p>Loading latest saved result...</p>
      </div>
    ) : formError ? (
      <div className="htl-dialog-body">
        <p
          className="htl-error"
          role="alert"
        >
          {formError}
        </p>

        <button
          type="button"
          className="htl-secondary"
          onClick={closeModal}
        >
          Close
        </button>
      </div>
    ) : (
      <StructuredLabEditor
        key={`${modalRow.id}-${
          resultId(modalRow) || 'new'
        }`}
        row={modalRow}
        canEdit={canEdit(modalRow)}
        canUpload={canUpload}
        onCancel={closeModal}
        onBusyChange={setSaving}
        onSaved={() => {
          setModal('');
          setModalRow(null);

          setNotice(
            'Lab findings saved. Final approval still requires authorized verification.'
          );

          reload();
        }}
      />
    )}
  </Modal>
)}
  </div>;
}