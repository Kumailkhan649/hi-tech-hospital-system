
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, CalendarDays, CheckCircle2,
  ChevronLeft, ChevronRight, ClipboardList,
  Clock3, FileText, FlaskConical, Plus,
  RefreshCw, Save, Search, Stethoscope,
  Trash2, Users,
} from "lucide-react";

import {
  getAppointments,
  getAppointment,
} from "../api/appointments.js";
import {
  createConsultation,
  getConsultation,
  updateConsultation,
} from "../api/consultations.js";
import {
  getPatientVitals,
  getPatientMedicalHistories,
} from "../api/patients.js";
import {
  getPrescriptions,
  createPrescription,
  deletePrescription,
} from "../api/prescriptions.js";
import { createLabRequest } from "../api/labRequests.js";
import { createRadiologyRequest } from "../api/radiologyRequests.js";

import "./consultation-step11.css";
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const EMPTY_NOTES = {
  symptoms: "",
  examination_notes: "",
  diagnosis: "",
  treatment_plan: "",
  notes: "",
};

const EMPTY_MEDICINE = {
  medicine_name: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
};

const statusOptions = [
  { value: "", label: "All Statuses" },
  { value: "waiting", label: "Waiting" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const tabs = [
  { id: "consultation", label: "Consultation" },
  { id: "history", label: "Medical History" },
  { id: "vitals", label: "Vitals" },
  { id: "prescriptions", label: "Prescriptions" },
  { id: "requests", label: "Lab & Radiology" },
  { id: "invoices", label: "Invoices" },
];

const unwrap = (res) =>
  res?.data?.data ?? res?.data ?? null;

const list = (res) => {
  const value = unwrap(res);
  return Array.isArray(value) ? value : [];
};

const totalOf = (res) => {
  const n =
    res?.data?.meta?.total ??
    res?.data?.total;

  return n == null ? list(res).length : Number(n);
};

const apiError = (err) => {
  const messages = err?.response?.data?.errors;

  return (
    (messages &&
      Object.values(messages).flat().join(" · ")) ||
    err?.response?.data?.message ||
    err?.message ||
    "Request failed."
  );
};

function pkToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const value = (type) =>
    parts.find((p) => p.type === type)?.value;

  return `${value("year")}-${value("month")}-${value("day")}`;
}

function dateLabel(raw) {
  const value = String(raw || "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "—";
  }

  const [y, m, d] = value.split("-").map(Number);

  return new Date(
    y,
    m - 1,
    d
  ).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function personInitials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");
}

function statusLabel(value) {
  return (
    statusOptions.find(
      (option) => option.value === value
    )?.label ||
    value ||
    "—"
  );
}

function valueOrDash(value, suffix = "") {
  return value === null ||
    value === undefined ||
    value === ""
    ? "—"
    : `${value}${suffix}`;
}

export default function ConsultationHome() {
  const reduceMotion = useReducedMotion();

  const today = useMemo(pkToday, []);

  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState(null);

  const [loadingList, setLoadingList] =
    useState(true);
  const [listError, setListError] = useState("");

  const [selectedId, setSelectedId] =
    useState(null);

  const [selected, setSelected] = useState(null);
  const [consultation, setConsultation] =
    useState(null);

  const [notes, setNotes] = useState(EMPTY_NOTES);
  const [savedNotes, setSavedNotes] =
    useState(EMPTY_NOTES);

  const [vitals, setVitals] = useState([]);
  const [history, setHistory] = useState([]);
  const [prescriptions, setPrescriptions] =
    useState([]);

  const [activeTab, setActiveTab] =
    useState("consultation");

  const [detailLoading, setDetailLoading] =
    useState(false);
  const [detailError, setDetailError] =
    useState("");

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");

  const [medicineOpen, setMedicineOpen] =
    useState(false);
  const [medicine, setMedicine] =
    useState(EMPTY_MEDICINE);
  const [medicineBusy, setMedicineBusy] =
    useState(false);

  const [labTest, setLabTest] = useState("");
  const [scanType, setScanType] = useState("");
  const [requestBusy, setRequestBusy] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const dirty =
    JSON.stringify(notes) !==
    JSON.stringify(savedNotes);

  const reload = () =>
    setRefreshKey((n) => n + 1);

  async function choose(id) {
    if (id === selectedId) return;

    if (
      dirty &&
      !await requestSiteConfirm(
        "Discard unsaved consultation edits?"
      )
    ) {
      return;
    }

    setSelectedId(id);
    setActiveTab("consultation");
    setSuccess("");
    setMedicineOpen(false);
  }

                         

  useEffect(() => {
    let alive = true;

    setLoadingList(true);
    setListError("");

    getAppointments({
      page,
      ...(date && { date }),
      ...(status && { status }),
    })
      .then((res) => {
        if (!alive) return;

        const values = list(res);

        const pages = Math.max(
          1,
          Number(
            res?.data?.meta?.last_page ??
              res?.data?.last_page ??
              1
          )
        );

        if (page > pages) {
          setPage(pages);
          return;
        }

        setRows(values);
        setTotal(totalOf(res));
        setLastPage(pages);

        setSelectedId((current) => {
          if (
            values.some(
              (appointment) =>
                appointment.id === current
            )
          ) {
            return current;
          }

          return values[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (alive) {
          setRows([]);
          setSelectedId(null);
          setListError(apiError(err));
        }
      })
      .finally(() => {
        if (alive) setLoadingList(false);
      });

    return () => {
      alive = false;
    };
  }, [date, status, page, refreshKey]);

                       

  useEffect(() => {
    let alive = true;

    const filters = [
      "",
      "waiting",
      "in_progress",
      "completed",
    ];

    Promise.allSettled(
      filters.map((item) =>
        getAppointments({
          page: 1,
          ...(date && { date }),
          ...(item && { status: item }),
        })
      )
    ).then((results) => {
      if (!alive) return;

      const values = results.map((result) =>
        result.status === "fulfilled"
          ? totalOf(result.value)
          : null
      );

      setCounts({
        all: values[0],
        waiting: values[1],
        in_progress: values[2],
        completed: values[3],
      });
    });

    return () => {
      alive = false;
    };
  }, [date, refreshKey]);

                                  

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      setConsultation(null);
      setNotes(EMPTY_NOTES);
      setSavedNotes(EMPTY_NOTES);
      setVitals([]);
      setHistory([]);
      setPrescriptions([]);
      return;
    }

    let alive = true;

    setDetailLoading(true);
    setDetailError("");
    setSuccess("");
    setSelected(null);
    setConsultation(null);
    setVitals([]);
    setHistory([]);
    setPrescriptions([]);

    getAppointment(selectedId)
      .then(async (response) => {
        const appointment = unwrap(response);

        if (!alive) return;

        setSelected(appointment);

        const patientId =
          appointment?.patient?.id;

        const consultId =
          appointment?.consultation?.id;

        const tasks = await Promise.allSettled([
          consultId
            ? getConsultation(consultId)
            : Promise.resolve(null),

          patientId
            ? getPatientVitals(patientId)
            : Promise.resolve(null),

          patientId
            ? getPatientMedicalHistories(patientId)
            : Promise.resolve(null),

          consultId
            ? getPrescriptions(consultId)
            : Promise.resolve(null),
        ]);

        if (!alive) return;

        const found =
          tasks[0].status === "fulfilled"
            ? unwrap(tasks[0].value)
            : null;

        setConsultation(found);

        const form = Object.fromEntries(
          Object.keys(EMPTY_NOTES).map((key) => [
            key,
            found?.[key] ?? "",
          ])
        );

        setNotes(form);
        setSavedNotes(form);

        setVitals(
          tasks[1].status === "fulfilled"
            ? list(tasks[1].value)
            : []
        );

        setHistory(
          tasks[2].status === "fulfilled"
            ? list(tasks[2].value)
            : []
        );

        const prescriptionResponse =
          tasks[3].status === "fulfilled"
            ? tasks[3].value?.data
            : null;

        setPrescriptions(
          Array.isArray(
            prescriptionResponse?.prescriptions
          )
            ? prescriptionResponse.prescriptions
            : Array.isArray(
                  prescriptionResponse?.data
                )
              ? prescriptionResponse.data
              : []
        );

        if (
          consultId &&
          tasks[0].status === "rejected"
        ) {
          setDetailError(
            apiError(tasks[0].reason)
          );
        }
      })
      .catch((err) => {
        if (alive) {
          setDetailError(apiError(err));
        }
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [selectedId, refreshKey]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return rows;

    return rows.filter((appointment) =>
      [
        appointment.patient?.full_name,
        appointment.patient?.patient_id,
        appointment.patient?.phone,
        appointment.doctor?.name,
        appointment.id,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(q)
      )
    );
  }, [rows, search]);

                         

  async function saveConsultation(event) {
    event.preventDefault();

    if (
      !selected ||
      saving ||
      selected.status === "cancelled"
    ) {
      return;
    }

    const isNew = !consultation;

    if (
      isNew &&
      !await requestSiteConfirm(
        "Creating this consultation will mark the appointment Completed. Continue?"
      )
    ) {
      return;
    }

    setSaving(true);
    setDetailError("");
    setSuccess("");

    try {
      if (consultation) {
        await updateConsultation(
          consultation.id,
          notes
        );
      } else {
        await createConsultation(
          selected.id,
          notes
        );
      }

      setSuccess(
        isNew
          ? "Consultation created; appointment marked Completed."
          : "Consultation changes saved."
      );

      reload();
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setSaving(false);
    }
  }

                    

  async function addMedicine(event) {
    event.preventDefault();

    if (!consultation || medicineBusy) return;

    setMedicineBusy(true);
    setDetailError("");

    try {
      await createPrescription(
        consultation.id,
        medicine
      );

      setMedicine(EMPTY_MEDICINE);
      setMedicineOpen(false);
      setSuccess("Prescription added.");
      reload();
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setMedicineBusy(false);
    }
  }

                       

  async function removeMedicine(id) {
    if (
      !await requestSiteConfirm(
        "Delete this prescription?"
      )
    ) {
      return;
    }

    try {
      await deletePrescription(id);
      setSuccess("Prescription deleted.");
      reload();
    } catch (err) {
      setDetailError(apiError(err));
    }
  }

                               

  async function createRequest(kind) {
    if (!consultation || requestBusy) return;

    const value =
      kind === "lab"
        ? labTest.trim()
        : scanType.trim();

    if (!value) {
      setDetailError(
        "Enter a test or scan type first."
      );
      return;
    }

    setRequestBusy(true);
    setDetailError("");
    setSuccess("");

    try {
      if (kind === "lab") {
        await createLabRequest({
          consultation_id: consultation.id,
          test_type: value,
        });
      } else {
        await createRadiologyRequest({
          consultation_id: consultation.id,
          scan_type: value,
        });
      }

      setLabTest("");
      setScanType("");

      setSuccess(
        kind === "lab"
          ? "Lab request created."
          : "Radiology request created."
      );
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setRequestBusy(false);
    }
  }

  const latestVital = vitals[0] || {};

  const kpis = [
    {
      label: date
        ? "Selected-day Appointments"
        : "All Appointments",
      value: counts?.all,
      icon: Users,
      tone: "blue",
    },
    {
      label: "In Progress",
      value: counts?.in_progress,
      icon: Clock3,
      tone: "sky",
    },
    {
      label: "Completed",
      value: counts?.completed,
      icon: CheckCircle2,
      tone: "green",
    },
    {
      label: "Waiting",
      value: counts?.waiting,
      icon: CalendarDays,
      tone: "violet",
    },
  ];

  return (
    <div className="htc-page">
      {          }

      <section className="htc-hero">
        <div>
          <nav className="htc-crumb">
            <Link to="/dashboard">
              Dashboard
            </Link>
            <ChevronRight size={15} />
            <strong>Consultation</strong>
          </nav>

          <h1>Consultations</h1>

          <p>
            Patient consultations, clinical notes,
            prescriptions and follow-ups.
          </p>
        </div>

      </section>

      {                }

      <section
        className="htc-stats"
        aria-label="Consultation statistics"
      >
        {kpis.map(
          ({
            label,
            value,
            icon: Icon,
            tone,
          }) => (
            <motion.article
              className={`htc-stat htc-${tone}`}
              key={label}
              whileHover={
                reduceMotion
                  ? undefined
                  : { y: -3 }
              }
            >
              <span className="htc-stat-icon">
                <Icon size={24} />
              </span>

              <div>
                <small>{label}</small>
                <strong>
                  {value == null
                    ? "—"
                    : value.toLocaleString(
                        "en-PK"
                      )}
                </strong>
              </div>

              <span
                className="htc-stat-bars"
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

      <section className="htc-toolbar">
        <div className="htc-toolbar-top">
          <strong>
            Patient Consultations
          </strong>

          <div className="htc-tools-right">
            <button
              type="button"
              onClick={reload}
            >
              <RefreshCw size={15} />
              Refresh
            </button>

            <Link
              className="htc-primary"
              to="/appointments"
            >
              <Plus size={16} />
              New Appointment
            </Link>
          </div>
        </div>

        <div className="htc-filters">
          <label>
            <CalendarDays size={16} />
            <input
              type="date"
              aria-label="Filter appointments by date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label>
            <Search size={16} />
            <input
              aria-label="Search loaded patients"
              type="search"
              placeholder="Search patient or ID..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />
          </label>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {statusOptions.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setDate("");
              setStatus("");
              setSearch("");
              setPage(1);
            }}
          >
            All Dates / Reset
          </button>
        </div>
      </section>

      {                            }

      <div className="htc-workspace">
        {                       }

        <aside
          className="htc-patients"
          aria-label="Appointment patients"
        >
          <div className="htc-section-head">
            <h2>
              {date
                ? dateLabel(date)
                : "All Dates"}{" "}
              · Patients
            </h2>
            <span>{total} records</span>
          </div>

          {listError && (
            <p
              className="htc-error"
              role="alert"
            >
              {listError}
            </p>
          )}

          {loadingList ? (
            <p className="htc-empty">
              Loading appointments…
            </p>
          ) : visible.length === 0 ? (
            <p className="htc-empty">
              No appointments found. Try
              All Dates / Reset.
            </p>
          ) : (
            <div className="htc-patient-list">
              {visible.map((row) => (
                <button
                  type="button"
                  key={row.id}
                  className={`htc-patient ${
                    selectedId === row.id
                      ? "active"
                      : ""
                  }`}
                  onClick={async () =>
                    await choose(row.id)
                  }
                >
                  <span className="htc-patient-time">
                    {row.appointment_time ||
                      "—"}
                  </span>

                  <span className="htc-avatar">
                    {personInitials(
                      row.patient?.full_name
                    )}
                  </span>

                  <span className="htc-patient-name">
                    <strong>
                      {row.patient
                        ?.full_name ||
                        "Patient"}
                    </strong>
                    <small>
                      {row.patient
                        ?.patient_id ||
                        `Appointment #${row.id}`}
                    </small>
                  </span>

                  <span
                    className={`htc-status htc-status-${row.status}`}
                  >
                    {statusLabel(
                      row.status
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="htc-pagination">
            <button
              type="button"
              disabled={
                page <= 1 ||
                loadingList
              }
              onClick={() =>
                setPage((p) => p - 1)
              }
            >
              <ChevronLeft size={16} />
            </button>

            <span>
              Page {page} / {lastPage}
            </span>

            <button
              type="button"
              disabled={
                page >= lastPage ||
                loadingList
              }
              onClick={() =>
                setPage((p) => p + 1)
              }
            >
              <ChevronRight size={16} />
            </button>
          </div>


        </aside>

        {                                }

        <main className="htc-detail">
          {!selectedId ? (
            <div className="htc-placeholder">
              <Stethoscope size={34} />
              <h2>
                Select an appointment
              </h2>
              <p>
                Choose a patient on the
                left to open their consultation.
              </p>
            </div>
          ) : detailLoading ? (
            <div className="htc-placeholder">
              Loading patient consultation…
            </div>
          ) : !selected ? (
            <div className="htc-placeholder">
              {detailError ||
                "Patient details unavailable."}
            </div>
          ) : (
            <>
              {                    }

              <div className="htc-patient-header">
                <span className="htc-big-avatar">
                  {personInitials(
                    selected.patient?.full_name
                  )}
                </span>

                <div className="htc-identity">
                  <h2>
                    {selected.patient
                      ?.full_name ||
                      "Patient"}
                  </h2>

                  <small>
                    {selected.patient
                      ?.patient_id ||
                      `#${selected.patient?.id || "—"}`}
                  </small>
                </div>

                <span
                  className={`htc-status htc-status-${selected.status}`}
                >
                  {statusLabel(
                    selected.status
                  )}
                </span>

                <div className="htc-patient-meta">
                  <strong>
                    {selected.doctor
                      ?.name ||
                      "Doctor"}
                  </strong>
                  <span>
                    {dateLabel(
                      selected.appointment_date
                    )}{" "}
                    ·{" "}
                    {selected.appointment_time ||
                      "—"}
                  </span>
                  <span>
                    {selected.patient
                      ?.phone ||
                      "No phone on record"}
                  </span>
                </div>
              </div>

              {          }

              <div
                className="htc-tabs"
                role="tablist"
                aria-label="Consultation sections"
              >
                {tabs.map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    role="tab"
                    aria-selected={
                      activeTab === tab.id
                    }
                    className={
                      activeTab === tab.id
                        ? "active"
                        : ""
                    }
                    onClick={() =>
                      setActiveTab(tab.id)
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {detailError && (
                <div
                  className="htc-error"
                  role="alert"
                >
                  {detailError}
                </div>
              )}

              {success && (
                <div
                  className="htc-success"
                  role="status"
                >
                  {success}
                </div>
              )}

              {                      }

              {activeTab ===
                "consultation" && (
                <div className="htc-detail-columns">
                  <form
                    className="htc-notes"
                    onSubmit={
                      saveConsultation
                    }
                  >
                    <div className="htc-section-head">
                      <h3>
                        <ClipboardList
                          size={18}
                        />
                        Clinical Notes
                      </h3>

                      <span>
                        {consultation
                          ? `Consultation #${consultation.id}`
                          : "New consultation"}
                      </span>
                    </div>

                    <label>
                      Chief Complaint / Symptoms
                      <textarea
                        rows={2}
                        value={
                          notes.symptoms
                        }
                        placeholder="Describe current symptoms..."
                        onChange={(e) =>
                          setNotes((s) => ({
                            ...s,
                            symptoms:
                              e.target.value,
                          }))
                        }
                      />
                    </label>

                    <label>
                      History / Additional Notes
                      <textarea
                        rows={3}
                        value={notes.notes}
                        placeholder="Patient history and additional observations..."
                        onChange={(e) =>
                          setNotes((s) => ({
                            ...s,
                            notes:
                              e.target.value,
                          }))
                        }
                      />
                    </label>

                    <h4>
                      Latest Recorded Vitals
                    </h4>

                    <div className="htc-vitals-grid">
                      <div>
                        <span>
                          Temperature
                        </span>
                        <strong>
                          {valueOrDash(
                            latestVital.temperature,
                            " °C"
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Blood Pressure
                        </span>
                        <strong>
                          {valueOrDash(
                            latestVital.blood_pressure
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Heart Rate
                        </span>
                        <strong>
                          {valueOrDash(
                            latestVital.heart_rate,
                            " bpm"
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Oxygen
                        </span>
                        <strong>
                          {valueOrDash(
                            latestVital.oxygen_level,
                            "%"
                          )}
                        </strong>
                      </div>
                    </div>

                    <label>
                      Examination Findings
                      <textarea
                        rows={3}
                        value={
                          notes.examination_notes
                        }
                        onChange={(e) =>
                          setNotes((s) => ({
                            ...s,
                            examination_notes:
                              e.target.value,
                          }))
                        }
                      />
                    </label>

                    <label>
                      Diagnosis
                      <input
                        value={
                          notes.diagnosis
                        }
                        onChange={(e) =>
                          setNotes((s) => ({
                            ...s,
                            diagnosis:
                              e.target.value,
                          }))
                        }
                        placeholder="Enter diagnosis"
                      />
                    </label>

                    <label>
                      Treatment Plan
                      <textarea
                        rows={3}
                        value={
                          notes.treatment_plan
                        }
                        onChange={(e) =>
                          setNotes((s) => ({
                            ...s,
                            treatment_plan:
                              e.target.value,
                          }))
                        }
                      />
                    </label>

                    <div className="htc-actions">
                      <Link
                        to={`/consultation/${selected.id}`}
                        className="htc-secondary"
                      >
                        <FileText size={16} />
                        Full Consultation
                      </Link>

                      <button
                        className="htc-primary"
                        disabled={
                          saving ||
                          selected.status ===
                            "cancelled"
                        }
                        type="submit"
                      >
                        <Save size={16} />

                        {saving
                          ? "Saving..."
                          : consultation
                            ? "Save Changes"
                            : "Create & Complete"}
                      </button>
                    </div>

                    {!consultation && (
                      <p className="htc-warning">
                        Creating a consultation
                        marks this appointment
                        Completed in the current
                        backend. No draft-save
                        endpoint exists.
                      </p>
                    )}
                  </form>

                  {                        }

                  <aside className="htc-prescription-side">
                    <div className="htc-section-head">
                      <h3>
                        Prescription
                      </h3>

                      <button
                        type="button"
                        onClick={() =>
                          setMedicineOpen(
                            (value) => !value
                          )
                        }
                        disabled={
                          !consultation
                        }
                      >
                        <Plus size={15} />
                        Add Medicine
                      </button>
                    </div>

                    <PrescriptionList
                      items={prescriptions}
                      onDelete={
                        removeMedicine
                      }
                    />

                    {!consultation && (
                      <p className="htc-small-note">
                        Create the consultation
                        before adding medicines.
                      </p>
                    )}

                    {medicineOpen &&
                      consultation && (
                        <MedicineForm
                          form={medicine}
                          setForm={
                            setMedicine
                          }
                          onSubmit={
                            addMedicine
                          }
                          busy={
                            medicineBusy
                          }
                          onCancel={() =>
                            setMedicineOpen(
                              false
                            )
                          }
                        />
                      )}

                    <div className="htc-requests-shortcut">
                      <h3>
                        Clinical Actions
                      </h3>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveTab(
                            "requests"
                          )
                        }
                      >
                        <FlaskConical
                          size={17}
                        />
                        Lab / Radiology Request
                        <ArrowRight
                          size={15}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveTab(
                            "prescriptions"
                          )
                        }
                      >
                        <FileText
                          size={17}
                        />
                        Manage Prescriptions
                        <ArrowRight
                          size={15}
                        />
                      </button>
                    </div>
                  </aside>
                </div>
              )}

              {                 }

              {activeTab === "history" && (
                <div className="htc-tab-content">
                  <h3>
                    Patient Medical History
                  </h3>

                  {history.length ? (
                    history.map((item) => (
                      <article
                        className="htc-record"
                        key={item.id}
                      >
                        <strong>
                          {item.condition_name ||
                            "Condition"}
                        </strong>

                        <span>
                          {item.status || ""}
                          {item.diagnosed_date
                            ? ` · ${dateLabel(
                                item.diagnosed_date
                              )}`
                            : ""}
                        </span>

                        <p>
                          {item.description ||
                            "No description"}
                        </p>
                      </article>
                    ))
                  ) : (
                    <p className="htc-empty">
                      No medical history
                      records available.
                    </p>
                  )}
                </div>
              )}

              {                }

              {activeTab === "vitals" && (
                <div className="htc-tab-content">
                  <h3>
                    Patient Vitals
                  </h3>

                  {vitals.length ? (
                    vitals.map((v) => (
                      <div
                        key={v.id}
                        className="htc-record"
                      >
                        <strong>
                          {dateLabel(
                            v.created_at
                          )}
                        </strong>

                        <div className="htc-vitals-grid">
                          <div>
                            Temperature
                            <strong>
                              {valueOrDash(
                                v.temperature,
                                " °C"
                              )}
                            </strong>
                          </div>

                          <div>
                            BP
                            <strong>
                              {valueOrDash(
                                v.blood_pressure
                              )}
                            </strong>
                          </div>

                          <div>
                            Pulse
                            <strong>
                              {valueOrDash(
                                v.heart_rate,
                                " bpm"
                              )}
                            </strong>
                          </div>

                          <div>
                            Oxygen
                            <strong>
                              {valueOrDash(
                                v.oxygen_level,
                                "%"
                              )}
                            </strong>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="htc-empty">
                      No recorded vitals
                      available.
                    </p>
                  )}
                </div>
              )}

              {                       }

              {activeTab ===
                "prescriptions" && (
                <div className="htc-tab-content">
                  <div className="htc-section-head">
                    <h3>
                      Prescriptions
                    </h3>

                    <button
                      type="button"
                      disabled={!consultation}
                      onClick={() =>
                        setMedicineOpen(
                          (value) => !value
                        )
                      }
                    >
                      <Plus size={16} />
                      Add Medicine
                    </button>
                  </div>

                  <PrescriptionList
                    items={prescriptions}
                    onDelete={
                      removeMedicine
                    }
                  />

                  {medicineOpen &&
                    consultation && (
                      <MedicineForm
                        form={medicine}
                        setForm={setMedicine}
                        onSubmit={
                          addMedicine
                        }
                        busy={medicineBusy}
                        onCancel={() =>
                          setMedicineOpen(
                            false
                          )
                        }
                      />
                    )}

                  {!consultation && (
                    <p className="htc-small-note">
                      Create the consultation
                      first.
                    </p>
                  )}
                </div>
              )}

              {                         }

              {activeTab === "requests" && (
                <div className="htc-tab-content">
                  <h3>
                    Lab & Radiology Requests
                  </h3>

                  <p className="htc-small-note">
                    Requests are linked to
                    an existing consultation.
                  </p>

                  <div className="htc-request-grid">
                    <label>
                      Lab Test
                      <input
                        value={labTest}
                        onChange={(e) =>
                          setLabTest(
                            e.target.value
                          )
                        }
                        placeholder="e.g. CBC"
                      />

                      <button
                        type="button"
                        disabled={
                          !consultation ||
                          requestBusy
                        }
                        onClick={() =>
                          createRequest("lab")
                        }
                      >
                        Create Lab Request
                      </button>
                    </label>

                    <label>
                      Radiology Scan
                      <input
                        value={scanType}
                        onChange={(e) =>
                          setScanType(
                            e.target.value
                          )
                        }
                        placeholder="e.g. Chest X-ray"
                      />

                      <button
                        type="button"
                        disabled={
                          !consultation ||
                          requestBusy
                        }
                        onClick={() =>
                          createRequest(
                            "radiology"
                          )
                        }
                      >
                        Create Radiology Request
                      </button>
                    </label>
                  </div>

                  <div className="htc-actions">
                    <Link
                      to="/lab-requests"
                      className="htc-secondary"
                    >
                      View Lab Requests
                      <ArrowRight size={14} />
                    </Link>

                    <Link
                      to="/radiology-requests"
                      className="htc-secondary"
                    >
                      View Radiology Requests
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}

              {                  }

              {activeTab === "invoices" && (
                <div className="htc-tab-content">
                  <h3>
                    Patient Billing
                  </h3>

                  <p>
                    Invoices are managed in
                    the existing Invoices module.
                  </p>

                  <Link
                    to="/invoices"
                    className="htc-primary"
                  >
                    Open Invoices
                    <ArrowRight size={15} />
                  </Link>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function PrescriptionList({
  items,
  onDelete,
}) {
  if (!items.length) {
    return (
      <p className="htc-empty">
        No prescription medicines
        added yet.
      </p>
    );
  }

  return (
    <div className="htc-medicine-list">
      {items.map((med, index) => (
        <div
          key={med.id}
          className="htc-medicine"
        >
          <span>{index + 1}</span>

          <div>
            <strong>
              {med.medicine_name ||
                med.medicine?.name ||
                "Medicine"}
            </strong>

            <small>
              {[
                med.dosage,
                med.frequency,
                med.duration,
              ]
                .filter(Boolean)
                .join(" · ") ||
                "No dosage details"}
            </small>
          </div>

          <button
            type="button"
            title="Delete prescription"
            aria-label={`Delete ${
              med.medicine_name ||
              "medicine"
            }`}
            onClick={() =>
              onDelete(med.id)
            }
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

function MedicineForm({
  form,
  setForm,
  onSubmit,
  busy,
  onCancel,
}) {
  const field = (name) => ({
    value: form[name],
    onChange: (e) =>
      setForm((previous) => ({
        ...previous,
        [name]: e.target.value,
      })),
  });

  return (
    <form
      className="htc-medicine-form"
      onSubmit={onSubmit}
    >
      <h4>
        Add Prescription Medicine
      </h4>

      <label>
        Medicine Name *
        <input
          required
          maxLength={255}
          placeholder="Medicine name"
          {...field("medicine_name")}
        />
      </label>

      <div className="htc-inline-fields">
        <label>
          Dosage
          <input
            placeholder="500mg"
            {...field("dosage")}
          />
        </label>

        <label>
          Frequency
          <input
            placeholder="1-0-1"
            {...field("frequency")}
          />
        </label>
      </div>

      <label>
        Duration
        <input
          placeholder="5 days"
          {...field("duration")}
        />
      </label>

      <label>
        Instructions
        <textarea
          rows={2}
          {...field("instructions")}
        />
      </label>

      <div className="htc-actions">
        <button
          type="button"
          onClick={onCancel}
          className="htc-secondary"
        >
          Cancel
        </button>

        <button
          className="htc-primary"
          type="submit"
          disabled={busy}
        >
          {busy
            ? "Saving..."
            : "Add Medicine"}
        </button>
      </div>
    </form>
  );
}
