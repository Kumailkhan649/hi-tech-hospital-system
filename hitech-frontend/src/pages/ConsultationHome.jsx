import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  ClipboardList, Clock3, FileText, FlaskConical, Pencil, Plus,
  RefreshCw, Save, Search, Stethoscope, Trash2, Users, X,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { getAppointments, getAppointment } from "../api/appointments.js";
import {
  createConsultation, getConsultation, updateConsultation,
} from "../api/consultations.js";

import {
  getPatientVitals, createPatientVital, updatePatientVital, deletePatientVital,
  getPatientMedicalHistories, createPatientMedicalHistory,
  updatePatientMedicalHistory, deletePatientMedicalHistory,
} from "../api/patients.js";

import {
  getPrescriptions, createPrescription, updatePrescription, deletePrescription,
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

const EMPTY_HISTORY = {
  condition_name: "",
  description: "",
  diagnosed_date: "",
  status: "active",
};

const EMPTY_VITAL = {
  temperature: "",
  blood_pressure: "",
  heart_rate: "",
  oxygen_level: "",
  weight: "",
  height: "",
};

const STATUS = [
  ["", "All Statuses"],
  ["waiting", "Waiting"],
  ["in_progress", "In Progress"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];

const TABS = [
  ["consultation", "Consultation"],
  ["history", "Medical History"],
  ["vitals", "Vitals"],
  ["prescriptions", "Prescriptions"],
  ["requests", "Lab & Radiology"],
  ["invoices", "Invoices"],
];

const SCANS = [
  ["", "Select scan type"],
  ["xray", "X-ray"],
  ["ct_scan", "CT Scan"],
  ["mri", "MRI"],
  ["ultrasound", "Ultrasound"],
  ["echo", "Echo"],
  ["other", "Other"],
];

                                             
          
                                             

const body = (r) => r?.data?.data ?? r?.data ?? null;

const list = (r) => {
  const b = body(r);
  return Array.isArray(b) ? b : [];
};

const total = (r) => {
  const x = r?.data?.meta?.total ?? r?.data?.total;
  return x == null ? null : Number(x);
};

function apiError(err) {
  const validation = err?.response?.data?.errors;

  return (
    (validation && Object.values(validation).flat().join(" · ")) ||
    err?.response?.data?.message ||
    err?.message ||
    "Request failed."
  );
}

function shortDate(value) {
  const str = String(value ?? "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return "—";
  }

  const [y, m, d] = str.split("-").map(Number);

  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

const show = (v, unit = "") =>
  v === null || v === undefined || v === ""
    ? "—"
    : `${v}${unit}`;

const statusName = (v) =>
  STATUS.find(([k]) => k === v)?.[1] ?? v ?? "—";

const dateValue = (v) =>
  /^\d{4}-\d{2}-\d{2}/.test(String(v || ""))
    ? String(v).slice(0, 10)
    : "";

                                             
                   
                                             

function validateVital(form) {
  const numberCheck = (key, min, max, label) => {
    if (form[key] === "") return "";

    const n = Number(form[key]);

    return Number.isFinite(n) && n >= min && n <= max
      ? ""
      : `${label} must be between ${min} and ${max}.`;
  };

  const checks = [
    numberCheck("temperature", 25, 45, "Temperature (°C)"),
    numberCheck("heart_rate", 20, 250, "Heart rate"),
    numberCheck("oxygen_level", 0, 100, "Oxygen saturation"),
    numberCheck("weight", 0.5, 600, "Weight (kg)"),
    numberCheck("height", 20, 260, "Height (cm)"),
  ];

  for (const key of ["heart_rate", "oxygen_level"]) {
    if (
      form[key] !== "" &&
      !Number.isInteger(Number(form[key]))
    ) {
      checks.push(
        `${key.replace("_", " ")} must be a whole number.`
      );
    }
  }

  if (form.blood_pressure) {
    const match =
      /^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*$/.exec(
        form.blood_pressure
      );

    if (
      !match ||
      +match[1] < 50 ||
      +match[1] > 300 ||
      +match[2] < 30 ||
      +match[2] > 200 ||
      +match[1] <= +match[2]
    ) {
      checks.push(
        "Blood pressure must be like 120/80 (systolic/diastolic)."
      );
    }
  }

  return (
    checks.find(Boolean) ||
    (!Object.values(form).some((v) => v !== "")
      ? "Enter at least one vital value."
      : "")
  );
}

                                             
                          
                                             

function RecordModal({
  kind,
  initial,
  patientName,
  busy,
  error,
  onClose,
  onSave,
}) {
  const isHistory = kind === "history";
  const editing = Boolean(initial?.id);

  const [form, setForm] = useState(() => {
    const empty = isHistory ? EMPTY_HISTORY : EMPTY_VITAL;

    return Object.fromEntries(
      Object.keys(empty).map((key) => [
        key,
        key === "diagnosed_date"
          ? dateValue(initial?.[key])
          : String(initial?.[key] ?? empty[key]),
      ])
    );
  });

  const [localError, setLocalError] = useState("");

  const update = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  useEffect(() => {
    const escape = (event) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    document.addEventListener("keydown", escape);

    return () => {
      document.removeEventListener("keydown", escape);
    };
  }, [busy, onClose]);

  function submit(event) {
    event.preventDefault();
    setLocalError("");

    if (isHistory) {
      if (!form.condition_name.trim()) {
        setLocalError("Condition name is required.");
        return;
      }

      onSave({
        ...form,
        condition_name: form.condition_name.trim(),
        diagnosed_date: form.diagnosed_date || null,
      });

      return;
    }

    const invalid = validateVital(form);

    if (invalid) {
      setLocalError(invalid);
      return;
    }

    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        value === ""
          ? null
          : key === "blood_pressure"
            ? value.trim().replace(/\s/g, "")
            : Number(value),
      ])
    );

    onSave(payload);
  }

  return createPortal(
    <div
      className="htc-record-backdrop"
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
        className="htc-record-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="htc-record-title"
      >
        <header className="htc-record-dialog-head">
          <div>
            <h2 id="htc-record-title">
              {editing ? "Edit" : "Add"}{" "}
              {isHistory ? "Medical History" : "Patient Vitals"}
            </h2>

            <p>{patientName}</p>
          </div>

          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="htc-record-form-grid">
            {isHistory ? (
              <>
                <label className="htc-field-wide">
                  Condition Name *

                  <input
                    required
                    maxLength={255}
                    autoFocus
                    value={form.condition_name}
                    onChange={(e) =>
                      update("condition_name", e.target.value)
                    }
                    placeholder="e.g. Hypertension"
                  />
                </label>

                <label>
                  Diagnosed Date

                  <input
                    type="date"
                    value={form.diagnosed_date}
                    onChange={(e) =>
                      update("diagnosed_date", e.target.value)
                    }
                  />
                </label>

                <label>
                  Status

                  <select
                    value={form.status}
                    onChange={(e) =>
                      update("status", e.target.value)
                    }
                  >
                    <option value="active">Active</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>

                <label className="htc-field-wide">
                  Description

                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      update("description", e.target.value)
                    }
                    placeholder="Medical history details"
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  Temperature (°C)

                  <input
                    autoFocus
                    type="number"
                    step="0.1"
                    min="25"
                    max="45"
                    value={form.temperature}
                    onChange={(e) =>
                      update("temperature", e.target.value)
                    }
                    placeholder="37.0"
                  />
                </label>

                <label>
                  Blood Pressure (mmHg)

                  <input
                    maxLength={50}
                    value={form.blood_pressure}
                    onChange={(e) =>
                      update("blood_pressure", e.target.value)
                    }
                    placeholder="120/80"
                  />
                </label>

                <label>
                  Heart Rate (bpm)

                  <input
                    type="number"
                    step="1"
                    min="20"
                    max="250"
                    value={form.heart_rate}
                    onChange={(e) =>
                      update("heart_rate", e.target.value)
                    }
                    placeholder="75"
                  />
                </label>

                <label>
                  Oxygen Saturation (%)

                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={form.oxygen_level}
                    onChange={(e) =>
                      update("oxygen_level", e.target.value)
                    }
                    placeholder="98"
                  />
                </label>

                <label>
                  Weight (kg)

                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="600"
                    value={form.weight}
                    onChange={(e) =>
                      update("weight", e.target.value)
                    }
                    placeholder="70"
                  />
                </label>

                <label>
                  Height (cm)

                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    max="260"
                    value={form.height}
                    onChange={(e) =>
                      update("height", e.target.value)
                    }
                    placeholder="170"
                  />
                </label>

                <p className="htc-form-help htc-field-wide">
                  Values are checked before sending.
                  Existing records remain unchanged until you save.
                </p>
              </>
            )}
          </div>

          {(error || localError) && (
            <p className="htc-error" role="alert">
              {error || localError}
            </p>
          )}

          <footer className="htc-record-dialog-footer">
            <button
              type="button"
              className="htc-secondary"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="htc-primary"
              disabled={busy}
            >
              <Save size={15} />

              {busy
                ? "Saving…"
                : editing
                  ? "Save Changes"
                  : "Add Record"}
            </button>
          </footer>
        </form>
      </section>
    </div>,
    document.body
  );
}

                                             
                    
                                             

function MedicineForm({
  form,
  setForm,
  editing,
  busy,
  onSubmit,
  onCancel,
}) {
  const update = (key, value) => {
    setForm((old) => ({
      ...old,
      [key]: value,
    }));
  };

  return (
    <form
      className="htc-medicine-form"
      onSubmit={onSubmit}
    >
      <h4>
        {editing ? "Edit Medicine" : "Add Medicine"}
      </h4>

      <label>
        Medicine Name *

        <input
          required
          maxLength={255}
          value={form.medicine_name}
          onChange={(e) =>
            update("medicine_name", e.target.value)
          }
        />
      </label>

      <div className="htc-inline-fields">
        <label>
          Dosage

          <input
            maxLength={255}
            placeholder="500mg"
            value={form.dosage}
            onChange={(e) =>
              update("dosage", e.target.value)
            }
          />
        </label>

        <label>
          Frequency

          <input
            maxLength={255}
            placeholder="1-0-1"
            value={form.frequency}
            onChange={(e) =>
              update("frequency", e.target.value)
            }
          />
        </label>
      </div>

      <label>
        Duration

        <input
          maxLength={255}
          placeholder="5 days"
          value={form.duration}
          onChange={(e) =>
            update("duration", e.target.value)
          }
        />
      </label>

      <label>
        Instructions

        <textarea
          maxLength={2000}
          rows={2}
          value={form.instructions}
          onChange={(e) =>
            update("instructions", e.target.value)
          }
        />
      </label>

      <div className="htc-actions">
        <button
          type="button"
          className="htc-secondary"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>

        <button
          className="htc-primary"
          type="submit"
          disabled={busy}
        >
          {busy
            ? "Saving…"
            : editing
              ? "Update Medicine"
              : "Add Medicine"}
        </button>
      </div>
    </form>
  );
}

                                             
                    
                                             

export default function ConsultationHome() {
  const { user } = useAuth();

  const role =
    typeof user?.role === "object"
      ? user.role?.slug
      : user?.role;

  const canWrite = [
    "super-admin",
    "admin",
    "manager",
    "doctor",
  ].includes(role);

  const canDelete = [
    "super-admin",
    "admin",
    "manager",
  ].includes(role);

  const canReadVitals = canWrite;

  const reducedMotion = useReducedMotion();

                     

  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

                   

  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [appointments, setAppointments] = useState([]);
  const [appointmentTotal, setAppointmentTotal] = useState(null);
  const [counts, setCounts] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

                        

  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [consultation, setConsultation] = useState(null);

                     

  const [notes, setNotes] = useState(EMPTY_NOTES);
  const [savedNotes, setSavedNotes] = useState(EMPTY_NOTES);
  const [vitals, setVitals] = useState([]);
  const [histories, setHistories] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const [activeTab, setActiveTab] = useState("consultation");
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

                       

  const [medicineOpen, setMedicineOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [medicine, setMedicine] = useState(EMPTY_MEDICINE);
  const [medicineBusy, setMedicineBusy] = useState(false);

                      

  const [labTest, setLabTest] = useState("");
  const [scanType, setScanType] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);

               

  const [refreshKey, setRefreshKey] = useState(0);

                             

  const [recordModal, setRecordModal] = useState(null);
  const [recordBusy, setRecordBusy] = useState(false);
  const [recordError, setRecordError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [vitalsError, setVitalsError] = useState("");

  const dirty =
    JSON.stringify(notes) !== JSON.stringify(savedNotes);

  const reload = () => {
    setRefreshKey((n) => n + 1);
  };

                                               
                      
                                               

  useEffect(() => {
    let active = true;

    setLoadingList(true);
    setListError("");

    getAppointments({
      page,
      ...(date && { date }),
      ...(status && { status }),
    })
      .then((response) => {
        if (!active) return;

        const records = list(response);

        const pages = Math.max(
          1,
          Number(
            response?.data?.meta?.last_page ??
              response?.data?.last_page ??
              1
          )
        );

        if (page > pages) {
          setPage(pages);
          return;
        }

        setAppointments(records);
        setAppointmentTotal(total(response));
        setLastPage(pages);

        setSelectedId((id) =>
          records.some(
            (a) => String(a.id) === String(id)
          )
            ? id
            : records[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) {
          setAppointments([]);
          setSelectedId(null);
          setListError(apiError(err));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingList(false);
        }
      });

    return () => {
      active = false;
    };
  }, [page, date, status, refreshKey]);

                                               
               
                                               

  useEffect(() => {
    let active = true;

    Promise.allSettled(
      ["", "in_progress", "completed", "waiting"].map(
        (s) =>
          getAppointments({
            page: 1,
            ...(date && { date }),
            ...(s && { status: s }),
          })
      )
    ).then((res) => {
      if (!active) return;

      const vals = res.map((r) =>
        r.status === "fulfilled" ? total(r.value) : null
      );

      setCounts({
        all: vals[0],
        in_progress: vals[1],
        completed: vals[2],
        waiting: vals[3],
      });
    });

    return () => {
      active = false;
    };
  }, [date, refreshKey]);

                                               
                        
                                               

  useEffect(() => {
    setRecordModal(null);
    setMedicineOpen(false);
    setEditingMedicine(null);

    if (!selectedId) {
      setSelected(null);
      setConsultation(null);
      setNotes(EMPTY_NOTES);
      setSavedNotes(EMPTY_NOTES);
      setVitals([]);
      setHistories([]);
      setPrescriptions([]);
      return;
    }

    let active = true;

    setDetailLoading(true);
    setDetailError("");
    setHistoryError("");
    setVitalsError("");
    setSelected(null);

    getAppointment(selectedId)
      .then(async (response) => {
        if (!active) return;

        const appointment = body(response);

        setSelected(appointment);

        const patientId = appointment?.patient?.id;
        const consultationId = appointment?.consultation?.id;

        const results = await Promise.allSettled([
          consultationId
            ? getConsultation(consultationId)
            : Promise.resolve(null),

          patientId && canReadVitals
            ? getPatientVitals(patientId)
            : Promise.resolve(null),

          patientId
            ? getPatientMedicalHistories(patientId)
            : Promise.resolve(null),

          consultationId
            ? getPrescriptions(consultationId)
            : Promise.resolve(null),
        ]);

        if (!active) return;

        const record =
          results[0].status === "fulfilled"
            ? body(results[0].value)
            : null;

        setConsultation(record);

        const nextNotes = Object.fromEntries(
          Object.keys(EMPTY_NOTES).map((key) => [
            key,
            record?.[key] ?? "",
          ])
        );

        setNotes(nextNotes);
        setSavedNotes(nextNotes);

        setVitals(
          results[1].status === "fulfilled"
            ? list(results[1].value)
            : []
        );

        setHistories(
          results[2].status === "fulfilled"
            ? list(results[2].value)
            : []
        );

        if (results[1].status === "rejected") {
          setVitalsError(apiError(results[1].reason));
        }

        if (results[2].status === "rejected") {
          setHistoryError(apiError(results[2].reason));
        }

        const rx =
          results[3].status === "fulfilled"
            ? results[3].value?.data
            : null;

        setPrescriptions(
          Array.isArray(rx?.prescriptions)
            ? rx.prescriptions
            : Array.isArray(record?.prescriptions)
              ? record.prescriptions
              : []
        );

        if (
          consultationId &&
          results[0].status === "rejected"
        ) {
          setDetailError(apiError(results[0].reason));
        }
      })
      .catch((err) => {
        if (active) setDetailError(apiError(err));
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, refreshKey, canReadVitals]);

                                               
                          
                                               

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    return q
      ? appointments.filter((a) =>
          [
            a.patient?.full_name,
            a.patient?.patient_id,
            a.patient?.phone,
            a.doctor?.name,
            a.id,
          ].some((v) =>
            String(v ?? "").toLowerCase().includes(q)
          )
        )
      : appointments;
  }, [appointments, search]);

  async function confirmUnsaved() {
    return (
      !dirty ||
      await requestSiteConfirm("Discard unsaved clinical notes?")
    );
  }

  async function choose(id) {
    if (
      String(id) !== String(selectedId) &&
      await confirmUnsaved()
    ) {
      setSelectedId(id);
      setActiveTab("consultation");
      setSuccess("");
    }
  }

  async function filterWith(callback) {
    if (await confirmUnsaved()) {
      callback();
      setPage(1);
    }
  }

  const changeNote = (key, value) =>
    setNotes((old) => ({
      ...old,
      [key]: value,
    }));

                                               
                        
                                               

  async function saveNotes(event) {
    event.preventDefault();

    if (
      !canWrite ||
      !selected ||
      saving ||
      selected.status === "cancelled"
    ) {
      return;
    }

    if (!consultation && selected.consultation?.id) {
      setDetailError(
        "Existing consultation could not be loaded. Refresh before saving."
      );
      return;
    }

    if (
      !consultation &&
      !await requestSiteConfirm(
        "Creating a consultation marks this appointment Completed. Continue?"
      )
    ) {
      return;
    }

    setSaving(true);
    setDetailError("");
    setSuccess("");

    try {
      if (consultation) {
        await updateConsultation(consultation.id, notes);
      } else {
        await createConsultation(selected.id, notes);
      }

      setSuccess(
        consultation
          ? "Clinical notes saved successfully."
          : "Consultation created and appointment completed."
      );

      reload();
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setSaving(false);
    }
  }

                                               
                                       
                                               

  function openMedicine(item = null) {
    setEditingMedicine(item);

    setMedicine(
      Object.fromEntries(
        Object.keys(EMPTY_MEDICINE).map((key) => [
          key,
          String(item?.[key] ?? ""),
        ])
      )
    );

    setMedicineOpen(true);
  }

  async function saveMedicine(event) {
    event.preventDefault();

    if (!consultation || medicineBusy || !canWrite) {
      return;
    }

    setMedicineBusy(true);
    setDetailError("");
    setSuccess("");

    try {
      if (editingMedicine) {
        await updatePrescription(
          editingMedicine.id,
          medicine
        );
      } else {
        await createPrescription(
          consultation.id,
          medicine
        );
      }

      setMedicineOpen(false);
      setEditingMedicine(null);
      reload();
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setMedicineBusy(false);
    }
  }

  async function removeMedicine(id) {
    if (
      !canWrite ||
      medicineBusy ||
      !await requestSiteConfirm("Delete this prescription?")
    ) {
      return;
    }

    setMedicineBusy(true);
    setDetailError("");

    try {
      await deletePrescription(id);
      reload();
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setMedicineBusy(false);
    }
  }

                                               
                             
                                               

  async function createRequest(kind) {
    if (!consultation || !canWrite || requestBusy) {
      return;
    }

    const value =
      kind === "lab" ? labTest.trim() : scanType;

    if (!value) {
      setDetailError(
        "Enter a lab test or choose a scan type."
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

                                               
                                  
                                               

  const patientId = selected?.patient?.id;

  function openRecord(kind, item = null) {
    if (!canWrite || !patientId) return;

    setRecordError("");
    setSuccess("");

    setRecordModal({
      kind,
      item,
      patientId,
    });
  }

  async function refreshRecords(kind, id) {
    if (kind === "history") {
      const res = await getPatientMedicalHistories(id);
      return list(res);
    }

    const res = await getPatientVitals(id);
    return list(res);
  }

  async function saveRecord(payload) {
    if (!recordModal || recordBusy || !canWrite) {
      return;
    }

    const {
      kind,
      item,
      patientId: pid,
    } = recordModal;

    setRecordBusy(true);
    setRecordError("");

    try {
      if (kind === "history") {
        if (item) {
          await updatePatientMedicalHistory(
            pid,
            item.id,
            payload
          );
        } else {
          await createPatientMedicalHistory(pid, payload);
        }
      } else {
        if (item) {
          await updatePatientVital(
            pid,
            item.id,
            payload
          );
        } else {
          await createPatientVital(pid, payload);
        }
      }

      setRecordModal(null);

      setSuccess(
        `${
          kind === "history"
            ? "Medical history"
            : "Vitals"
        } ${
          item ? "updated" : "added"
        } successfully.`
      );

                                     
                                               

      try {
        const updated = await refreshRecords(kind, pid);

        if (kind === "history") {
          setHistories(updated);
          setHistoryError("");
        } else {
          setVitals(updated);
          setVitalsError("");
        }
      } catch (refreshError) {
        if (kind === "history") {
          setHistoryError(
            `Saved, but unable to reload: ${apiError(refreshError)}`
          );
        } else {
          setVitalsError(
            `Saved, but unable to reload: ${apiError(refreshError)}`
          );
        }
      }
    } catch (err) {
      setRecordError(apiError(err));
    } finally {
      setRecordBusy(false);
    }
  }

  async function deleteRecord(kind, item) {
    if (
      !canDelete ||
      !patientId ||
      !item?.id ||
      recordBusy
    ) {
      return;
    }

    if (
      !await requestSiteConfirm(
        `Delete this ${
          kind === "history"
            ? "medical history"
            : "vitals"
        } record? This cannot be undone.`
      )
    ) {
      return;
    }

    setRecordBusy(true);
    setDetailError("");
    setSuccess("");

    try {
      if (kind === "history") {
        await deletePatientMedicalHistory(
          patientId,
          item.id
        );
      } else {
        await deletePatientVital(
          patientId,
          item.id
        );
      }

      const updated = await refreshRecords(
        kind,
        patientId
      );

      if (kind === "history") {
        setHistories(updated);
        setHistoryError("");
      } else {
        setVitals(updated);
        setVitalsError("");
      }

      setSuccess("Record deleted successfully.");
    } catch (err) {
      setDetailError(apiError(err));
    } finally {
      setRecordBusy(false);
    }
  }

                                               
                    
                                               

  const latest = vitals[0] || {};

  const KPI = [
    ["All Appointments", counts?.all, Users, "blue"],
    ["In Progress", counts?.in_progress, Clock3, "sky"],
    ["Completed", counts?.completed, CheckCircle2, "green"],
    ["Waiting", counts?.waiting, CalendarDays, "violet"],
  ];

  const MedicineRows = () =>
    prescriptions.length ? (
      <div className="htc-medicine-list">
        {prescriptions.map((m, i) => (
          <div className="htc-medicine" key={m.id}>
            <span>{i + 1}</span>

            <div>
              <strong>
                {m.medicine_name ||
                  m.medicine?.name ||
                  "Medicine"}
              </strong>

              <small>
                {[
                  m.dosage,
                  m.frequency,
                  m.duration,
                ]
                  .filter(Boolean)
                  .join(" · ") || "No dosage details"}
              </small>
            </div>

            {canWrite && (
              <div className="htc-record-actions">
                <button
                  type="button"
                  title="Edit medicine"
                  onClick={() => openMedicine(m)}
                >
                  <Pencil size={15} />
                </button>

                <button
                  type="button"
                  title="Delete medicine"
                  disabled={medicineBusy}
                  onClick={() =>
                    removeMedicine(m.id)
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    ) : (
      <p className="htc-empty">
        No prescription medicines added yet.
      </p>
    );

  const vitalCards = (v) => (
    <div className="htc-vitals-grid">
      <div>
        <span>Temperature</span>
        <strong>{show(v.temperature, " °C")}</strong>
      </div>

      <div>
        <span>Blood Pressure</span>
        <strong>{show(v.blood_pressure)}</strong>
      </div>

      <div>
        <span>Heart Rate</span>
        <strong>{show(v.heart_rate, " bpm")}</strong>
      </div>

      <div>
        <span>Oxygen</span>
        <strong>{show(v.oxygen_level, "%")}</strong>
      </div>
    </div>
  );

                                               
              
                                               

  return (
    <div className="htc-page">

      {          }

      <section className="htc-hero">
        <div>
          <nav className="htc-crumb">
            <Link to="/dashboard">Dashboard</Link>
            <ChevronRight size={15} />
            <strong>Consultation</strong>
          </nav>

          <h1>Consultations</h1>

          <p>
            Manage consultations, medical records,
            prescriptions and follow-ups.
          </p>
        </div>

      </section>

      {                }

      <section
        className="htc-stats"
        aria-label="Appointment statistics"
      >
        {KPI.map(([name, value, Icon, tone]) => (
          <motion.article
            key={name}
            className={`htc-stat htc-${tone}`}
            whileHover={
              reducedMotion
                ? undefined
                : { y: -3 }
            }
          >
            <span className="htc-stat-icon">
              <Icon size={24} />
            </span>

            <div>
              <small>
                {date && name === "All Appointments"
                  ? "Selected-day Appointments"
                  : name}
              </small>

              <strong>
                {value == null
                  ? "—"
                  : value.toLocaleString("en-PK")}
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
        ))}
      </section>

      {                    }

      <section className="htc-toolbar">
        <div className="htc-toolbar-top">
          <strong>Patient Consultations</strong>

          <div className="htc-tools-right">
            <button
              type="button"
              onClick={async () => {
                if (await confirmUnsaved()) reload();
              }}
            >
              <RefreshCw size={15} />
              Refresh
            </button>

            <Link
              to="/appointments"
              className="htc-primary"
            >
              <Plus size={16} />
              Appointments
            </Link>
          </div>
        </div>

        <div className="htc-filters">
          <label>
            <CalendarDays size={16} />

            <input
              aria-label="Appointment date"
              type="date"
              value={date}
              onChange={async (e) =>
                await filterWith(() =>
                  setDate(e.target.value)
                )
              }
            />
          </label>

          <label>
            <Search size={16} />

            <input
              aria-label="Search consultations"
              type="search"
              placeholder="Search patient name, phone or ID..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />
          </label>

          <select
            aria-label="Filter status"
            value={status}
            onChange={async (e) =>
              await filterWith(() =>
                setStatus(e.target.value)
              )
            }
          >
            {STATUS.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={async () =>
              await filterWith(() => {
                setDate("");
                setStatus("");
                setSearch("");
              })
            }
          >
            All Dates / Reset
          </button>
        </div>
      </section>

      {               }

      <div className="htc-workspace">

        {                       }

        <aside className="htc-patients">
          <div className="htc-section-head">
            <h2>
              {date
                ? shortDate(date)
                : "All Dates"}{" "}
              · Patients
            </h2>

            <span>
              {appointmentTotal ?? "—"} records
            </span>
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
          ) : !visible.length ? (
            <p className="htc-empty">
              No appointments found.
              Try All Dates / Reset.
            </p>
          ) : (
            <div className="htc-patient-list">
              {visible.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  className={`htc-patient ${
                    String(selectedId) === String(a.id)
                      ? "active"
                      : ""
                  }`}
                  onClick={async () => await choose(a.id)}
                >
                  <span className="htc-patient-time">
                    {a.appointment_time || "—"}
                  </span>

                  <span className="htc-avatar">
                    {initials(
                      a.patient?.full_name
                    )}
                  </span>

                  <span className="htc-patient-name">
                    <strong>
                      {a.patient?.full_name || "Patient"}
                    </strong>

                    <small>
                      {a.patient?.patient_id ||
                        `Appointment #${a.id}`}
                    </small>
                  </span>

                  <span
                    className={`htc-status htc-status-${a.status}`}
                  >
                    {statusName(a.status)}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="htc-pagination">
            <button
              aria-label="Previous page"
              type="button"
              disabled={loadingList || page <= 1}
              onClick={async () => {
                if (await confirmUnsaved()) {
                  setPage((p) => p - 1);
                }
              }}
            >
              <ChevronLeft size={16} />
            </button>

            <span>
              Page {page} / {lastPage}
            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={
                loadingList || page >= lastPage
              }
              onClick={async () => {
                if (await confirmUnsaved()) {
                  setPage((p) => p + 1);
                }
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <></>
        </aside>

        {                     }

        <main className="htc-detail">
          {!selectedId ? (
            <div className="htc-placeholder">
              <Stethoscope size={34} />
              <h2>Select a patient</h2>
              <p>
                Choose an appointment from the left.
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

              <header className="htc-patient-header">
                <span className="htc-big-avatar">
                  {initials(
                    selected.patient?.full_name
                  )}
                </span>

                <div className="htc-identity">
                  <h2>
                    {selected.patient?.full_name ||
                      "Patient"}
                  </h2>

                  <small>
                    {selected.patient?.patient_id ||
                      `Patient #${patientId ?? "—"}`}
                  </small>
                </div>

                <span
                  className={`htc-status htc-status-${selected.status}`}
                >
                  {statusName(selected.status)}
                </span>

                <div className="htc-patient-meta">
                  <strong>
                    {selected.doctor?.name || "Doctor"}
                  </strong>

                  <span>
                    {shortDate(
                      selected.appointment_date
                    )}{" "}
                    · {selected.appointment_time || "—"}
                  </span>

                  <span>
                    {selected.patient?.phone ||
                      "No phone recorded"}
                  </span>
                </div>
              </header>

              {          }

              <div
                className="htc-tabs"
                role="tablist"
                aria-label="Consultation sections"
              >
                {TABS.map(([key, name]) => (
                  <button
                    type="button"
                    key={key}
                    role="tab"
                    aria-selected={activeTab === key}
                    className={
                      activeTab === key ? "active" : ""
                    }
                    onClick={() => setActiveTab(key)}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {detailError && (
                <p
                  className="htc-error"
                  role="alert"
                >
                  {detailError}
                </p>
              )}

              {success && (
                <p
                  className="htc-success"
                  role="status"
                >
                  {success}
                </p>
              )}

              {                      }

              {activeTab === "consultation" && (
                <div className="htc-detail-columns">
                  <form
                    className="htc-notes"
                    onSubmit={saveNotes}
                  >
                    <div className="htc-section-head">
                      <h3>
                        <ClipboardList size={18} />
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
                        value={notes.symptoms}
                        onChange={(e) =>
                          changeNote(
                            "symptoms",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      History / Additional Notes

                      <textarea
                        rows={3}
                        value={notes.notes}
                        onChange={(e) =>
                          changeNote(
                            "notes",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <h4>Latest Recorded Vitals</h4>

                    {vitalCards(latest)}

                    <label>
                      Examination Findings

                      <textarea
                        rows={3}
                        value={notes.examination_notes}
                        onChange={(e) =>
                          changeNote(
                            "examination_notes",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      Diagnosis

                      <input
                        value={notes.diagnosis}
                        onChange={(e) =>
                          changeNote(
                            "diagnosis",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      Treatment Plan

                      <textarea
                        rows={3}
                        value={notes.treatment_plan}
                        onChange={(e) =>
                          changeNote(
                            "treatment_plan",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <div className="htc-actions">
                      <Link
                        className="htc-secondary"
                        to={`/consultation/${selected.id}`}
                      >
                        <FileText size={15} />
                        Full Consultation
                      </Link>

                      {canWrite && (
                        <button
                          className="htc-primary"
                          type="submit"
                          disabled={
                            saving ||
                            selected.status === "cancelled" ||
                            (
                              !!selected.consultation?.id &&
                              !consultation
                            )
                          }
                        >
                          <Save size={15} />

                          {saving
                            ? "Saving…"
                            : consultation
                              ? "Save Changes"
                              : "Create & Complete"}
                        </button>
                      )}
                    </div>

                    {!consultation && (
                      <p className="htc-warning">
                        Creating a consultation marks
                        the appointment Completed.
                        Your backend has no draft API.
                      </p>
                    )}
                  </form>

                  {                             }

                  <aside className="htc-prescription-side">
                    <div className="htc-section-head">
                      <h3>Prescription</h3>

                      {canWrite && (
                        <button
                          type="button"
                          disabled={!consultation}
                          onClick={() =>
                            medicineOpen
                              ? setMedicineOpen(false)
                              : openMedicine()
                          }
                        >
                          <Plus size={15} />
                          Add Medicine
                        </button>
                      )}
                    </div>

                    <MedicineRows />

                    {medicineOpen && consultation && (
                      <MedicineForm
                        form={medicine}
                        setForm={setMedicine}
                        editing={!!editingMedicine}
                        onSubmit={saveMedicine}
                        busy={medicineBusy}
                        onCancel={() =>
                          setMedicineOpen(false)
                        }
                      />
                    )}

                    {!consultation && (
                      <p className="htc-small-note">
                        Create a consultation before
                        prescribing medicine.
                      </p>
                    )}

                    <div className="htc-requests-shortcut">
                      <h3>Clinical Actions</h3>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveTab("requests")
                        }
                      >
                        <FlaskConical size={17} />
                        Lab / Radiology Request
                        <ArrowRight size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveTab("prescriptions")
                        }
                      >
                        <FileText size={17} />
                        Manage Prescriptions
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </aside>
                </div>
              )}

              {                         }

              {activeTab === "history" && (
                <section className="htc-tab-content">
                  <div className="htc-record-heading">
                    <h3>Patient Medical History</h3>

                    {canWrite && (
                      <button
                        type="button"
                        className="htc-primary"
                        onClick={() =>
                          openRecord("history")
                        }
                      >
                        <Plus size={16} />
                        Add History
                      </button>
                    )}
                  </div>

                  {historyError && (
                    <p className="htc-error">
                      {historyError}
                    </p>
                  )}

                  {histories.length ? (
                    histories.map((h) => (
                      <article
                        className="htc-record"
                        key={h.id}
                      >
                        <div className="htc-record-line">
                          <div>
                            <strong>
                              {h.condition_name ||
                                "Condition"}
                            </strong>

                            <span>
                              {h.status || ""}

                              {h.diagnosed_date
                                ? ` · ${shortDate(h.diagnosed_date)}`
                                : ""}
                            </span>
                          </div>

                          <div className="htc-record-actions">
                            {canWrite && (
                              <button
                                type="button"
                                title="Edit history"
                                onClick={() =>
                                  openRecord("history", h)
                                }
                              >
                                <Pencil size={16} />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                title="Delete history"
                                disabled={recordBusy}
                                onClick={() =>
                                  deleteRecord("history", h)
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>

                        <p>
                          {h.description ||
                            "No description recorded."}
                        </p>
                      </article>
                    ))
                  ) : (
                    !historyError && (
                      <p className="htc-empty">
                        No medical history records.
                      </p>
                    )
                  )}
                </section>
              )}

              {                }

              {activeTab === "vitals" && (
                <section className="htc-tab-content">
                  <div className="htc-record-heading">
                    <h3>Patient Vitals</h3>

                    {canWrite && (
                      <button
                        type="button"
                        className="htc-primary"
                        onClick={() =>
                          openRecord("vital")
                        }
                      >
                        <Plus size={16} />
                        Add Vitals
                      </button>
                    )}
                  </div>

                  {vitalsError && (
                    <p className="htc-error">
                      {vitalsError}
                    </p>
                  )}

                  {vitals.length ? (
                    vitals.map((v) => (
                      <article
                        className="htc-record"
                        key={v.id}
                      >
                        <div className="htc-record-line">
                          <strong>
                            {shortDate(v.created_at)}
                          </strong>

                          <div className="htc-record-actions">
                            {canWrite && (
                              <button
                                type="button"
                                title="Edit vitals"
                                onClick={() =>
                                  openRecord("vital", v)
                                }
                              >
                                <Pencil size={16} />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                title="Delete vitals"
                                disabled={recordBusy}
                                onClick={() =>
                                  deleteRecord("vital", v)
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>

                        {vitalCards(v)}

                        <p className="htc-vitals-extra">
                          Weight: {show(v.weight, " kg")} ·
                          Height: {show(v.height, " cm")}
                        </p>
                      </article>
                    ))
                  ) : (
                    !vitalsError && (
                      <p className="htc-empty">
                        No vitals recorded.
                      </p>
                    )
                  )}
                </section>
              )}

              {                       }

              {activeTab === "prescriptions" && (
                <section className="htc-tab-content">
                  <div className="htc-record-heading">
                    <h3>Prescriptions</h3>

                    {canWrite && (
                      <button
                        type="button"
                        className="htc-primary"
                        disabled={!consultation}
                        onClick={() =>
                          medicineOpen
                            ? setMedicineOpen(false)
                            : openMedicine()
                        }
                      >
                        <Plus size={16} />
                        Add Medicine
                      </button>
                    )}
                  </div>

                  <MedicineRows />

                  {medicineOpen && consultation && (
                    <MedicineForm
                      form={medicine}
                      setForm={setMedicine}
                      editing={!!editingMedicine}
                      busy={medicineBusy}
                      onSubmit={saveMedicine}
                      onCancel={() =>
                        setMedicineOpen(false)
                      }
                    />
                  )}

                  {!consultation && (
                    <p className="htc-small-note">
                      Create a consultation first.
                    </p>
                  )}
                </section>
              )}

              {                         }

              {activeTab === "requests" && (
                <section className="htc-tab-content">
                  <h3>Lab & Radiology Requests</h3>

                  <p className="htc-small-note">
                    These require an existing consultation.
                  </p>

                  <div className="htc-request-grid">
                    <label>
                      Lab Test

                      <input
                        maxLength={255}
                        placeholder="e.g. CBC"
                        value={labTest}
                        onChange={(e) =>
                          setLabTest(e.target.value)
                        }
                      />

                      {canWrite && (
                        <button
                          type="button"
                          disabled={!consultation || requestBusy}
                          onClick={() =>
                            createRequest("lab")
                          }
                        >
                          Create Lab Request
                        </button>
                      )}
                    </label>

                    <label>
                      Radiology Scan

                      <select
                        value={scanType}
                        onChange={(e) =>
                          setScanType(e.target.value)
                        }
                      >
                        {SCANS.map(([v, name]) => (
                          <option
                            key={v}
                            value={v}
                          >
                            {name}
                          </option>
                        ))}
                      </select>

                      {canWrite && (
                        <button
                          type="button"
                          disabled={!consultation || requestBusy}
                          onClick={() =>
                            createRequest("radiology")
                          }
                        >
                          Create Radiology Request
                        </button>
                      )}
                    </label>
                  </div>

                  <div className="htc-actions">
                    <Link
                      className="htc-secondary"
                      to="/lab-requests"
                    >
                      View Lab Requests
                      <ArrowRight size={14} />
                    </Link>

                    <Link
                      className="htc-secondary"
                      to="/radiology-requests"
                    >
                      View Radiology
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </section>
              )}

              {                  }

              {activeTab === "invoices" && (
                <section className="htc-tab-content">
                  <h3>Patient Billing</h3>

                  <p>
                    Invoice creation and payments
                    are handled by the existing
                    Invoices module.
                  </p>

                  <Link
                    to="/invoices"
                    className="htc-primary"
                  >
                    Open Invoices
                    <ArrowRight size={15} />
                  </Link>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {                  }

      {recordModal && (
        <RecordModal
          key={`${recordModal.kind}-${recordModal.item?.id || "new"}-${recordModal.patientId}`}
          kind={recordModal.kind}
          initial={recordModal.item}
          patientName={
            selected?.patient?.full_name || "Patient"
          }
          busy={recordBusy}
          error={recordError}
          onClose={() => {
            if (!recordBusy) {
              setRecordModal(null);
            }
          }}
          onSave={saveRecord}
        />
      )}
    </div>
  );
}