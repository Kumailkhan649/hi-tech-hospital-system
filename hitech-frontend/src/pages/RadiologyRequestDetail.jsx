import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { printInvestigationSlip } from '../utils/investigationSlip.js';

import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  FileImage,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Printer,
  RefreshCw,
  ScanLine,
  Save,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';

import {
  getRadiologyRequest,
  updateRadiologyRequest,
  uploadRadiologyImages,
} from '../api/radiologyRequests.js';

import { getUsersByRole } from '../api/users.js';
import axiosClient from '../api/axiosClient.js';
import { useAuth } from '../context/AuthContext.jsx';

import './radiology-detail-step15.css';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const WORKFLOW = [
  { value: 'pending', label: 'Pending' },
  { value: 'scan_in_progress', label: 'Scan in Progress' },
  { value: 'report_pending', label: 'Report Pending' },
  { value: 'completed', label: 'Completed' },
];

const SCANS = {
  xray: 'X-Ray',
  ct_scan: 'CT Scan',
  mri: 'MRI',
  ultrasound: 'Ultrasound',
  echo: 'Echo',
  other: 'Other',
};

const nameOf = (value) =>
  WORKFLOW.find((s) => s.value === value)?.label ||
  value ||
  'Unknown';

const initialOf = (value) =>
  String(value || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() || '')
    .join('');

const patientName = (r) =>
  r?.patient?.full_name ||
  r?.patient?.name ||
  'Patient not available';

const doctorName = (r) =>
  r?.doctor?.user?.name ||
  r?.doctor?.name ||
  '—';

function errorOf(error) {
  const errors = error?.response?.data?.errors;

  return (
    (errors &&
      Object.values(errors)
        .flat()
        .filter(Boolean)
        .join(' · ')) ||
    error?.response?.data?.message ||
    error?.message ||
    'Request failed.'
  );
}

function dateOf(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function fileUrl(file) {
  const backendBase =
    axiosClient.defaults.baseURL ||
    'http://127.0.0.1:8000/api';

  const backendOrigin = new URL(
    backendBase,
    window.location.origin
  ).origin;

  let storedPath = String(
    file?.file_path || ''
  ).trim();

  if (!storedPath) {
    const provided = String(
      file?.file_url || file?.url || ''
    ).trim();

    if (!provided) return '';

    try {
      const parsed = new URL(
        provided,
        backendOrigin
      );

      const marker = '/storage/';
      const position =
        parsed.pathname.indexOf(marker);

      if (position === -1) {
        return parsed.href;
      }

      storedPath = parsed.pathname.slice(
        position + marker.length
      );
    } catch {
      return '';
    }
  }

  storedPath = storedPath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^storage\//i, '');

  if (!storedPath) return '';

  return `${backendOrigin}/storage/${storedPath}`;
}

function InfoLine({ label, value }) {
  return (
    <div className="hrd-info-line">
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
    </div>
  );
}

async function allUsersByRole(role) {
  const first = await getUsersByRole(role);
  const data = first.data;

  const users = Array.isArray(data?.data)
    ? [...data.data]
    : Array.isArray(data)
      ? [...data]
      : [];

  const pages = Math.min(
    100,
    Math.max(
      1,
      Number(
        data?.meta?.last_page ||
        data?.last_page ||
        1
      )
    )
  );

  for (let page = 2; page <= pages; page += 1) {
    const res = await axiosClient.get('/users', {
      params: { role, page },
    });

    if (Array.isArray(res.data?.data)) {
      users.push(...res.data.data);
    }
  }

  return users;
}

export default function RadiologyRequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const role =
    typeof user?.role === 'object'
      ? user.role?.slug
      : user?.role;

  const canAdmin = [
    'super-admin',
    'admin',
    'manager',
  ].includes(role);

  const canTech =
    role === 'radiology_technician';

  const canRadiologist =
    role === 'radiologist';

  const canUpdate =
    canAdmin ||
    canTech ||
    canRadiologist;

  const canUpload = [
    'super-admin',
    'admin',
    'manager',
    'doctor',
    'radiology_technician',
    'radiologist',
  ].includes(role);

  const reduced = useReducedMotion();
  const fileInputRef = useRef(null);

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const [status, setStatus] = useState('pending');
  const [report, setReport] = useState('');
  const [saving, setSaving] = useState(false);

  const [staffLoading, setStaffLoading] =
    useState(false);

  const [staffSaving, setStaffSaving] =
    useState(false);

  const [technicians, setTechnicians] =
    useState([]);

  const [radiologists, setRadiologists] =
    useState([]);

  const [technicianId, setTechnicianId] =
    useState('');

  const [radiologistId, setRadiologistId] =
    useState('');

  const reload = () =>
    setRefreshKey((n) => n + 1);

  const load = useCallback(async () => {
    const response = await getRadiologyRequest(id);

    const data =
      response.data?.data || response.data;

    setRecord(data);
    setStatus(data?.status || 'pending');
    setReport(data?.report || '');

    setTechnicianId(
      String(
        data?.technician?.id ||
        data?.technician_id ||
        ''
      )
    );

    setRadiologistId(
      String(
        data?.radiologist?.id ||
        data?.radiologist_id ||
        ''
      )
    );

    return data;
  }, [id]);

                    

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');

    getRadiologyRequest(id)
      .then((res) => {
        if (!active) return;

        const data =
          res.data?.data || res.data;

        setRecord(data);
        setStatus(data?.status || 'pending');
        setReport(data?.report || '');

        setTechnicianId(
          String(
            data?.technician?.id ||
            data?.technician_id ||
            ''
          )
        );

        setRadiologistId(
          String(
            data?.radiologist?.id ||
            data?.radiologist_id ||
            ''
          )
        );
      })
      .catch((err) => {
        if (active) setError(errorOf(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, refreshKey]);

                  

  useEffect(() => {
    if (!canAdmin) return;

    let active = true;

    setStaffLoading(true);

    Promise.allSettled([
      allUsersByRole('radiology_technician'),
      allUsersByRole('radiologist'),
    ])
      .then((items) => {
        if (!active) return;

        if (items[0].status === 'fulfilled') {
          setTechnicians(items[0].value);
        }

        if (items[1].status === 'fulfilled') {
          setRadiologists(items[1].value);
        }
      })
      .finally(() => {
        if (active) setStaffLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canAdmin]);

  const activeIndex = WORKFLOW.findIndex(
    (item) => item.value === record?.status
  );

  const images = Array.isArray(record?.images)
    ? record.images
    : [];

  const completed =
    record?.status === 'completed';

                      

  function chooseFiles(event) {
    const next = Array.from(
      event.target.files || []
    );

    if (next.length > 20) {
      setError('Select at most 20 files per upload.');
      return;
    }

    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];

    if (
      next.some(
        (file) =>
          !validTypes.includes(file.type) ||
          file.size > 10 * 1024 * 1024
      )
    ) {
      setFiles([]);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      setError(
        'Only JPG, PNG, WEBP and PDF files up to 10MB each are allowed.'
      );

      return;
    }

    setError('');
    setFiles(next);
  }

                    

  async function uploadFiles() {
    if (!files.length || uploading || completed) {
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      const data = new FormData();

      files.forEach((file) => {
        data.append('images[]', file);
      });

      await uploadRadiologyImages(id, data);

      setFiles([]);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      await load();

      setSuccess(
        'Radiology files uploaded successfully.'
      );
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setUploading(false);
    }
  }

                   

  async function deleteFile(file) {
    if (!canAdmin || deleting !== null) {
      return;
    }

    if (
      !await requestSiteConfirm(
        'Permanently delete this radiology attachment?'
      )
    ) {
      return;
    }

    setDeleting(file.id);
    setError('');
    setSuccess('');

    try {
      await axiosClient.delete(
        `/radiology-images/${file.id}`
      );

      await load();

      setSuccess(
        'Radiology attachment deleted.'
      );
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setDeleting(null);
    }
  }

                              

  function choices() {
    if (canAdmin) {
      return WORKFLOW;
    }

    if (canTech) {
      if (record?.status === 'pending') {
        return WORKFLOW.filter(
          (item) =>
            [
              'pending',
              'scan_in_progress',
            ].includes(item.value)
        );
      }

      if (
        record?.status ===
        'scan_in_progress'
      ) {
        return WORKFLOW.filter(
          (item) =>
            [
              'scan_in_progress',
              'report_pending',
            ].includes(item.value)
        );
      }
    }

    if (
      canRadiologist &&
      record?.status === 'report_pending'
    ) {
      return WORKFLOW.filter(
        (item) =>
          [
            'report_pending',
            'completed',
          ].includes(item.value)
      );
    }

    return WORKFLOW.filter(
      (item) => item.value === record?.status
    );
  }

                              

  async function saveUpdate(event) {
    event.preventDefault();

    if (!canUpdate || !record || saving) {
      return;
    }

    if (
      !canAdmin &&
      status === record.status
    ) {
      setError(
        'Please choose the next permitted status.'
      );
      return;
    }

    if (
      status === 'completed' &&
      !report.trim()
    ) {
      setError(
        'A radiology report is required before completing this request.'
      );
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await updateRadiologyRequest(id, {
        status,

        ...(canAdmin || canRadiologist
          ? { report }
          : {}),
      });

      await load();

      setSuccess(
        'Radiology request updated successfully.'
      );
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setSaving(false);
    }
  }

                    

  async function saveStaff(event) {
    event.preventDefault();

    if (!canAdmin || !record || staffSaving) {
      return;
    }

    setStaffSaving(true);
    setError('');
    setSuccess('');

    try {
      await updateRadiologyRequest(id, {
        status: record.status,
        report: record.report || '',

        technician_id: technicianId
          ? Number(technicianId)
          : null,

        radiologist_id: radiologistId
          ? Number(radiologistId)
          : null,
      });

      await load();

      setSuccess(
        'Radiology staff assignment saved.'
      );
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setStaffSaving(false);
    }
  }

                       

  if (loading && !record) {
    return (
      <div className="hrd-load">
        <LoaderCircle
          className="hrd-spin"
          size={27}
        />

        Loading radiology request...
      </div>
    );
  }

  if (!record) {
    return (
      <div className="hrd-load">
        <p>
          {error ||
            'Radiology request not found.'}
        </p>

        <Link
          to="/radiology-requests"
          className="hrd-btn hrd-btn-outline"
        >
          <ArrowLeft size={16} />
          Back to Requests
        </Link>
      </div>
    );
  }

            

  return (
    <div className="hrd-page">

      {          }

      <section className="hrd-hero">
        <div className="hrd-crumb">
          <Link to="/radiology-requests">
            Radiology Requests
          </Link>

          <span>›</span>

          <strong>
            Request #{record.id}
          </strong>
        </div>

        <div className="hrd-hero-main">
          <div>
            <span className="hrd-eyebrow">
              <ScanLine size={14} />
              Imaging Request Overview
            </span>

            <h1>
              Radiology Request{' '}
              <span>#{record.id}</span>
            </h1>

            <p>
              Manage scan details, uploaded images,
              assigned staff and reports.
            </p>
          </div>

          <div className="hrd-hero-buttons">
            <button
  type="button"
  className="hrd-btn hrd-btn-outline"
  onClick={() =>
    printInvestigationSlip({
      kind: 'radiology',
      id: record.id,
    })
  }
>
  <Printer size={16} />
  Print Scan Slip
</button>
            <button
              type="button"
              onClick={reload}
              className="hrd-btn hrd-btn-outline"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <Link
              to={`/radiology-requests/${record.id}/print`}
              className="hrd-btn hrd-btn-primary"
            >
              <Printer size={16} />
              Print Report
            </Link>

            <Link
              to="/radiology-requests"
              className="hrd-btn hrd-btn-outline"
            >
              <ArrowLeft size={16} />
              Back
            </Link>
          </div>
        </div>
      </section>

      {            }

      {error && (
        <div
          className="hrd-alert hrd-alert-error"
          role="alert"
        >
          <XCircle size={17} />

          {error}

          <button
            type="button"
            onClick={() => setError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div
          className="hrd-alert hrd-alert-success"
          role="status"
        >
          <CheckCircle2 size={17} />

          {success}

          <button
            type="button"
            onClick={() => setSuccess('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {              }

      <section
        className="hrd-progress"
        aria-label="Request progress"
      >
        {WORKFLOW.map((step, index) => {
          const passed =
            activeIndex >= index;

          return (
            <div
              key={step.value}
              className={[
                'hrd-stage',
                passed
                  ? 'hrd-stage-passed'
                  : '',
                record.status === step.value
                  ? 'hrd-stage-current'
                  : '',
              ].join(' ')}
            >
              <span className="hrd-stage-dot">
                {passed && index < activeIndex
                  ? <CheckCircle2 size={19} />
                  : index + 1}
              </span>

              <span>{step.label}</span>
            </div>
          );
        })}
      </section>

      {                   }

      <section className="hrd-summary">
        <motion.article
          whileHover={
            reduced
              ? undefined
              : { y: -2 }
          }
          className="hrd-card hrd-summary-card"
        >
          <header>
            <span className="hrd-round-icon">
              <UserRound size={21} />
            </span>

            <div>
              <h2>Patient Information</h2>
              <p>
                Associated patient and physician
              </p>
            </div>
          </header>

          <div className="hrd-patient">
            <span>
              {initialOf(patientName(record))}
            </span>

            <div>
              <strong>
                {patientName(record)}
              </strong>

              <small>
                {record.patient?.patient_id ||
                  `Patient #${
                    record.patient?.id || '—'
                  }`}
              </small>
            </div>
          </div>

          <InfoLine
            label="Doctor"
            value={doctorName(record)}
          />

          <InfoLine
            label="Phone"
            value={
              record.patient?.phone || '—'
            }
          />

          <InfoLine
            label="Scan Type"
            value={
              SCANS[record.scan_type] ||
              record.scan_type ||
              '—'
            }
          />
        </motion.article>

        <motion.article
          whileHover={
            reduced
              ? undefined
              : { y: -2 }
          }
          className="hrd-card hrd-summary-card"
        >
          <header>
            <span className="hrd-round-icon purple">
              <Activity size={21} />
            </span>

            <div>
              <h2>Request Status</h2>
              <p>
                Workflow and assignment
              </p>
            </div>
          </header>

          <div className="hrd-card-body">
            <InfoLine
              label="Status"
              value={
                <span
                  className={`hrd-status hrd-${record.status}`}
                >
                  {nameOf(record.status)}
                </span>
              }
            />

            <InfoLine
              label="Created"
              value={dateOf(record.created_at)}
            />

            <InfoLine
              label="Technician"
              value={
                record.technician?.name ||
                'Not assigned'
              }
            />

            <InfoLine
              label="Radiologist"
              value={
                record.radiologist?.name ||
                'Not assigned'
              }
            />

            <InfoLine
              label="Consultation"
              value={
                record.consultation_id
                  ? `#${record.consultation_id}`
                  : '—'
              }
            />
          </div>
        </motion.article>
      </section>

      {                  }

      <div className="hrd-columns">

        {                  }

        <main className="hrd-left">

          {            }

          <section className="hrd-card">
            <header>
              <span className="hrd-round-icon green">
                <UploadCloud size={21} />
              </span>

              <div>
                <h2>
                  Upload Radiology Images
                </h2>

                <p>
                  Attach scan images or radiology PDF files
                </p>
              </div>

              <span className="hrd-card-meta">
                {images.length} stored
              </span>
            </header>

            <div className="hrd-card-body">
              {canUpload && !completed ? (
                <>
                  <label className="hrd-upload-box">
                    <UploadCloud size={27} />

                    <strong>
                      Choose files to upload
                    </strong>

                    <small>
                      JPG, PNG, WEBP or PDF ·
                      Up to 10 MB each · Max 20
                    </small>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      multiple
                      onChange={chooseFiles}
                      disabled={uploading}
                    />
                  </label>

                  {files.length > 0 && (
                    <div className="hrd-files-selected">
                      {files.map((file, index) => (
                        <span
                          key={`${file.name}-${index}`}
                        >
                          {file.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="hrd-btn hrd-btn-primary"
                    disabled={
                      uploading || !files.length
                    }
                    onClick={uploadFiles}
                  >
                    <UploadCloud size={16} />

                    {uploading
                      ? 'Uploading...'
                      : `Upload ${
                          files.length || ''
                        } File${
                          files.length === 1
                            ? ''
                            : 's'
                        }`}
                  </button>
                </>
              ) : (
                <p className="hrd-empty">
                  {completed
                    ? 'This request is completed. New file uploads are locked by the backend.'
                    : 'You do not have permission to upload files.'}
                </p>
              )}
            </div>
          </section>

          {                     }

          <section className="hrd-card">
            <header>
              <span className="hrd-round-icon">
                <ImageIcon size={20} />
              </span>

              <div>
                <h2>Radiology Files</h2>
                <p>
                  All attached clinical images and documents
                </p>
              </div>

              <span className="hrd-card-meta">
                {images.length} attachments
              </span>
            </header>

            <div className="hrd-card-body">
              {images.length ? (
                <div className="hrd-images">
                  {images.map((file) => {
                    const href = fileUrl(file);

                    const isImage =
                      /^image\//.test(
                        file.file_type || ''
                      );

                    return (
                      <article
                        key={file.id}
                        className="hrd-file-tile"
                      >
                        <div className="hrd-file-preview">
                          {isImage && href ? (
                            <img
                              src={href}
                              alt={`Radiology attachment ${file.id}`}
                            />
                          ) : (
                            <FileText size={42} />
                          )}
                        </div>

                        <div className="hrd-file-meta">
                          <strong>
                            Attachment #{file.id}
                          </strong>

                          <small>
                            {file.file_type || 'File'}
                          </small>
                        </div>

                        <div className="hrd-file-actions">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hrd-btn hrd-btn-outline"
                            >
                              View File
                            </a>
                          ) : (
                            <span className="hrd-empty">
                              URL unavailable
                            </span>
                          )}

                          {canAdmin && (
                            <button
                              type="button"
                              title="Delete attachment"
                              className="hrd-icon-button danger"
                              disabled={
                                deleting !== null
                              }
                              onClick={() =>
                                deleteFile(file)
                              }
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="hrd-blank">
                  <FileImage size={27} />

                  <strong>
                    No radiology files uploaded yet
                  </strong>

                  <p>
                    New images and reports will appear
                    here after upload.
                  </p>
                </div>
              )}
            </div>
          </section>

          {            }

          <section className="hrd-card">
            <header>
              <span className="hrd-round-icon orange">
                <FileText size={20} />
              </span>

              <div>
                <h2>Radiologist Report</h2>
                <p>
                  Recorded diagnostic findings
                </p>
              </div>
            </header>

            <div className="hrd-card-body">
              <div className="hrd-report-text">
                {record.report ||
                  'No radiology report available yet.'}
              </div>
            </div>
          </section>
        </main>

        {                   }

        <aside className="hrd-right">

          {                      }

          {canAdmin && (
            <section className="hrd-card">
              <header>
                <span className="hrd-round-icon">
                  <Users size={20} />
                </span>

                <div>
                  <h2>
                    Assign Radiology Staff
                  </h2>

                  <p>
                    Technician and radiologist
                  </p>
                </div>
              </header>

              <form
                className="hrd-card-body hrd-form"
                onSubmit={saveStaff}
              >
                <label>
                  Radiology Technician

                  <select
                    value={technicianId}
                    onChange={(e) =>
                      setTechnicianId(
                        e.target.value
                      )
                    }
                    disabled={
                      staffSaving ||
                      staffLoading
                    }
                  >
                    <option value="">
                      Not assigned
                    </option>

                    {technicians.map((u) => (
                      <option
                        key={u.id}
                        value={u.id}
                      >
                        {u.name}
                        {u.email
                          ? ` · ${u.email}`
                          : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Radiologist

                  <select
                    value={radiologistId}
                    onChange={(e) =>
                      setRadiologistId(
                        e.target.value
                      )
                    }
                    disabled={
                      staffSaving ||
                      staffLoading
                    }
                  >
                    <option value="">
                      Not assigned
                    </option>

                    {radiologists.map((u) => (
                      <option
                        key={u.id}
                        value={u.id}
                      >
                        {u.name}
                        {u.email
                          ? ` · ${u.email}`
                          : ''}
                      </option>
                    ))}
                  </select>
                </label>

                {staffLoading && (
                  <small className="hrd-hint">
                    Loading staff directory...
                  </small>
                )}

                <button
                  type="submit"
                  className="hrd-btn hrd-btn-primary"
                  disabled={
                    staffLoading ||
                    staffSaving
                  }
                >
                  <Save size={16} />

                  {staffSaving
                    ? 'Saving...'
                    : 'Save Assignment'}
                </button>
              </form>
            </section>
          )}

          {                    }

          {canUpdate && (
            <section className="hrd-card">
              <header>
                <span className="hrd-round-icon purple">
                  <ShieldCheck size={21} />
                </span>

                <div>
                  <h2>Update Request</h2>
                  <p>
                    Status and radiology findings
                  </p>
                </div>
              </header>

              <form
                className="hrd-card-body hrd-form"
                onSubmit={saveUpdate}
              >
                <label>
                  Status

                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value
                      )
                    }
                    disabled={saving}
                  >
                    {choices().map((s) => (
                      <option
                        value={s.value}
                        key={s.value}
                      >
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                {(canAdmin ||
                  canRadiologist) && (
                  <label>
                    Radiologist Report

                    <textarea
                      rows={6}
                      value={report}
                      onChange={(e) =>
                        setReport(
                          e.target.value
                        )
                      }
                      maxLength={10000}
                      placeholder="Enter verified diagnostic findings..."
                      disabled={saving}
                    />
                  </label>
                )}

                <p className="hrd-hint">
                  Backend enforces your role permissions.
                  Completion requires a report, and
                  technician changes follow the
                  status sequence.
                </p>

                <button
                  type="submit"
                  className="hrd-btn hrd-btn-primary"
                  disabled={
                    saving ||
                    (canTech && completed) ||
                    (canRadiologist &&
                      record.status !==
                        'report_pending')
                  }
                >
                  <Save size={16} />

                  {saving
                    ? 'Saving...'
                    : 'Save Update'}
                </button>
              </form>
            </section>
          )}

          {          }

          <section className="hrd-help">
            <ScanLine size={20} />

            <div>
              <strong>
                Imaging Workflow
              </strong>

              <p>
                Uploaded files, assignments and
                report status are saved using
                your existing Laravel API.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}