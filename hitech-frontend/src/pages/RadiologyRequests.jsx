import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  Printer,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  UserRound,
  X,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { getDoctors } from "../api/doctors.js";

import {
  getRadiologyRequests,
  getRadiologyRequest,
  createRadiologyRequest,
  updateRadiologyRequest,
} from "../api/radiologyRequests.js";

import axiosClient from "../api/axiosClient.js";
import "./radiology-step15.css";

                                           
          
                                           

const STATUSES = [
  ["", "All Statuses"],
  ["pending", "Pending"],
  ["scan_in_progress", "Scan In Progress"],
  ["report_pending", "Report Pending"],
  ["completed", "Completed"],
];

const TYPES = [
  ["", "All Modalities"],
  ["xray", "X-Ray"],
  ["ct_scan", "CT Scan"],
  ["mri", "MRI"],
  ["ultrasound", "Ultrasound"],
  ["echo", "Echo"],
  ["other", "Other"],
];

                                           
          
                                           

function statusLabel(value) {
  return (
    STATUSES.find(([key]) => key === value)?.[1] ||
    value ||
    "—"
  );
}

function typeLabel(value) {
  return (
    TYPES.find(([key]) => key === value)?.[1] ||
    value ||
    "—"
  );
}

function requestCode(row) {
  return `RAD-${String(row?.id ?? "").padStart(5, "0")}`;
}

function patientName(row) {
  return (
    row?.patient?.full_name ||
    row?.patient?.name ||
    "Unknown patient"
  );
}

function doctorName(row) {
  return (
    row?.doctor?.user?.name ||
    row?.doctor?.name ||
    "Not available"
  );
}

function getList(response) {
  return Array.isArray(response?.data?.data)
    ? response.data.data
    : [];
}

function getTotal(response) {
  const value =
    response?.data?.meta?.total ??
    response?.data?.total;

  return value == null || !Number.isFinite(Number(value))
    ? null
    : Number(value);
}

function getError(error) {
  const validation = error?.response?.data?.errors;

  return (
    (validation &&
      Object.values(validation)
        .flat()
        .filter(Boolean)
        .join(" · ")) ||
    error?.response?.data?.message ||
    error?.message ||
    "Request failed."
  );
}

function formatDate(value) {
  const text = String(value || "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return "—";
  }

  const [year, month, day] = text
    .split("-")
    .map(Number);

  return new Date(
    year,
    month - 1,
    day
  ).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

                                      

function imageLink(file) {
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

                                           
                                  
                                           

function exportCsv(items) {
  function escapeCell(value) {
    let text = String(value ?? "");

    if (/^\s*[=+@-]/.test(text)) {
      text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
  }

  const data = [
    [
      "Request",
      "Patient",
      "Doctor",
      "Modality",
      "Status",
      "Date",
      "Report",
    ],

    ...items.map((row) => [
      requestCode(row),
      patientName(row),
      doctorName(row),
      typeLabel(row.scan_type),
      statusLabel(row.status),
      row.created_at || "",
      row.report || "",
    ]),
  ];

  const csv =
    "\ufeff" +
    data
      .map((row) => row.map(escapeCell).join(","))
      .join("\r\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = "hitech-radiology-visible.csv";

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

                                           
               
                                           

function StatusBadge({ value }) {
  return (
    <span className={`htr-status htr-${value || "unknown"}`}>
      {statusLabel(value)}
    </span>
  );
}

                                           
               
                                           

function Dialog({
  title,
  subtitle,
  children,
  onClose,
  busy = false,
}) {
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [busy, onClose]);

  return createPortal(
    <div
      className="htr-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !busy
        ) {
          onClose();
        }
      }}
    >
      <section
        className="htr-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="htr-dialog-title"
      >
        <header className="htr-dialog-head">
          <span className="htr-dialog-icon">
            <ScanLine size={24} />
          </span>

          <div>
            <h2 id="htr-dialog-title">{title}</h2>
            <p>{subtitle}</p>
          </div>

          <button
            type="button"
            className="htr-close"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        {children}
      </section>
    </div>,
    document.body
  );
}

                                           
                           
                                           

function FileItems({ images }) {
  if (!Array.isArray(images) || images.length === 0) {
    return (
      <p className="htr-muted">
        No images or files attached to this request.
      </p>
    );
  }

  return (
    <div className="htr-files">
      {images.map((file, index) => {
        const href = imageLink(file);

        const isImage = String(
          file.file_type || ""
        ).startsWith("image/");

        return (
          <div
            className="htr-file"
            key={file.id || index}
          >
            <span className="htr-file-icon">
              <FileImage size={17} />
            </span>

            <div>
              <strong>
                Attachment {index + 1}
              </strong>

              <small>
                {file.file_type ||
                  "Radiology file"}
              </small>
            </div>

            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} />

                {isImage
                  ? "Open image"
                  : "Open file"}
              </a>
            ) : (
              <small>URL unavailable</small>
            )}
          </div>
        );
      })}
    </div>
  );
}

                                           
                             
                                           

function RequestDetails({
  row,
  tab,
  onTab,
  compact = false,
}) {
  const images = Array.isArray(row?.images)
    ? row.images
    : [];

  const tabs = [
    ["info", "Request Info"],
    ["images", `Images (${images.length})`],
    ["report", "Report"],
    ["history", "Dates"],
  ];

  return (
    <>
      {                     }

      <div className="htr-person">
        <span className="htr-person-avatar">
          <UserRound size={25} />
        </span>

        <div>
          <strong>
            {patientName(row)}
          </strong>

          <small>
            {row?.patient?.patient_id ||
              `Patient #${row?.patient?.id || "—"}`}
          </small>

          {row?.patient?.phone && (
            <small>
              {row.patient.phone}
            </small>
          )}
        </div>

        {compact && (
          <StatusBadge value={row.status} />
        )}
      </div>

      {          }

      <div
        className="htr-detail-tabs"
        role="tablist"
        aria-label="Request information tabs"
      >
        {tabs.map(([key, label]) => (
          <button
            type="button"
            role="tab"
            key={key}
            aria-selected={tab === key}
            className={
              tab === key ? "active" : ""
            }
            onClick={() => onTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {                 }

      <div className="htr-detail-content">

        {tab === "info" && (
          <dl className="htr-info">
            <dt>Request #</dt>
            <dd>{requestCode(row)}</dd>

            <dt>Patient</dt>
            <dd>{patientName(row)}</dd>

            <dt>Requested by</dt>
            <dd>{doctorName(row)}</dd>

            <dt>Study / Exam</dt>
            <dd>{typeLabel(row.scan_type)}</dd>

            <dt>Consultation</dt>
            <dd>
              {row.consultation_id
                ? `#${row.consultation_id}`
                : "—"}
            </dd>

            <dt>Technician</dt>
            <dd>
              {row.technician?.name ||
                "Not assigned"}
            </dd>

            <dt>Radiologist</dt>
            <dd>
              {row.radiologist?.name ||
                "Not assigned"}
            </dd>

            <dt>Status</dt>
            <dd>
              <StatusBadge value={row.status} />
            </dd>

            <dt>Requested date</dt>
            <dd>{formatDate(row.created_at)}</dd>
          </dl>
        )}

        {tab === "images" && (
          <>
            <h3>
              <FileImage size={16} />
              Attached images & files
            </h3>

            <FileItems images={images} />

            <p className="htr-small-note">
              Upload and file deletion are managed
              in the existing full Radiology Details page.
            </p>
          </>
        )}

        {tab === "report" && (
          <>
            <h3>
              <FileText size={16} />
              Radiology Report
            </h3>

            <div className="htr-report">
              {row.report ? (
                row.report
              ) : (
                <span className="htr-muted">
                  No report recorded yet.
                </span>
              )}
            </div>
          </>
        )}

        {tab === "history" && (
          <>
            <h3>
              <Clock3 size={16} />
              Record Dates
            </h3>

            <dl className="htr-info">
              <dt>Created</dt>
              <dd>
                {formatDate(row.created_at)}
                {" · "}
                {formatTime(row.created_at)}
              </dd>

              <dt>Last updated</dt>
              <dd>
                {formatDate(row.updated_at)}
                {" · "}
                {formatTime(row.updated_at)}
              </dd>
            </dl>

            <p className="htr-small-note">
              A complete status audit trail is not
              provided by the current API.
            </p>
          </>
        )}
      </div>
    </>
  );
}

                                           
                      
                                           

export default function RadiologyRequests() {
  const { user } = useAuth();

  const role =
    typeof user?.role === "object"
      ? user.role?.slug
      : user?.role;

  const canCreate = [
    "super-admin",
    "admin",
    "manager",
    "doctor",
  ].includes(role);

  const canAdmin = [
    "super-admin",
    "admin",
    "manager",
  ].includes(role);

  const canTech =
    role === "radiology_technician";

  const canRadiologist =
    role === "radiologist";

  const canUpdate =
    canAdmin || canTech || canRadiologist;

  const reduced = useReducedMotion();

            

  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [lastPage, setLastPage] = useState(1);
  const [rowTotal, setRowTotal] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

               

  const [statusFilter, setStatusFilter] =
    useState("");

  const [typeFilter, setTypeFilter] =
    useState("");

  const [doctorFilter, setDoctorFilter] =
    useState("");

  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");

  const [doctors, setDoctors] = useState([]);

               

  const [selectedId, setSelectedId] =
    useState(null);

  const [detailed, setDetailed] =
    useState(null);

  const [detailError, setDetailError] =
    useState("");

  const [detailTab, setDetailTab] =
    useState("info");

                  

  const [viewOpen, setViewOpen] =
    useState(false);

  const [viewTab, setViewTab] =
    useState("info");

  const [viewRow, setViewRow] =
    useState(null);

             

  const [modal, setModal] = useState("");

  const [consultationId, setConsultationId] =
    useState("");

  const [scanType, setScanType] =
    useState("xray");

  const [updateRow, setUpdateRow] =
    useState(null);

  const [updateStatus, setUpdateStatus] =
    useState("");

  const [updateReport, setUpdateReport] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [formError, setFormError] =
    useState("");

                  

  const [counts, setCounts] = useState({
    total: null,
    pending: null,
    working: null,
    completed: null,
  });

  function refresh() {
    setRevision((value) => value + 1);
  }

                                          
                                  
                                          

  useEffect(() => {
    if (!canAdmin) return;

    let active = true;

    getDoctors()
      .then((response) => {
        if (!active) return;

        setDoctors(
          Array.isArray(response.data?.doctors)
            ? response.data.doctors
            : []
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [canAdmin]);

                                          
                  
                                          

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    const params = {
      page,
      per_page: perPage,
      ...(statusFilter
        ? { status: statusFilter }
        : {}),
      ...(typeFilter
        ? { scan_type: typeFilter }
        : {}),
      ...(doctorFilter && canAdmin
        ? { doctor_id: doctorFilter }
        : {}),
    };

    getRadiologyRequests(params)
      .then((response) => {
        if (!active) return;

        const items = getList(response);

        const maxPage = Math.max(
          1,
          Number(
            response.data?.meta?.last_page ??
              response.data?.last_page ??
              1
          )
        );

        if (page > maxPage) {
          setPage(maxPage);
          return;
        }

        setRows(items);
        setLastPage(maxPage);
        setRowTotal(getTotal(response));

        setSelectedId((previous) =>
          items.some(
            (item) =>
              String(item.id) ===
              String(previous)
          )
            ? previous
            : items[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) {
          setRows([]);
          setError(getError(err));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    page,
    perPage,
    statusFilter,
    typeFilter,
    doctorFilter,
    canAdmin,
    revision,
  ]);

                                          
                    
                                          

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      getRadiologyRequests({
        page: 1,
        per_page: 1,
      }),

      getRadiologyRequests({
        page: 1,
        per_page: 1,
        status: "pending",
      }),

      getRadiologyRequests({
        page: 1,
        per_page: 1,
        status: "scan_in_progress",
      }),

      getRadiologyRequests({
        page: 1,
        per_page: 1,
        status: "completed",
      }),
    ]).then((responses) => {
      if (!active) return;

      const values = responses.map((result) =>
        result.status === "fulfilled"
          ? getTotal(result.value)
          : null
      );

      setCounts({
        total: values[0],
        pending: values[1],
        working: values[2],
        completed: values[3],
      });
    });

    return () => {
      active = false;
    };
  }, [revision]);

                                          
                                  
                                          

  useEffect(() => {
    if (!selectedId) {
      setDetailed(null);
      setDetailError("");
      return;
    }

    let active = true;

    setDetailed(null);
    setDetailError("");

    getRadiologyRequest(selectedId)
      .then((response) => {
        if (active) {
          setDetailed(
            response.data?.data || response.data
          );
        }
      })
      .catch((err) => {
        if (active) {
          setDetailError(getError(err));
        }
      });

    return () => {
      active = false;
    };
  }, [selectedId, revision]);

                                          
                       
                                          

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter((row) => {
      const searchable = [
        requestCode(row),
        String(row.id),
        patientName(row),
        row.patient?.patient_id,
        doctorName(row),
        typeLabel(row.scan_type),
        row.scan_type,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !query || searchable.includes(query);

      const matchesDate =
        !date ||
        String(row.created_at || "").slice(
          0,
          10
        ) === date;

      return matchesSearch && matchesDate;
    });
  }, [rows, search, date]);

                                          
                         
                                          

  const selectedListRow =
    rows.find(
      (row) =>
        String(row.id) ===
        String(selectedId)
    ) || null;

  const selected =
    detailed &&
    String(detailed.id) === String(selectedId)
      ? detailed
      : selectedListRow;

  const viewData =
    selected &&
    viewOpen &&
    String(selected.id) === String(viewRow?.id)
      ? selected
      : viewRow;

                                          
                             
                                          

  function resetFilters() {
    setStatusFilter("");
    setTypeFilter("");
    setDoctorFilter("");
    setSearch("");
    setDate("");
    setPage(1);
  }

  function selectRow(row) {
    setSelectedId(row.id);
    setDetailTab("info");
  }

  function openView(row) {
    selectRow(row);
    setViewRow(row);
    setViewTab("info");
    setViewOpen(true);
  }

  function openCreate() {
    setConsultationId("");
    setScanType("xray");
    setFormError("");
    setModal("create");
  }

  function openUpdate(row) {
    if (
      !canUpdate ||
      row.status === "completed"
    ) {
      return;
    }

    setUpdateRow(row);
    setUpdateStatus(row.status);
    setUpdateReport(row.report || "");
    setFormError("");
    setModal("update");
  }

                                          
                                  
                                          

  function updateChoices(row) {
    if (!row) return [];

    if (canAdmin) {
      return STATUSES.slice(1);
    }

    if (canTech) {
      const choices = [row.status];

      if (row.status === "pending") {
        choices.push("scan_in_progress");
      } else if (
        row.status === "scan_in_progress"
      ) {
        choices.push("report_pending");
      }

      return choices.map((value) => [
        value,
        statusLabel(value),
      ]);
    }

    if (canRadiologist) {
      return row.status === "report_pending"
        ? [
            ["report_pending", "Report Pending"],
            ["completed", "Completed"],
          ]
        : [
            [
              row.status,
              statusLabel(row.status),
            ],
          ];
    }

    return [
      [row.status, statusLabel(row.status)],
    ];
  }

                                          
                             
                                          

  async function saveCreate(event) {
    event.preventDefault();

    if (saving || !canCreate) return;

    setSaving(true);
    setFormError("");

    try {
      await createRadiologyRequest({
        consultation_id: Number(consultationId),
        scan_type: scanType,
      });

      setModal("");

      setNotice(
        "Radiology request created successfully."
      );

      resetFilters();
      refresh();
    } catch (err) {
      setFormError(getError(err));
    } finally {
      setSaving(false);
    }
  }

                                          
                           
                                          

  async function saveUpdate(event) {
    event.preventDefault();

    if (
      saving ||
      !updateRow ||
      !canUpdate
    ) {
      return;
    }

    if (
      updateStatus === "completed" &&
      !updateReport.trim()
    ) {
      setFormError(
        "A report is required to complete the request."
      );
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      await updateRadiologyRequest(
        updateRow.id,
        {
          status: updateStatus,

          ...(canAdmin || canRadiologist
            ? { report: updateReport }
            : {}),
        }
      );

      setModal("");
      setUpdateRow(null);

      setNotice(
        `${requestCode(updateRow)} updated successfully.`
      );

      refresh();
    } catch (err) {
      setFormError(getError(err));
    } finally {
      setSaving(false);
    }
  }

                                          
             
                                          

  const kpis = [
    {
      title: "Total Requests",
      value: counts.total,
      Icon: FileText,
      tone: "blue",
      detail: "All recorded requests",
    },
    {
      title: "Pending",
      value: counts.pending,
      Icon: Clock3,
      tone: "amber",
      detail: "Awaiting scans",
    },
    {
      title: "Scan in Progress",
      value: counts.working,
      Icon: Activity,
      tone: "purple",
      detail: "Scans underway",
    },
    {
      title: "Completed",
      value: counts.completed,
      Icon: CheckCircle2,
      tone: "green",
      detail: "Reports completed",
    },
  ];

                                          
             
                                          

  return (
    <div className="htr-page">

      {          }

      <section className="htr-hero">
        <nav className="htr-breadcrumb">
          <Link to="/dashboard">
            Dashboard
          </Link>

          <ChevronRight size={15} />

          <strong>
            Radiology Requests
          </strong>
        </nav>

        <div className="htr-hero-main">
          <div>
            <h1>
              Radiology Requests
            </h1>

            <p>
              Manage imaging requests,
              monitor progress and review
              radiology reports.
            </p>
          </div>



          <div className="htr-hero-promise">
          </div>
        </div>
      </section>

      {               }

      <section
        className="htr-kpis"
        aria-label="Radiology statistics"
      >
        {kpis.map(
          ({
            title,
            value,
            Icon,
            tone,
            detail,
          }) => (
            <motion.article
              className={`htr-kpi htr-tone-${tone}`}
              key={title}
              whileHover={
                reduced
                  ? undefined
                  : { y: -3 }
              }
            >
              <span className="htr-kpi-icon">
                <Icon size={23} />
              </span>

              <div>
                <small>{title}</small>

                <strong>
                  {value == null
                    ? "—"
                    : value}
                </strong>

                <em>{detail}</em>
              </div>

              <span
                className="htr-bars"
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
              </span>
            </motion.article>
          )
        )}
      </section>

      {                    }

      <section className="htr-toolbar">
        <label className="htr-search">
          <Search size={17} />

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search patient, request #, doctor or study..."
            aria-label="Search radiology requests"
          />
        </label>

        <label className="htr-date">
          <CalendarDays size={16} />

          <input
            type="date"
            aria-label="Filter radiology requests by date"
            value={date}
            onChange={(event) =>
              setDate(event.target.value)
            }
          />
        </label>

        <select
          aria-label="Scan modality"
          value={typeFilter}
          onChange={(event) => {
            setTypeFilter(event.target.value);
            setPage(1);
          }}
        >
          {TYPES.map(([key, label]) => (
            <option
              key={key}
              value={key}
            >
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="Status"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
        >
          {STATUSES.map(([key, label]) => (
            <option
              key={key}
              value={key}
            >
              {label}
            </option>
          ))}
        </select>

        {canAdmin &&
          doctors.length > 0 && (
            <select
              aria-label="Doctor"
              value={doctorFilter}
              onChange={(event) => {
                setDoctorFilter(
                  event.target.value
                );

                setPage(1);
              }}
            >
              <option value="">
                All Doctors
              </option>

              {doctors.map((doctor) => (
                <option
                  key={doctor.id}
                  value={doctor.id}
                >
                  {doctor.user?.name ||
                    `Doctor #${doctor.id}`}
                </option>
              ))}
            </select>
          )}

        <button
          className="htr-reset"
          type="button"
          onClick={resetFilters}
        >
          <RefreshCw size={15} />
          Reset
        </button>

        {canCreate && (
          <button
            type="button"
            className="htr-primary"
            onClick={openCreate}
          >
            <Plus size={16} />
            New Radiology Request
          </button>
        )}
      </section>

      <></>

      {             }

      {notice && (
        <div
          className="htr-notice"
          role="status"
        >
          <CheckCircle2 size={16} />

          {notice}

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && (
        <div
          className="htr-error"
          role="alert"
        >
          {error}

          <button
            type="button"
            onClick={refresh}
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {                    }

      <div className="htr-workspace">

        {                    }

        <section className="htr-list-panel">
          <header className="htr-panel-header">
            <div>
              <h2>
                <ScanLine size={19} />

                Radiology Requests List
                ({rowTotal ?? "—"})
              </h2>

              <small>
                Live requests from your system
              </small>
            </div>

            <div className="htr-panel-actions">
              <button
                type="button"
                disabled={!visible.length}
                onClick={() =>
                  exportCsv(visible)
                }
              >
                <Download size={15} />
                Export CSV
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={refresh}
                aria-label="Refresh"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </header>

          <div className="htr-table-scroll">
            <table className="htr-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Request</th>
                  <th>Patient</th>
                  <th>Study / Exam</th>
                  <th>Requested By</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="htr-empty"
                    >
                      Loading radiology requests...
                    </td>
                  </tr>
                ) : visible.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="htr-empty"
                    >
                      No requests found for these filters.
                    </td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr
                      key={row.id}
                      className={
                        String(selectedId) ===
                        String(row.id)
                          ? "selected"
                          : ""
                      }
                    >
                      <td className="htr-row-number">
                        #{row.id}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="htr-request-link"
                          onClick={() =>
                            selectRow(row)
                          }
                        >
                          {requestCode(row)}
                        </button>
                      </td>

                      <td>
                        <strong>
                          {patientName(row)}
                        </strong>

                        <small>
                          {row.patient?.patient_id ||
                            ""}
                        </small>
                      </td>

                      <td>
                        {typeLabel(row.scan_type)}
                      </td>

                      <td>
                        {doctorName(row)}
                      </td>

                      <td>
                        {formatDate(
                          row.created_at
                        )}
                      </td>

                      <td>
                        <StatusBadge
                          value={row.status}
                        />
                      </td>

                      <td>
                        <div className="htr-row-actions">

                          {                           }

                          <button
                            type="button"
                            title="View full request"
                            aria-label={`View ${requestCode(
                              row
                            )}`}
                            onClick={() =>
                              openView(row)
                            }
                          >
                            <Eye size={17} />
                          </button>

                          {            }

                          {canUpdate &&
                            row.status !==
                              "completed" && (
                              <button
                                type="button"
                                title="Update status or report"
                                aria-label={`Update ${requestCode(
                                  row
                                )}`}
                                onClick={() =>
                                  openUpdate(row)
                                }
                              >
                                <FileText size={16} />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {                }

          <footer className="htr-pagination">
            <span>
              {visible.length} shown on page {page}
              {" · "}

              {rowTotal == null
                ? "Total unavailable"
                : `${rowTotal} total`}
            </span>

            <div>
              <button
                type="button"
                disabled={
                  page <= 1 || loading
                }
                onClick={() =>
                  setPage((previous) =>
                    Math.max(1, previous - 1)
                  )
                }
                aria-label="Previous"
              >
                <ChevronLeft size={17} />
              </button>

              <strong>
                Page {page} / {lastPage}
              </strong>

              <button
                type="button"
                disabled={
                  page >= lastPage ||
                  loading
                }
                onClick={() =>
                  setPage((previous) =>
                    Math.min(
                      lastPage,
                      previous + 1
                    )
                  )
                }
                aria-label="Next"
              >
                <ChevronRight size={17} />
              </button>

              <select
                value={perPage}
                aria-label="Rows per page"
                onChange={(event) => {
                  setPerPage(
                    Number(event.target.value)
                  );

                  setPage(1);
                }}
              >
                <option value={10}>
                  10 / page
                </option>

                <option value={20}>
                  20 / page
                </option>

                <option value={50}>
                  50 / page
                </option>
              </select>
            </div>
          </footer>
        </section>

        {                         }

        <aside className="htr-side-panel">
          <header className="htr-side-header">
            <h2>
              Request Details
            </h2>

            {selected && (
              <StatusBadge
                value={selected.status}
              />
            )}
          </header>

          {!selected ? (
            <div className="htr-no-selection">
              <ScanLine size={30} />

              <p>
                Select a request to view its details.
              </p>
            </div>
          ) : (
            <>
              {detailError && (
                <p className="htr-inline-error">
                  Details refresh: {detailError}.
                  Showing list data.
                </p>
              )}

              <RequestDetails
                row={selected}
                tab={detailTab}
                onTab={setDetailTab}
              />

              <div className="htr-detail-buttons">

                {                          }

                <Link
                  to={`/radiology-requests/${selected.id}`}
                  className="htr-soft"
                >
                  <FileImage size={16} />

                  Full Details / Manage Images

                  <ArrowRight size={14} />
                </Link>

                {                         }

                <Link
                  to={`/radiology-requests/${selected.id}/print`}
                  className="htr-soft"
                >
                  <Printer size={16} />

                  Print / Save as PDF
                </Link>

                {canUpdate &&
                  selected.status !==
                    "completed" && (
                    <button
                      className="htr-primary"
                      type="button"
                      onClick={() =>
                        openUpdate(selected)
                      }
                    >
                      <FileText size={16} />

                      Update Status / Report
                    </button>
                  )}
              </div>
            </>
          )}
        </aside>
      </div>

      {                                        
                                 
                                              }

      {viewOpen && viewData && (
        <Dialog
          title={`Radiology Request — ${requestCode(
            viewData
          )}`}
          subtitle="Patient, scan, workflow and available report details"
          onClose={() =>
            setViewOpen(false)
          }
        >
          <div className="htr-view-body">
            <RequestDetails
              row={viewData}
              tab={viewTab}
              onTab={setViewTab}
              compact
            />
          </div>

          <footer className="htr-dialog-footer">
            <button
              type="button"
              className="htr-secondary"
              onClick={() =>
                setViewOpen(false)
              }
            >
              Close
            </button>

            <Link
              className="htr-primary"
              to={`/radiology-requests/${viewData.id}`}
            >
              <ExternalLink size={15} />
              Full Details
            </Link>
          </footer>
        </Dialog>
      )}

      {                                        
                               
                                              }

      {modal === "create" && (
        <Dialog
          title="New Radiology Request"
          subtitle="Create an imaging request for an existing consultation"
          busy={saving}
          onClose={() => setModal("")}
        >
          <form onSubmit={saveCreate}>
            <div className="htr-dialog-body">

              <label>
                Consultation ID *

                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={consultationId}
                  onChange={(event) =>
                    setConsultationId(
                      event.target.value
                    )
                  }
                  placeholder="e.g. 12"
                />
              </label>

              <label>
                Scan / Modality *

                <select
                  required
                  value={scanType}
                  onChange={(event) =>
                    setScanType(
                      event.target.value
                    )
                  }
                >
                  {TYPES.filter(
                    ([value]) => value
                  ).map(([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <p className="htr-small-note">
                The consultation must exist.
                Patient and requesting doctor
                are automatically assigned by
                the backend.
              </p>

              {formError && (
                <p
                  className="htr-form-error"
                  role="alert"
                >
                  {formError}
                </p>
              )}
            </div>

            <footer className="htr-dialog-footer">
              <button
                type="button"
                className="htr-secondary"
                disabled={saving}
                onClick={() =>
                  setModal("")
                }
              >
                Cancel
              </button>

              <button
                type="submit"
                className="htr-primary"
                disabled={saving}
              >
                {saving
                  ? "Creating…"
                  : "Create Request"}
              </button>
            </footer>
          </form>
        </Dialog>
      )}

      {                                        
                                
                                              }

      {modal === "update" &&
        updateRow && (
          <Dialog
            title={`Update — ${requestCode(
              updateRow
            )}`}
            subtitle={`${patientName(
              updateRow
            )} · ${typeLabel(
              updateRow.scan_type
            )}`}
            busy={saving}
            onClose={() =>
              setModal("")
            }
          >
            <form onSubmit={saveUpdate}>
              <div className="htr-dialog-body">

                <label>
                  Status *

                  <select
                    required
                    value={updateStatus}
                    onChange={(event) =>
                      setUpdateStatus(
                        event.target.value
                      )
                    }
                  >
                    {updateChoices(
                      updateRow
                    ).map(([value, label]) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                {(canAdmin ||
                  canRadiologist) && (
                  <label>
                    Radiology Report
                    {updateStatus ===
                      "completed"
                      ? " *"
                      : ""}

                    <textarea
                      rows={6}
                      maxLength={10000}
                      value={updateReport}
                      onChange={(event) =>
                        setUpdateReport(
                          event.target.value
                        )
                      }
                      placeholder="Actual radiology findings and conclusion…"
                    />
                  </label>
                )}

                <p className="htr-small-note">
                  Completed requests are locked.
                  Completing a request requires
                  a written report. Images are
                  uploaded on the full Details page.
                </p>

                {formError && (
                  <p
                    className="htr-form-error"
                    role="alert"
                  >
                    {formError}
                  </p>
                )}
              </div>

              <footer className="htr-dialog-footer">
                <button
                  type="button"
                  className="htr-secondary"
                  disabled={saving}
                  onClick={() =>
                    setModal("")
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="htr-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving…"
                    : "Save Update"}
                </button>
              </footer>
            </form>
          </Dialog>
        )}
    </div>
  );
}