
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  Users,
  CalendarCheck,
  FlaskConical,
  PackageX,
  HeartPulse,
  Wallet,
  BarChart3,
  Heart,
  UserRoundPlus,
  CalendarPlus,
  Receipt,
  ArrowRight,
  X,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { DashboardQuickActionContext } from "../context/DashboardQuickActionContext.jsx";
import { getDashboardReport } from "../api/reports.js";
import { getPhysiotherapyPlans } from "../api/physiotherapy.js";
import { getDailyReport } from "../api/payments.js";
import {
  getAppointments,
  createAppointment,
} from "../api/appointments.js";
import {
  getLabRequests,
  createLabRequest,
} from "../api/labRequests.js";
import { getMedicines } from "../api/medicines.js";
import { getDoctors } from "../api/doctors.js";
import {
  getPatients,
  createPatient,
} from "../api/patients.js";
import { createInvoice } from "../api/invoices.js";

import DashboardAppointments from "../components/DashboardAppointments.jsx";
import RoleDashboardOverview from '../components/RoleDashboardOverview.jsx'; // HITECH_STEP41_ALL_ROLE_DASHBOARDS
import DashboardLiveClock from '../components/performance/DashboardLiveClock.jsx';
import { lazy, Suspense } from 'react';

import "./dashboard.css";
import "./dashboard-step4.css";
import "./dashboard-quickactions.css";
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                            
                   
                                            

// HITECH_PERF_STEP24_DASHBOARD: keep notification activity code in an async chunk.
const RecentActivities = lazy(() => import('../components/RecentActivities.jsx'));

const welcomeText = {
  manager: "Operational overview across all departments.",
  doctor: "Your appointments and patient consultations.",
  receptionist:
    "Register patients and manage appointment bookings.",
  pharmacist: "Manage medicine inventory and dispensing.",
  cashier: "Handle invoices, payments and daily collections.",
  laboratory_assistant:
    "Process lab test requests and upload results.",
  radiology_technician:
    "Manage radiology scans and imaging.",
  radiologist:
    "Review scans and prepare radiology reports.",
  physiotherapist:
    "Manage physiotherapy plans and sessions.",
};

                                            
                           
                                            

const actions = [
  {
    id: "patient",
    title: "New Patient",
    icon: UserRoundPlus,
    roles: ["super-admin", "admin", "manager", "receptionist"],
  },
  {
    id: "appointment",
    title: "New Appointment",
    icon: CalendarPlus,
    roles: [
      "super-admin",
      "admin",
      "manager",
      "receptionist",
      "doctor",
    ],
  },
  {
    id: "lab",
    title: "Lab Request",
    icon: FlaskConical,
    roles: ["super-admin", "admin", "manager", "doctor"],
  },
  {
    id: "invoice",
    title: "Generate Invoice",
    icon: Receipt,
    roles: ["super-admin", "admin", "manager", "cashier", 'receptionist'],
  },
];

                                            
              
                                            

const blankForms = {
  patient: {
    full_name: "",
    phone: "",
    gender: "",
    date_of_birth: "",
    blood_group: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    address: "",
    medical_history: "",
  },
  appointment: {
    patient_id: "",
    doctor_id: "",
    appointment_date: "",
    appointment_time: "",
  },
  lab: {
    consultation_id: "",
    test_type: "",
  },
  invoice: {
    patient_id: "",
    item_type: "consultation",
    description: "",
    amount: "",
    discount_amount: "",
    notes: "",
  },
};

                                            
          
                                            

function pkDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (key) =>
    parts.find((p) => p.type === key)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatValue(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  const n = Number(value);

  return Number.isFinite(n)
    ? n.toLocaleString("en-PK")
    : "—";
}

function getCollectionTotal(response) {
  return (
    response?.data?.meta?.total ??
    response?.data?.total ??
    null
  );
}

function comparisonLabel(comparison) {
  if (!comparison) return "Comparison unavailable";

  if (comparison.percent === null) {
    return "No previous baseline";
  }

  const n = Number(comparison.percent);

  if (!Number.isFinite(n)) {
    return "Comparison unavailable";
  }

  if (n === 0) return "0% change";

  return `${n > 0 ? "+" : ""}${n}%`;
}

function getErrorMessage(err) {
  const data = err?.response?.data;
  const errors = data?.errors;

  const details =
    errors && typeof errors === "object"
      ? Object.values(errors)
          .flat()
          .map(String)
          .join(" · ")
      : "";

  return [
    data?.message ||
      err?.message ||
      "Could not save. Please try again.",
    details,
  ]
    .filter(Boolean)
    .join(" — ");
}

                                            
                 
                                            

function KpiSparkline({ values, label }) {
  if (!Array.isArray(values) || values.length < 2) {
    return null;
  }

  const nums = values.map(Number);

  if (nums.some((n) => !Number.isFinite(n))) {
    return null;
  }

  const width = 112;
  const height = 44;
  const padding = 4;

  const lo = Math.min(...nums);
  const range = Math.max(...nums) - lo;

  const points = nums.map((v, i) => [
    padding +
      (i * (width - padding * 2)) /
        (nums.length - 1),
    range === 0
      ? height / 2
      : height -
        padding -
        ((v - lo) / range) *
          (height - padding * 2),
  ]);

  const polygon = `
    M ${points[0][0]} ${height}
    L ${points.map(([x, y]) => `${x} ${y}`).join(" L ")}
    L ${points.at(-1)[0]} ${height}
    Z
  `;

  return (
    <div
      className="ht-kpi-sparkline"
      role="img"
      aria-label={label}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <path
          d={polygon}
          fill="currentColor"
          fillOpacity="0.10"
        />

        <polyline
          points={points
            .map(([x, y]) => `${x},${y}`)
            .join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <small>{label}</small>
    </div>
  );
}

                                            
               
                                            

function SummaryCard({
  icon: Icon,
  label,
  value,
  comparison,
  color,
  suffix = "",
  unavailable = false,
}) {
  return (
    <div
      className={`ht-summary-item ht-summary-item--${color}`}
    >
      <Icon size={23} aria-hidden="true" />

      <div>
        <strong>
          {unavailable
            ? "—"
            : `${formatValue(value)}${suffix}`}
        </strong>

        <span>{label}</span>

        <small>
          {unavailable
            ? "No feedback data yet"
            : comparisonLabel(comparison)}
        </small>
      </div>
    </div>
  );
}

                                            
                
                                            

function PatientChart({ series = [] }) {
  if (!series.length) {
    return (
      <p className="ht-chart-empty">
        No chart data is available.
      </p>
    );
  }

  const max = Math.max(
    1,
    ...series.map((p) => Number(p.value) || 0)
  );

  const step = Math.max(1, Math.ceil(max / 4));
  const ceiling = step * 4;
  const ticks = [ceiling, step * 3, step * 2, step, 0];

  return (
    <>
      <div className="ht-patient-chart">
        <div
          className="ht-chart-axis"
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div
          className="ht-chart-scroll"
          tabIndex={0}
          aria-label="Daily patient registrations. Scroll for more dates."
        >
          <div
            className="ht-chart-columns"
            style={{
              gridTemplateColumns: `repeat(${series.length}, minmax(28px, 1fr))`,
              minWidth:
                series.length > 7 ? "960px" : 0,
            }}
          >
            {series.map((point) => {
              const value = Math.max(
                0,
                Number(point.value) || 0
              );

              return (
                <div
                  className="ht-chart-column"
                  key={point.date}
                  aria-label={`${point.date}: ${value} new patients`}
                >
                  <div
                    className="ht-chart-bar-space"
                    aria-hidden="true"
                  >
                    <span className="ht-chart-value">
                      {value}
                    </span>

                    <div
                      className="ht-chart-bar"
                      style={{
                        height: `${
                          (value / ceiling) * 100
                        }%`,
                      }}
                      title={`${point.date}: ${value} new patients`}
                    />
                  </div>

                  <span
                    className="ht-chart-label"
                    aria-hidden="true"
                  >
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {!series.some(
        (p) => Number(p.value) > 0
      ) && (
        <p className="ht-chart-empty">
          No patients registered during this period.
        </p>
      )}
    </>
  );
}

                                            
                          
                                            

function Field({ label, children, wide = false }) {
  return (
    <label
      className={`htqa-field${
        wide ? " htqa-field--wide" : ""
      }`}
    >
      <span>{label}</span>
      {children}
    </label>
  );
}

                                            
                     
                                            

function QuickActionModal({
  action,
  role,
  onClose,
  onCreated,
}) {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const canLookUpPatients = [
    "super-admin",
    "admin",
    "manager",
    "receptionist",
  ].includes(role);

  const [form, setForm] = useState(
    () => ({ ...blankForms[action.id] })
  );

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [consultations, setConsultations] = useState([]);

  const [patientSearch, setPatientSearch] =
    useState("");

  const [loadingLists, setLoadingLists] =
    useState(action.id !== "patient");

  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  const savingRef = useRef(saving);
  savingRef.current = saving;

                              

  useEffect(() => {
    const previousFocus = document.activeElement;
    const oldOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();

        if (!savingRef.current) {
          onClose();
        }
      }

      if (event.key !== "Tab") return;

      const el = document.querySelector(
        ".htqa-dialog"
      );

      if (!el) return;

      const nodes = [
        ...el.querySelectorAll(
          "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])"
        ),
      ].filter(
        (node) =>
          node.getClientRects().length > 0
      );

      if (!nodes.length) return;

      if (
        event.shiftKey &&
        (
          document.activeElement === nodes[0] ||
          !el.contains(document.activeElement)
        )
      ) {
        event.preventDefault();
        nodes.at(-1).focus();
      } else if (
        !event.shiftKey &&
        (
          document.activeElement === nodes.at(-1) ||
          !el.contains(document.activeElement)
        )
      ) {
        event.preventDefault();
        nodes[0].focus();
      }
    };

    document.addEventListener("keydown", onKey);

    const focusTimer = window.setTimeout(() => {
      document
        .querySelector(
          ".htqa-dialog input, .htqa-dialog select"
        )
        ?.focus();
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);

      document.body.style.overflow =
        oldOverflow;

      document.removeEventListener(
        "keydown",
        onKey
      );

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [action.id]);

                                 

  useEffect(() => {
    let active = true;

    if (action.id === "patient") {
      return () => {
        active = false;
      };
    }

    setLoadingLists(true);
    setLoadError("");

    const timer = window.setTimeout(async () => {
      try {
        const jobs = [];

        if (
          canLookUpPatients &&
          (
            action.id === "appointment" ||
            action.id === "invoice"
          )
        ) {
          jobs.push(
            getPatients({
              search: patientSearch,
              page: 1,
            })
          );
        }

        if (action.id === "appointment") {
          jobs.push(getDoctors());
        }

        if (action.id === "lab") {
          jobs.push(
            getAppointments({ page: 1 })
          );
        }

        const responses = await Promise.all(jobs);

        if (!active) return;

        let index = 0;

        if (
          canLookUpPatients &&
          (
            action.id === "appointment" ||
            action.id === "invoice"
          )
        ) {
          setPatients(
            responses[index++]?.data?.data ?? []
          );
        }

        if (action.id === "appointment") {
          const result =
            responses[index++]?.data;

          setDoctors(
            result?.doctors ??
            result?.data ??
            (Array.isArray(result)
              ? result
              : [])
          );
        }

        if (action.id === "lab") {
          const appointments =
            responses[index]?.data?.data ?? [];

          setConsultations(
            appointments
              .filter((a) => a.consultation?.id)
              .map((a) => ({
                id: a.consultation.id,
                label: `#${a.consultation.id} — ${
                  a.patient?.full_name ?? "Patient"
                } — ${
                  a.doctor?.name ?? "Doctor"
                }`,
              }))
          );
        }
      } catch (error) {
        if (active) {
          setLoadError(
            getErrorMessage(error)
          );
        }
      } finally {
        if (active) {
          setLoadingLists(false);
        }
      }
    }, patientSearch ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    action.id,
    patientSearch,
    canLookUpPatients,
  ]);

                   

  function change(event) {
    setForm((before) => ({
      ...before,
      [event.target.name]: event.target.value,
    }));
  }

                     

  async function submit(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setSaveError("");

    try {
      let destination = "";

      if (action.id === "patient") {
        const response = await createPatient(form);

        const id =
          response?.data?.data?.id;

        destination = id
          ? `/patients/${id}`
          : "/patients";
      }

      if (action.id === "appointment") {
        await createAppointment(form);

        destination = "/appointments";
      }

      if (action.id === "lab") {
        await createLabRequest({
          consultation_id: Number(
            form.consultation_id
          ),
          test_type: form.test_type.trim(),
        });

        destination = "/lab-requests";
      }

      if (action.id === "invoice") {
        const amount = Number(form.amount);

        const discount = Number(
          form.discount_amount || 0
        );

        if (
          !Number.isFinite(amount) ||
          amount < 0 ||
          !Number.isFinite(discount) ||
          discount < 0 ||
          discount > amount
        ) {
          throw new Error(
            "Please enter valid amounts. Discount must not exceed the item amount."
          );
        }

        const response = await createInvoice({
          patient_id: Number(form.patient_id),
          discount_amount: discount,
          notes: form.notes,
          items: [
            {
              item_type: form.item_type,
              description:
                form.description.trim(),
              amount,
            },
          ],
        });

        const id =
          response?.data?.invoice?.id;

        destination = id
          ? `/invoices/${id}`
          : "/invoices";
      }

      onCreated();
      navigate(destination);
      onClose();
    } catch (error) {
      setSaveError(
        getErrorMessage(error)
      );
    } finally {
      setSaving(false);
    }
  }

                       

  const patientOptions = (
    <>
      <option value="">
        Select patient
      </option>

      {patients.map((p) => (
        <option
          key={p.id}
          value={p.id}
        >
          {p.full_name} ({p.patient_id})
        </option>
      ))}
    </>
  );

  const patientField = canLookUpPatients ? (
    <select
      name="patient_id"
      value={form.patient_id}
      onChange={change}
      required
    >
      {patientOptions}
    </select>
  ) : (
    <input
      type="number"
      min="1"
      step="1"
      name="patient_id"
      value={form.patient_id}
      onChange={change}
      required
      placeholder="Patient database ID"
    />
  );

                 

  return createPortal(
    <motion.div
      className="htqa-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: reducedMotion ? 0 : 0.18,
      }}
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !saving
        ) {
          onClose();
        }
      }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="htqa-dialog-title"
        className="htqa-dialog"
        initial={
          reducedMotion
            ? false
            : {
                y: 22,
                scale: 0.97,
                opacity: 0,
              }
        }
        animate={{
          y: 0,
          scale: 1,
          opacity: 1,
        }}
        transition={{
          type: "spring",
          damping: 27,
          stiffness: 300,
        }}
      >
        {                  }

        <header className="htqa-dialog-header">
          <span className="htqa-dialog-icon">
            <action.icon size={24} />
          </span>

          <div>
            <h2 id="htqa-dialog-title">
              {action.title}
            </h2>

            <p>
              Hi Tech Diagnostic Centre
            </p>
          </div>

          <button
            className="htqa-close"
            type="button"
            aria-label="Close form"
            disabled={saving}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        {                }

        <form
          onSubmit={submit}
          className="htqa-form"
        >
          <div className="htqa-dialog-body">

            {loadError && (
              <p
                className="htqa-alert"
                role="alert"
              >
                Unable to load some options:
                {" "}{loadError}
              </p>
            )}

            {saveError && (
              <p
                className="htqa-alert"
                role="alert"
              >
                {saveError}
              </p>
            )}

            {loadingLists && (
              <p
                role="status"
                className="htqa-help"
              >
                Loading available records...
              </p>
            )}

            {                    }

            {canLookUpPatients &&
              (
                action.id === "appointment" ||
                action.id === "invoice"
              ) && (
                <div className="htqa-search-patients">
                  <Field label="Search patients">
                    <input
                      type="search"
                      value={patientSearch}
                      onChange={(e) =>
                        setPatientSearch(
                          e.target.value
                        )
                      }
                      placeholder="Search name, phone or patient ID"
                    />
                  </Field>

                  <small>
                    Search results come from
                    the existing Patients API.
                  </small>
                </div>
              )}

            <div className="htqa-fields">

              {                 }

              {action.id === "patient" && (
                <>
                  <Field label="Full Name *">
                    <input
                      name="full_name"
                      value={form.full_name}
                      onChange={change}
                      required
                      maxLength={255}
                    />
                  </Field>

                  <Field label="Phone *">
                    <input
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={change}
                      required
                      maxLength={20}
                    />
                  </Field>

                  <Field label="Date of Birth">
                    <input
                      name="date_of_birth"
                      type="date"
                      value={form.date_of_birth}
                      onChange={change}
                    />
                  </Field>

                  <Field label="Gender">
                    <select
                      name="gender"
                      value={form.gender}
                      onChange={change}
                    >
                      <option value="">
                        Select
                      </option>
                      <option value="male">
                        Male
                      </option>
                      <option value="female">
                        Female
                      </option>
                      <option value="other">
                        Other
                      </option>
                    </select>
                  </Field>

                  <Field label="Blood Group">
                    <input
                      name="blood_group"
                      value={form.blood_group}
                      onChange={change}
                      placeholder="e.g. O+"
                      maxLength={10}
                    />
                  </Field>

                  <Field label="Emergency Contact Name">
                    <input
                      name="emergency_contact_name"
                      value={
                        form.emergency_contact_name
                      }
                      onChange={change}
                      maxLength={255}
                    />
                  </Field>

                  <Field label="Emergency Contact Phone">
                    <input
                      name="emergency_contact_phone"
                      value={
                        form.emergency_contact_phone
                      }
                      onChange={change}
                      maxLength={20}
                    />
                  </Field>

                  <Field label="Address" wide>
                    <textarea
                      name="address"
                      value={form.address}
                      onChange={change}
                      rows={2}
                    />
                  </Field>

                  <Field label="Medical History" wide>
                    <textarea
                      name="medical_history"
                      value={form.medical_history}
                      onChange={change}
                      rows={2}
                    />
                  </Field>
                </>
              )}

              {                     }

              {action.id === "appointment" && (
                <>
                  <Field label="Patient *">
                    {patientField}
                  </Field>

                  <Field label="Doctor *">
                    <select
                      name="doctor_id"
                      value={form.doctor_id}
                      onChange={change}
                      required
                    >
                      <option value="">
                        Select doctor
                      </option>

                      {doctors.map((d) => (
                        <option
                          key={d.id}
                          value={d.id}
                        >
                          {d.user?.name ||
                            d.name ||
                            `Doctor #${d.id}`}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Appointment Date (PKT) *">
                    <input
                      name="appointment_date"
                      type="date"
                      min={pkDate()}
                      value={
                        form.appointment_date
                      }
                      onChange={change}
                      required
                    />
                  </Field>

                  <Field label="Appointment Time *">
                    <input
                      name="appointment_time"
                      type="time"
                      value={
                        form.appointment_time
                      }
                      onChange={change}
                      required
                    />
                  </Field>

                  <p className="htqa-help htqa-field--wide">
                    Appointments require an available
                    doctor schedule. The API validates
                    booking conflicts.
                  </p>
                </>
              )}

              {                 }

              {action.id === "lab" && (
                <>
                  <Field label="Existing Consultation ID *">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      name="consultation_id"
                      value={
                        form.consultation_id
                      }
                      onChange={change}
                      list="htqa-consultations"
                      required
                      placeholder="Enter consultation record ID"
                    />

                    <datalist id="htqa-consultations">
                      {consultations.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                          label={c.label}
                        />
                      ))}
                    </datalist>
                  </Field>

                  <Field label="Lab Test *">
                    <input
                      name="test_type"
                      value={form.test_type}
                      onChange={change}
                      required
                      maxLength={255}
                      placeholder="e.g. CBC, Lipid Profile"
                    />
                  </Field>

                  <p className="htqa-help htqa-field--wide">
                    Lab requests require an existing
                    consultation, not an appointment ID.
                    Recent linked consultation IDs may
                    appear as suggestions.
                  </p>
                </>
              )}

              {                      }

              {action.id === "invoice" && (
                <>
                  <Field label="Patient *">
                    {patientField}
                  </Field>

                  <Field label="Item Type *">
                    <select
                      name="item_type"
                      value={form.item_type}
                      onChange={change}
                    >
                      <option value="consultation">
                        Consultation
                      </option>
                      <option value="lab_test">
                        Lab Test
                      </option>
                      <option value="radiology">
                        Radiology
                      </option>
                      <option value="pharmacy">
                        Pharmacy
                      </option>
                      <option value="physiotherapy">
                        Physiotherapy
                      </option>
                      <option value="other">
                        Other
                      </option>
                    </select>
                  </Field>

                  <Field
                    label="Description *"
                    wide
                  >
                    <input
                      name="description"
                      value={form.description}
                      onChange={change}
                      required
                      placeholder="e.g. Consultation fee"
                    />
                  </Field>

                  <Field label="Amount (PKR) *">
                    <input
                      name="amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.amount}
                      onChange={change}
                      required
                    />
                  </Field>

                  <Field label="Discount (PKR)">
                    <input
                      name="discount_amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.discount_amount
                      }
                      onChange={change}
                    />
                  </Field>

                  <Field label="Notes" wide>
                    <textarea
                      name="notes"
                      value={form.notes}
                      onChange={change}
                      rows={2}
                    />
                  </Field>

                  <p className="htqa-help htqa-field--wide">
                    Submitting creates an unpaid
                    invoice with one line item.
                    Review the details before saving.
                  </p>
                </>
              )}
            </div>
          </div>

          {                  }

          <footer className="htqa-dialog-footer">
            <span>
              <ShieldCheck size={15} />
              Existing API
            </span>

            <div>
              <button
                type="button"
                disabled={saving}
                className="htqa-cancel"
                onClick={onClose}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  saving || loadingLists
                }
                className="htqa-save"
              >
                {saving ? (
                  <LoaderCircle
                    className="htqa-spin"
                    size={17}
                  />
                ) : (
                  <ArrowRight size={17} />
                )}

                {saving
                  ? "Saving..."
                  : action.id === "invoice"
                    ? "Create Invoice"
                    : action.id === "lab"
                      ? "Create Lab Request"
                      : "Save"}
              </button>
            </div>
          </footer>
        </form>
      </motion.section>
    </motion.div>,
    document.body
  );
}

                                            
                      
                                            

function QuickActions({
  role,
  onCreated,
}) {
  const reducedMotion = useReducedMotion();

  const [selected, setSelected] =
    useState(null);

  return (
    <>
      <section
        className="htqa-panel"
        aria-labelledby="htqa-heading"
      >
        <div className="htqa-heading">
          <h2 id="htqa-heading">
            Quick Actions
          </h2>

          <p>
            Create records using the existing
            clinic APIs.
          </p>
        </div>

        <div className="htqa-grid">
          {actions.map((action) => {
            const Icon = action.icon;

            const allowed =
              action.roles.includes(role);

            return (
              <motion.button
                key={action.id}
                type="button"
                className={`htqa-tile htqa-tile--${action.id}`}
                disabled={!allowed}
                title={
                  allowed
                    ? action.title
                    : "This role cannot create this record"
                }
                onClick={() =>
                  setSelected(action)
                }
                whileHover={
                  allowed && !reducedMotion
                    ? {
                        y: -4,
                        scale: 1.012,
                      }
                    : undefined
                }
                whileTap={
                  allowed && !reducedMotion
                    ? { scale: 0.98 }
                    : undefined
                }
              >
                <span className="htqa-tile-icon">
                  <Icon size={23} />
                </span>

                <span>
                  {action.title}

                  {!allowed && (
                    <small>
                      Not permitted
                    </small>
                  )}
                </span>

                <ArrowRight
                  size={18}
                  className="htqa-arrow"
                />
              </motion.button>
            );
          })}
        </div>
      </section>

      {selected && (
        <QuickActionModal
          key={selected.id}
          role={role}
          action={selected}
          onClose={() =>
            setSelected(null)
          }
          onCreated={onCreated}
        />
      )}
    </>
  );
}

                                            
                 
                                            

export default function Dashboard() {
  const { user } = useAuth();

  const role =
    user?.role?.slug ||
    user?.role ||
    null;

  const isOverviewRole = [
    "admin",
    "super-admin",
    "manager",
  ].includes(role);

  const canViewAppointments = [
    "admin",
    "super-admin",
    "manager",
    "doctor",
    "receptionist",
  ].includes(role);

  const [stats, setStats] = useState([]);
  const [report, setReport] = useState(null);
  const [period, setPeriod] = useState("7_days");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  const [selectedQuickAction, setSelectedQuickAction] =
    useState(null);

  useEffect(() => {
    function openOriginalAction(event) {
      const action = actions.find(
        (item) => item.title === event.detail?.title
      );

      if (!action) return;

      if (!action.roles.includes(role)) {
        requestSiteAlert(
          "Your account does not have permission to create this record."
        );
        return;
      }

      setSelectedQuickAction(action);
    }

    window.addEventListener(
      "ht-dashboard:quick-action",
      openOriginalAction
    );

    return () => {
      window.removeEventListener(
        "ht-dashboard:quick-action",
        openOriginalAction
      );
    };
  }, [role]);

                      


  // Time is rendered by DashboardLiveClock, not Dashboard itself.


                      

  useEffect(() => {
    // STEP41: Each restricted role loads only its own dashboard data.
    if (!isOverviewRole) {
      setLoading(false);
      return;
    }
    let active = true;

    async function loadDashboard() {
      if (!role) {
        setStats([]);
        setReport(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setStats([]);
      setReport(null);

      const cards = [];
      let nextReport = null;

                                                   
      const today = new Date()
        .toISOString()
        .split("T")[0];

      try {
        if (isOverviewRole) {
          const response =
            await getDashboardReport({
              period,
            });

          const data = response.data;

          if (
            !data?.patient_statistics ||
            !data?.physiotherapy
          ) {
            throw new Error(
              "Updated dashboard response is missing."
            );
          }

          nextReport = data;

          cards.push(
            {
              label: "Total Patients",
              value: data.patients?.total,
              icon: Users,
              color: "blue",
              note: "Registered patients",
              chart: {
                values:
                  data.patient_statistics
                    ?.series?.map(
                      (p) => p.value
                    ),
                label:
                  period === "30_days"
                    ? "30d new patients"
                    : "7d new patients",
              },
            },
            {
              label: "Today's Appointments",
              value: data.appointments?.today,
              icon: CalendarCheck,
              color: "green",
              note: `${comparisonLabel(
                data.appointments?.comparison
              )} vs yesterday`,
              chart: {
                values: [
                  data.appointments?.yesterday,
                  data.appointments?.today,
                ],
                label: "Yesterday → today",
              },
            },
            {
              label: "Pending Lab Requests",
              value: data.laboratory?.pending,
              icon: FlaskConical,
              color: "red",
              note:
                "Awaiting sample collection",
            },
            {
              label: "Low Stock Medicines",
              value:
                data.pharmacy?.low_stock,
              icon: PackageX,
              color: "purple",
              note: "Requires attention",
            },
            {
              label: "Active Physio Plans",
              value:
                data.physiotherapy?.active,
              icon: HeartPulse,
              color: "orange",
              note: "Currently active",
            }
          );
        } else {
          if (
            [
              "receptionist",
              "doctor",
            ].includes(role)
          ) {
            const response =
              await getAppointments({
                date: today,
              });

            cards.push({
              label:
                "Today's Appointments",
              value:
                getCollectionTotal(response),
              icon: CalendarCheck,
              color: "green",
            });
          }

          if (
            [
              "doctor",
              "laboratory_assistant",
            ].includes(role)
          ) {
            const response =
              await getLabRequests({
                status: "pending",
              });

            cards.push({
              label:
                "Pending Lab Requests",
              value:
                getCollectionTotal(response),
              icon: FlaskConical,
              color: "red",
            });
          }

          if (role === "pharmacist") {
            const response =
              await getMedicines({
                low_stock: true,
              });

            cards.push({
              label:
                "Low Stock Medicines",
              value:
                getCollectionTotal(response),
              icon: PackageX,
              color: "purple",
            });
          }

          if (
            role === "physiotherapist"
          ) {
            const response =
              await getPhysiotherapyPlans({
                status: "active",
              });

            cards.push({
              label:
                "Active Physio Plans",
              value:
                getCollectionTotal(response),
              icon: HeartPulse,
              color: "orange",
            });
          }

          if (role === "cashier") {
            const response =
              await getDailyReport(
                today
              );

            cards.push({
              label:
                "Today's Collection (PKR)",
              value:
                response?.data
                  ?.total_collected,
              icon: Wallet,
              color: "orange",
            });
          }
        }

        if (active) {
          setStats(cards);
          setReport(nextReport);
        }
      } catch (err) {
        if (active) {
          console.error(
            "Dashboard loading error:",
            err
          );

          setError(
            "Unable to load dashboard data. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [
    role,
    isOverviewRole,
    period,
    retry,
  ]);

                       


  // Time formatting moved to DashboardLiveClock.


  const patientStats =
    report?.patient_statistics;

  const satisfaction =
    patientStats?.satisfaction;

  const appointmentDate =
    patientStats?.date_to ||
    new Date().toISOString().split("T")[0];

                    

  return (
    <div className="ht-dashboard">

      {                  }

      <section
        className="ht-dashboard-hero"
        aria-labelledby="dashboard-welcome"
      >
        <div className="ht-dashboard-hero-content">
          <h1 id="dashboard-welcome">
            Welcome back,{" "}
            <span>
              {user?.name || "User"}!
            </span>
          </h1>

          <p className="ht-dashboard-subtitle">
            {welcomeText[role] ||
              "Welcome to Hi Tech Diagnostic Centre."}
          </p>

          <div className="ht-dashboard-hero-details">
            <blockquote>
              “Health is the foundation
              <br />
              of a brighter tomorrow.”
            </blockquote>

            <div className="ht-dashboard-date">
              <CalendarCheck
                size={19}
                aria-hidden="true"
              />

              <DashboardLiveClock />
            </div>
          </div>
        </div>
      </section>

      {                          }

      {isOverviewRole ? (
      <div
        className="ht-dashboard-statistics"
        aria-busy={loading}
      >
        {loading && (
          <div
            className="ht-dashboard-message"
            role="status"
          >
            <span
              className="spinner-border spinner-border-sm"
              aria-hidden="true"
            />

            <span>
              Loading dashboard...
            </span>
          </div>
        )}

        {!loading && error && (
          <div
            className="ht-dashboard-error"
            role="alert"
          >
            <span>{error}</span>

            <button
              className="btn btn-sm btn-outline-danger"
              type="button"
              onClick={() =>
                setRetry((v) => v + 1)
              }
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {                    }

            {stats.length > 0 ? (
              <section
                className="ht-dashboard-kpis"
                aria-label="Clinic statistics"
              >
                {stats.map((card) => {
                  const Icon =
                    card.icon;

                  const showGraph =
                    card.chart?.values?.length >= 2 &&
                    card.chart.values.every(
                      (n) =>
                        n !== null &&
                        n !== undefined &&
                        Number.isFinite(
                          Number(n)
                        )
                    );

                  return (
                    <article
                      key={card.label}
                      className={`ht-dashboard-kpi ht-dashboard-kpi--${card.color}`}
                    >
                      <div className="ht-dashboard-kpi-icon">
                        <Icon
                          size={27}
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="ht-dashboard-kpi-content">
                        <h2>
                          {card.label}
                        </h2>

                        <p className="ht-dashboard-kpi-value">
                          {formatValue(
                            card.value
                          )}
                        </p>

                        {card.note && (
                          <p className="ht-dashboard-kpi-note">
                            {card.note}
                          </p>
                        )}
                      </div>

                      {showGraph ? (
                        <KpiSparkline
                          values={
                            card.chart.values
                          }
                          label={
                            card.chart.label
                          }
                        />
                      ) : isOverviewRole ? (
                        <span
                          className="ht-kpi-history-unavailable"
                          title="Historical trend is not available in the current API"
                        >
                          No trend history
                        </span>
                      ) : null}
                    </article>
                  );
                })}
              </section>
            ) : (
              <div className="ht-dashboard-message">
                Use the sidebar to access your
                department’s workflows.
              </div>
            )}

            {                      }

            {(
              canViewAppointments ||
              (
                isOverviewRole &&
                patientStats
              )
            ) && (
              <div
                className={`ht-dashboard-middle-grid${
                  isOverviewRole &&
                  patientStats
                    ? " ht-dashboard-middle-grid--with-activities"
                    : ""
                }`}
              >
                {canViewAppointments && (
                  <DashboardAppointments
                    date={appointmentDate}
                  />
                )}

                {isOverviewRole &&
                  patientStats && (
                    <section
                      className="ht-patient-panel"
                      aria-labelledby="patient-statistics-title"
                    >
                      <div className="ht-panel-heading">
                        <h2 id="patient-statistics-title">
                          <Users
                            size={21}
                            aria-hidden="true"
                          />

                          Patient Statistics
                        </h2>

                        <select
                          className="ht-period-select"
                          aria-label="Patient statistics period"
                          value={period}
                          onChange={(event) =>
                            setPeriod(
                              event.target.value
                            )
                          }
                        >
                          <option value="7_days">
                            Last 7 Days
                          </option>

                          <option value="30_days">
                            Last 30 Days
                          </option>
                        </select>
                      </div>

                      <p className="ht-panel-description">
                        New registrations ·{" "}
                        {patientStats.date_from}
                        {" to "}
                        {patientStats.date_to}
                      </p>

                      <PatientChart
                        series={
                          patientStats.series || []
                        }
                      />

                      <div className="ht-statistics-summary">
                        <SummaryCard
                          icon={Users}
                          label="New Patients"
                          value={
                            patientStats
                              .new_patients
                              ?.value
                          }
                          comparison={
                            patientStats
                              .new_patients
                              ?.comparison
                          }
                          color="blue"
                        />

                        <SummaryCard
                          icon={BarChart3}
                          label="Completed Visits"
                          value={
                            patientStats
                              .total_visits
                              ?.value
                          }
                          comparison={
                            patientStats
                              .total_visits
                              ?.comparison
                          }
                          color="green"
                        />

                        <SummaryCard
                          icon={Heart}
                          label="Satisfaction"
                          value={
                            satisfaction?.value
                          }
                          comparison={
                            satisfaction
                              ?.comparison
                          }
                          color="red"
                          suffix="%"
                          unavailable={
                            !satisfaction?.available ||
                            satisfaction?.value == null
                          }
                        />
                      </div>

                      <p className="ht-panel-footnote">
                        Comparisons use the
                        previous equal-length period.
                        Today is still in progress.
                      </p>
                    </section>
                  )}

                {isOverviewRole &&
                  patientStats && (
                    <DashboardQuickActionContext.Provider
                    value={(title) => {
                      const action = actions.find(
                        (item) => item.title === title
                      );

                      if (!action) return;

                      if (!action.roles.includes(role)) {
                        requestSiteAlert(
                          "Your account does not have permission to create this record."
                        );
                        return;
                      }

                      setSelectedQuickAction(action);
                    }}
                  >
                    <Suspense fallback={<div className="ht-activities-panel" role="status">Loading recent activities...</div>}>
                      <RecentActivities />
                    </Suspense>
                  </DashboardQuickActionContext.Provider>
                  )}
              </div>
            )}
          </>
        )}
      </div>
      ) : (
        <RoleDashboardOverview role={role} />
      )}

            {                                      }

      {selectedQuickAction && (
        <QuickActionModal
          key={selectedQuickAction.id}
          role={role}
          action={selectedQuickAction}
          onClose={() => setSelectedQuickAction(null)}
          onCreated={() => setRetry((n) => n + 1)}
        />
      )}
    </div>
  );
}
