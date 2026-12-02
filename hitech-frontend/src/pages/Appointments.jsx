
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  X,
  XCircle,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";

import {
  getAppointments,
  createAppointment,
  updateAppointment,
  deleteAppointment,
} from "../api/appointments.js";

import { getPatients } from "../api/patients.js";
import { getDoctors } from "../api/doctors.js";

import "./appointments-step10.css";
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                        
                      
                                        

const STATUSES = [
  { value: "waiting", label: "Waiting" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const EMPTY_FORM = {
  patient_id: "",
  doctor_id: "",
  appointment_date: "",
  appointment_time: "",
  status: "waiting",
};

const two = (n) => String(n).padStart(2, "0");

function pakistanDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (key) =>
    parts.find((item) => item.type === key)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dateOnly(value) {
  return (
    String(value || "").match(
      /^\d{4}-\d{2}-\d{2}/
    )?.[0] || ""
  );
}

function dateObject(value) {
  const [y, m, d] = String(value)
    .split("-")
    .map(Number);

  return new Date(y, (m || 1) - 1, d || 1);
}

function displayDate(value) {
  const day = dateOnly(value);

  return day
    ? dateObject(day).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
}

function timeInput(value) {
  const raw = String(value || "")
    .trim()
    .toUpperCase();

  const military = raw.match(
    /^(\d{2}):(\d{2})(?::\d{2})?$/
  );

  if (military) {
    return `${military[1]}:${military[2]}`;
  }

  const twelve = raw.match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/
  );

  if (!twelve) return "";

  let hours = Number(twelve[1]) % 12;

  if (twelve[3] === "PM") hours += 12;

  return `${two(hours)}:${twelve[2]}`;
}

function displayTime(value) {
  const t = timeInput(value);

  if (!t) return value || "—";

  const hours = Number(t.slice(0, 2));

  return `${two((hours % 12) || 12)}:${t.slice(
    3,
    5
  )} ${hours >= 12 ? "PM" : "AM"}`;
}

function appointmentTime(item) {
  return (
    item.appointment_time ||
    String(item.appointment_date || "").match(
      /T(\d{2}:\d{2})/
    )?.[1] ||
    ""
  );
}

function statusLabel(value) {
  return (
    STATUSES.find(
      (status) => status.value === value
    )?.label ||
    value ||
    "—"
  );
}

function errorText(error) {
  const data = error?.response?.data;

  const fields = data?.errors
    ? Object.values(data.errors)
        .flat()
        .filter(Boolean)
    : [];

  return (
    fields.join(" · ") ||
    data?.message ||
    error?.message ||
    "Something went wrong."
  );
}

function itemsFrom(response) {
  const data = response?.data;

  if (Array.isArray(data)) return data;

  return Array.isArray(data?.data)
    ? data.data
    : [];
}

function recordTotal(response) {
  const value =
    response?.data?.meta?.total ??
    response?.data?.total;

  return value == null ? null : Number(value);
}

function initials(name) {
  return String(name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

                                        
           
                                        

function DateCalendar({
  month,
  selected,
  today,
  onMonth,
  onSelect,
}) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  const first = new Date(
    year,
    monthIndex,
    1
  ).getDay();

  const days = new Date(
    year,
    monthIndex + 1,
    0
  ).getDate();

  const slots = Array.from(
    {
      length:
        Math.ceil((first + days) / 7) * 7,
    },
    (_, index) => {
      const day = index - first + 1;

      if (day < 1 || day > days) return null;

      return `${year}-${two(monthIndex + 1)}-${two(
        day
      )}`;
    }
  );

  return (
    <section
      className="hta-sidecard"
      aria-label="Appointment calendar"
    >
      <div className="hta-side-title">
        <CalendarDays size={19} />
        <h2>Select Date</h2>
      </div>

      <div className="hta-month-nav">
        <strong>
          {month.toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
          })}
        </strong>

        <span>
          <button
            type="button"
            onClick={() => onMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={() => onMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </span>
      </div>

      <div className="hta-calendar-grid">
        {[
          "Sun",
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat",
        ].map((day) => (
          <small key={day}>{day}</small>
        ))}

        {slots.map((date, index) =>
          date ? (
            <button
              key={date}
              type="button"
              aria-label={displayDate(date)}
              aria-pressed={selected === date}
              className={`${
                date === selected
                  ? "is-selected"
                  : ""
              } ${
                date === today ? "is-today" : ""
              }`}
              onClick={() => onSelect(date)}
            >
              {Number(date.slice(-2))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          )
        )}
      </div>

      <p className="hta-side-help">
        Select a date to filter appointments
        and see its schedule.
      </p>
    </section>
  );
}

                                        
                             
                                        

function AppointmentModal({
  modal,
  role,
  onClose,
  onSaved,
}) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const isView = modal.mode === "view";
  const isEdit = modal.mode === "edit";
  const item = modal.item;

  const canSearchPatients = [
    "admin",
    "super-admin",
    "manager",
    "receptionist",
  ].includes(role);

  const [form, setForm] = useState(() =>
    item
      ? {
          patient_id:
            item.patient?.id ||
            item.patient_id ||
            "",
          doctor_id:
            item.doctor?.id ||
            item.doctor_id ||
            "",
          appointment_date: dateOnly(
            item.appointment_date
          ),
          appointment_time: timeInput(
            appointmentTime(item)
          ),
          status: item.status || "waiting",
        }
      : {
          ...EMPTY_FORM,
          appointment_date:
            modal.prefillDate || pakistanDate(),
        }
  );

  const [patientQuery, setPatientQuery] =
    useState("");

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const [loadingOptions, setLoadingOptions] =
    useState(!isView && !isEdit);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

                            

  useEffect(() => {
    const previousFocus = document.activeElement;
    const overflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const onEscape = (event) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    document.addEventListener(
      "keydown",
      onEscape
    );

    const focus = window.setTimeout(() => {
      document
        .querySelector(".hta-modal-close")
        ?.focus();
    }, 30);

    return () => {
      clearTimeout(focus);

      document.removeEventListener(
        "keydown",
        onEscape
      );

      document.body.style.overflow = overflow;

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [onClose, saving]);

                              

  useEffect(() => {
    if (isEdit || isView) return;

    let active = true;

    const timer = window.setTimeout(
      async () => {
        setLoadingOptions(true);

        try {
          const [
            doctorResult,
            patientResult,
          ] = await Promise.allSettled([
            getDoctors(),

            canSearchPatients
              ? getPatients({
                  search: patientQuery,
                  page: 1,
                })
              : Promise.resolve(null),
          ]);

          if (!active) return;

          if (
            doctorResult.status === "fulfilled"
          ) {
            const body = doctorResult.value.data;

            setDoctors(
              Array.isArray(body)
                ? body
                : body?.doctors ||
                    body?.data ||
                    []
            );
          } else {
            setMessage(
              "Unable to load doctors: " +
                errorText(doctorResult.reason)
            );
          }

          if (
            patientResult.status === "fulfilled" &&
            patientResult.value
          ) {
            setPatients(
              itemsFrom(patientResult.value)
            );
          } else if (
            patientResult.status === "rejected"
          ) {
            setMessage(
              "Unable to load patients: " +
                errorText(patientResult.reason)
            );
          }
        } finally {
          if (active) setLoadingOptions(false);
        }
      },
      patientQuery ? 300 : 0
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    isEdit,
    isView,
    patientQuery,
    canSearchPatients,
  ]);

  function change(event) {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  }

                        

  async function save(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setMessage("");

    try {
      if (isEdit) {
        await updateAppointment(item.id, {
          appointment_date: `${form.appointment_date} ${form.appointment_time}:00`,
          status: form.status,
        });
      } else {
        await createAppointment({
          patient_id: Number(form.patient_id),
          doctor_id: Number(form.doctor_id),
          appointment_date:
            form.appointment_date,
          appointment_time:
            form.appointment_time,
        });
      }

      onSaved();
    } catch (error) {
      setMessage(errorText(error));
      setSaving(false);
    }
  }

  const dialogTitle = isView
    ? "Appointment Details"
    : isEdit
      ? "Edit Appointment"
      : "Book Appointment";

                    

  return createPortal(
    <motion.div
      className="hta-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: reduced ? 0 : 0.17,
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
        className="hta-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hta-modal-title"
        initial={
          reduced
            ? false
            : {
                opacity: 0,
                scale: 0.97,
                y: 18,
              }
        }
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        transition={{
          duration: reduced ? 0 : 0.22,
        }}
      >
        <header className="hta-modal-head">
          <span className="hta-modal-symbol">
            <CalendarPlus size={21} />
          </span>

          <div>
            <h2 id="hta-modal-title">
              {dialogTitle}
            </h2>

            <p>Hi Tech Diagnostic Centre</p>
          </div>

          <button
            className="hta-modal-close"
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        {isView ? (
                                

          <div className="hta-modal-body">
            <div className="hta-detail-grid">
              <div>
                <small>Patient</small>
                <strong>
                  {item.patient?.full_name ||
                    "—"}
                </strong>
                <span>
                  {item.patient?.patient_id ||
                    ""}
                </span>
              </div>

              <div>
                <small>Doctor</small>
                <strong>
                  {item.doctor?.name || "—"}
                </strong>
              </div>

              <div>
                <small>Date</small>
                <strong>
                  {displayDate(
                    item.appointment_date
                  )}
                </strong>
              </div>

              <div>
                <small>Time</small>
                <strong>
                  {displayTime(
                    appointmentTime(item)
                  )}
                </strong>
              </div>

              <div>
                <small>Status</small>
                <strong>
                  {statusLabel(item.status)}
                </strong>
              </div>

              <div>
                <small>Appointment ID</small>
                <strong>#{item.id}</strong>
              </div>
            </div>

            {[
              "admin",
              "super-admin",
              "manager",
              "doctor",
            ].includes(role) &&
              item.status !== "cancelled" && (
                <button
                  type="button"
                  className="hta-primary hta-detail-link"
                  onClick={() => {
                    onClose();
                    navigate(
                      `/consultation/${item.id}`
                    );
                  }}
                >
                  <Stethoscope size={17} />
                  Open Consultation
                </button>
              )}
          </div>
        ) : (
                                  

          <form
            onSubmit={save}
            className="hta-modal-form"
          >
            <div className="hta-modal-body">
              {message && (
                <div
                  className="hta-error"
                  role="alert"
                >
                  {message}
                </div>
              )}

              <div className="hta-form-grid">
                {isEdit ? (
                  <>
                    <label>
                      Patient
                      <input
                        readOnly
                        value={
                          item.patient
                            ?.full_name ||
                          `Patient #${form.patient_id}`
                        }
                      />
                    </label>

                    <label>
                      Doctor
                      <input
                        readOnly
                        value={
                          item.doctor?.name ||
                          `Doctor #${form.doctor_id}`
                        }
                      />
                    </label>
                  </>
                ) : (
                  <>
                    {canSearchPatients ? (
                      <label>
                        Patient *
                        <input
                          type="search"
                          placeholder="Search patient name, phone or ID"
                          value={patientQuery}
                          onChange={(event) =>
                            setPatientQuery(
                              event.target.value
                            )
                          }
                        />

                        <select
                          name="patient_id"
                          value={form.patient_id}
                          onChange={change}
                          required
                        >
                          <option value="">
                            Select patient
                          </option>

                          {patients.map(
                            (patient) => (
                              <option
                                key={patient.id}
                                value={patient.id}
                              >
                                {
                                  patient.full_name
                                }{" "}
                                (
                                {
                                  patient.patient_id
                                }
                                )
                              </option>
                            )
                          )}

                          {form.patient_id &&
                            !patients.some(
                              (patient) =>
                                String(
                                  patient.id
                                ) ===
                                String(
                                  form.patient_id
                                )
                            ) && (
                              <option
                                value={
                                  form.patient_id
                                }
                              >
                                Previously selected
                                patient #
                                {
                                  form.patient_id
                                }
                              </option>
                            )}
                        </select>
                      </label>
                    ) : (
                      <label>
                        Patient database ID *
                        <input
                          name="patient_id"
                          type="number"
                          min="1"
                          required
                          value={form.patient_id}
                          onChange={change}
                          placeholder="Enter existing patient ID"
                        />
                      </label>
                    )}

                    <label>
                      Doctor *
                      <select
                        name="doctor_id"
                        required
                        value={form.doctor_id}
                        onChange={change}
                      >
                        <option value="">
                          Select doctor
                        </option>

                        {doctors.map(
                          (doctor) => (
                            <option
                              key={doctor.id}
                              value={doctor.id}
                            >
                              {doctor.user
                                ?.name ||
                                doctor.name ||
                                `Doctor #${doctor.id}`}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                  </>
                )}

                <label>
                  Appointment Date *
                  <input
                    name="appointment_date"
                    type="date"
                    value={
                      form.appointment_date
                    }
                    onChange={change}
                    required
                  />
                </label>

                <label>
                  Appointment Time *
                  <input
                    name="appointment_time"
                    type="time"
                    value={
                      form.appointment_time
                    }
                    onChange={change}
                    required
                  />
                </label>

                {isEdit ? (
                  <label>
                    Status *
                    <select
                      name="status"
                      value={form.status}
                      onChange={change}
                      required
                    >
                      {STATUSES.map(
                        (status) => (
                          <option
                            value={
                              status.value
                            }
                            key={status.value}
                          >
                            {status.label}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                ) : (
                  <div className="hta-form-note">
                    New appointments start as{" "}
                    <strong>Waiting</strong>.
                    Doctor working hours and
                    booking conflicts are
                    validated by your backend.
                  </div>
                )}
              </div>

              {loadingOptions &&
                !isEdit && (
                  <p className="hta-muted">
                    Loading available
                    doctors and patients…
                  </p>
                )}

              {isEdit && (
                <p className="hta-muted">
                  The existing API does not
                  allow changing the patient
                  or doctor during editing.
                </p>
              )}
            </div>

            <footer className="hta-modal-footer">
              <button
                type="button"
                className="hta-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="hta-primary"
                disabled={
                  saving ||
                  (loadingOptions && !isEdit)
                }
              >
                {saving
                  ? "Saving…"
                  : isEdit
                    ? "Save Changes"
                    : "Book Appointment"}

                <ArrowRight size={16} />
              </button>
            </footer>
          </form>
        )}
      </motion.section>
    </motion.div>,
    document.body
  );
}

                                        
                         
                                        

export default function Appointments() {
  const { user } = useAuth();

  const role =
    typeof user?.role === "object"
      ? user.role?.slug
      : user?.role;

  const reduced = useReducedMotion();

  const today = useMemo(
    () => pakistanDate(),
    []
  );

  const [page, setPage] = useState(1);

  const [statusFilter, setStatusFilter] =
    useState("");

  const [dateFilter, setDateFilter] =
    useState("");

  const [search, setSearch] = useState("");

  const [doctorFilter, setDoctorFilter] =
    useState("");

  const [sort, setSort] =
    useState("date_asc");

  const [rows, setRows] = useState([]);

  const [total, setTotal] = useState(null);
  const [lastPage, setLastPage] =
    useState(1);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [counts, setCounts] =
    useState(null);

  const [reload, setReload] =
    useState(0);

  const [scheduleDate, setScheduleDate] =
    useState(today);

  const [schedule, setSchedule] =
    useState([]);

  const [scheduleTotal, setScheduleTotal] =
    useState(null);

  const [
    scheduleLoading,
    setScheduleLoading,
  ] = useState(true);

  const [month, setMonth] = useState(
    () => dateObject(today)
  );

  const [modal, setModal] =
    useState(null);

  const [cancelling, setCancelling] =
    useState(null);

                                          
                      
                                          

  useEffect(() => {
    let alive = true;

    setLoading(true);
    setError("");

    const params = { page };

    if (statusFilter) {
      params.status = statusFilter;
    }

    if (dateFilter) {
      params.date = dateFilter;
    }

    getAppointments(params)
      .then((response) => {
        if (!alive) return;

        const meta =
          response?.data?.meta ||
          response?.data ||
          {};

        const limit = Number(
          meta.last_page || 1
        );

        if (
          page > limit &&
          limit >= 1
        ) {
          setPage(limit);
          return;
        }

        setRows(itemsFrom(response));
        setLastPage(limit);
        setTotal(recordTotal(response));
      })
      .catch((err) => {
        if (alive) {
          setError(errorText(err));
          setRows([]);
          setTotal(null);
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [
    page,
    statusFilter,
    dateFilter,
    reload,
  ]);

                                          
                       
                                          

  useEffect(() => {
    let active = true;

    const requests = [
      {},
      ...STATUSES.map((item) => ({
        status: item.value,
      })),
    ];

    Promise.allSettled(
      requests.map((params) =>
        getAppointments({
          page: 1,
          ...params,
        })
      )
    ).then((result) => {
      if (!active) return;

      const values = result.map(
        (entry) =>
          entry.status === "fulfilled"
            ? recordTotal(entry.value)
            : null
      );

      setCounts({
        total: values[0],
        waiting: values[1],
        in_progress: values[2],
        completed: values[3],
        cancelled: values[4],
      });
    });

    return () => {
      active = false;
    };
  }, [reload]);

                                          
                   
                                          

  useEffect(() => {
    let active = true;

    setScheduleLoading(true);

    getAppointments({
      date: scheduleDate,
      page: 1,
    })
      .then((response) => {
        if (!active) return;

        setSchedule(itemsFrom(response));
        setScheduleTotal(
          recordTotal(response)
        );
      })
      .catch(() => {
        if (active) {
          setSchedule([]);
          setScheduleTotal(null);
        }
      })
      .finally(() => {
        if (active) {
          setScheduleLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [scheduleDate, reload]);

                                          
                                
                                          

  const localDoctors = useMemo(
    () =>
      [
        ...new Map(
          rows
            .filter(
              (row) => row.doctor?.id
            )
            .map((row) => [
              String(row.doctor.id),
              row.doctor,
            ])
        ).values(),
      ],
    [rows]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    const values = rows.filter((row) => {
      if (
        doctorFilter &&
        String(row.doctor?.id) !==
          doctorFilter
      ) {
        return false;
      }

      if (!q) return true;

      return [
        row.patient?.full_name,
        row.patient?.patient_id,
        row.patient?.phone,
        row.doctor?.name,
        row.status,
        String(row.id),
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(q)
      );
    });

    return [...values].sort((a, b) => {
      if (sort === "patient") {
        return String(
          a.patient?.full_name || ""
        ).localeCompare(
          String(
            b.patient?.full_name || ""
          )
        );
      }

      if (sort === "date_desc") {
        return String(
          b.appointment_date || ""
        ).localeCompare(
          String(
            a.appointment_date || ""
          )
        );
      }

      return String(
        a.appointment_date || ""
      ).localeCompare(
        String(
          b.appointment_date || ""
        )
      );
    });
  }, [
    rows,
    search,
    doctorFilter,
    sort,
  ]);

                                          
                    
                                          

  function resetFilters() {
    setPage(1);
    setStatusFilter("");
    setDateFilter("");
    setSearch("");
    setDoctorFilter("");
    setSort("date_asc");
  }

  function pickDate(date) {
    setScheduleDate(date);
    setDateFilter(date);
    setPage(1);
  }

  function shiftMonth(direction) {
    setMonth((previous) =>
      new Date(
        previous.getFullYear(),
        previous.getMonth() + direction,
        1
      )
    );
  }

  function changeStatus(status) {
    setStatusFilter(status);
    setPage(1);
  }

  function saved() {
    setModal(null);
    setReload((value) => value + 1);
  }

  async function cancelAppointment(item) {
    const confirmed = await requestSiteConfirm(
      `Cancel appointment #${item.id} for ${
        item.patient?.full_name ||
        "this patient"
      }?`
    );

    if (!confirmed) return;

    setCancelling(item.id);
    setError("");

    try {
      await deleteAppointment(item.id);

      setReload(
        (value) => value + 1
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setCancelling(null);
    }
  }

                                          
                  
                                          

  const statCards = [
    {
      title: "Total Appointments",
      value: counts?.total,
      icon: CalendarDays,
      tone: "blue",
      filter: "",
    },
    {
      title: "Completed",
      value: counts?.completed,
      icon: CheckCircle2,
      tone: "green",
      filter: "completed",
    },
    {
      title: "Waiting",
      value: counts?.waiting,
      icon: Clock3,
      tone: "violet",
      filter: "waiting",
    },
    {
      title: "Cancelled",
      value: counts?.cancelled,
      icon: XCircle,
      tone: "red",
      filter: "cancelled",
    },
  ];

  const firstShown =
    total === 0
      ? 0
      : (page - 1) * 20 + 1;

  const lastShown =
    (page - 1) * 20 + rows.length;

                                          
            
                                          

  return (
    <div className="hta-page">

      {          }

      <section className="hta-hero">
        <div className="hta-hero-copy">
          <nav
            className="hta-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/dashboard">
              Dashboard
            </Link>

            <ChevronRight size={15} />

            <span>
              Appointments
            </span>
          </nav>

          <h1>Appointments</h1>

          <p>
            Manage and schedule patient
            appointments with ease.
          </p>
        </div>



      </section>

      <div className="hta-layout">
        <div className="hta-main">

          {                }

          <section
            className="hta-stats"
            aria-label="Appointments overview"
          >
            {statCards.map(
              ({
                title,
                value,
                icon: Icon,
                tone,
                filter,
              }) => (
                <motion.button
                  type="button"
                  className={`hta-stat hta-stat--${tone}`}
                  key={title}
                  onClick={() =>
                    changeStatus(filter)
                  }
                  whileHover={
                    reduced
                      ? undefined
                      : { y: -3 }
                  }
                  whileTap={
                    reduced
                      ? undefined
                      : { scale: 0.98 }
                  }
                >
                  <span className="hta-stat-icon">
                    <Icon size={27} />
                  </span>

                  <span className="hta-stat-content">
                    <small>{title}</small>

                    <strong>
                      {value == null
                        ? "—"
                        : value.toLocaleString(
                            "en-PK"
                          )}
                    </strong>

                    <span>
                      All recorded appointments
                    </span>
                  </span>

                  <span
                    className="hta-mini-bars"
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                </motion.button>
              )
            )}
          </section>

          {                        }

          <section
            className="hta-table-card"
            aria-label="Appointments table"
          >
            <div className="hta-table-tabs">
              <div
                className="hta-tab-list"
                role="group"
                aria-label="Filter by status"
              >
                {[
                  {
                    value: "",
                    label: "All Appointments",
                  },
                  {
                    value: "waiting",
                    label: "Waiting",
                  },
                  {
                    value: "in_progress",
                    label: "In Progress",
                  },
                  {
                    value: "completed",
                    label: "Completed",
                  },
                  {
                    value: "cancelled",
                    label: "Cancelled",
                  },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.value}
                    className={
                      statusFilter === tab.value
                        ? "is-active"
                        : ""
                    }
                    aria-pressed={
                      statusFilter === tab.value
                    }
                    onClick={() =>
                      changeStatus(tab.value)
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="hta-primary hta-new"
                onClick={() =>
                  setModal({
                    mode: "create",
                    prefillDate:
                      dateFilter || today,
                  })
                }
              >
                <Plus size={17} />
                New Appointment
              </button>
            </div>

            {             }

            <div className="hta-filters">
              <label className="hta-search">
                <Search size={18} />

                <input
                  aria-label="Search appointments"
                  placeholder="Search by patient, phone or ID..."
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hta-filter-date">
                <CalendarDays size={17} />

                <input
                  aria-label="Filter by appointment date"
                  type="date"
                  value={dateFilter}
                  onChange={(event) => {
                    const date =
                      event.target.value;

                    setDateFilter(date);
                    setPage(1);

                    if (date) {
                      setScheduleDate(date);
                      setMonth(
                        dateObject(date)
                      );
                    }
                  }}
                />
              </label>

              <select
                aria-label="Filter by doctor"
                value={doctorFilter}
                onChange={(event) =>
                  setDoctorFilter(
                    event.target.value
                  )
                }
              >
                <option value="">
                  All Doctors (page)
                </option>

                {localDoctors.map(
                  (doctor) => (
                    <option
                      key={doctor.id}
                      value={doctor.id}
                    >
                      {doctor.name}
                    </option>
                  )
                )}
              </select>

              <select
                aria-label="Sort appointments"
                value={sort}
                onChange={(event) =>
                  setSort(
                    event.target.value
                  )
                }
              >
                <option value="date_asc">
                  Date ↑
                </option>

                <option value="date_desc">
                  Date ↓
                </option>

                <option value="patient">
                  Patient A–Z
                </option>
              </select>

              <button
                type="button"
                className="hta-reset"
                onClick={resetFilters}
              >
                <RefreshCw size={15} />
                Reset
              </button>
            </div>

            <></>

            {error && (
              <div
                className="hta-error hta-page-error"
                role="alert"
              >
                {error}
              </div>
            )}

            {           }

            <div className="hta-table-scroll">
              <table className="hta-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Patient</th>
                    <th>Date &amp; Time</th>
                    <th>Doctor</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="hta-empty"
                      >
                        Loading appointments…
                      </td>
                    </tr>
                  ) : visible.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="hta-empty"
                      >
                        No appointments found
                        for these filters.
                      </td>
                    </tr>
                  ) : (
                    visible.map((item) => (
                      <tr key={item.id}>
                        <td className="hta-row-id">
                          #{item.id}
                        </td>

                        <td>
                          <div className="hta-person">
                            <span className="hta-avatar">
                              {initials(
                                item.patient
                                  ?.full_name
                              )}
                            </span>

                            <div>
                              <strong>
                                {item.patient
                                  ?.full_name ||
                                  "Unknown Patient"}
                              </strong>

                              <small>
                                {item.patient
                                  ?.patient_id ||
                                  ""}
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className="hta-date-cell">
                            <strong>
                              {displayDate(
                                item.appointment_date
                              )}
                            </strong>

                            <small>
                              {displayTime(
                                appointmentTime(
                                  item
                                )
                              )}
                            </small>
                          </div>
                        </td>

                        <td>
                          <div className="hta-doctor">
                            <span className="hta-doctor-avatar">
                              <Stethoscope
                                size={15}
                              />
                            </span>

                            <span>
                              {item.doctor?.name ||
                                "—"}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`hta-status hta-status--${
                              item.status ||
                              "unknown"
                            }`}
                          >
                            {statusLabel(
                              item.status
                            )}
                          </span>
                        </td>

                        <td>
                          <div className="hta-row-actions">
                            <button
                              type="button"
                              aria-label={`View appointment ${item.id}`}
                              title="View details"
                              onClick={() =>
                                setModal({
                                  mode: "view",
                                  item,
                                })
                              }
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              type="button"
                              aria-label={`Edit appointment ${item.id}`}
                              title="Edit appointment"
                              onClick={() =>
                                setModal({
                                  mode: "edit",
                                  item,
                                })
                              }
                            >
                              <Pencil
                                size={16}
                              />
                            </button>

                            {item.status !==
                              "completed" &&
                              item.status !==
                                "cancelled" && (
                                <button
                                  type="button"
                                  className="hta-danger-action"
                                  disabled={
                                    cancelling ===
                                    item.id
                                  }
                                  aria-label={`Cancel appointment ${item.id}`}
                                  title="Cancel appointment"
                                  onClick={() =>
                                    cancelAppointment(
                                      item
                                    )
                                  }
                                >
                                  <XCircle
                                    size={17}
                                  />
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

            <footer className="hta-table-footer">
              <span>
                {total == null
                  ? `Showing ${rows.length} loaded records`
                  : `Showing ${firstShown}–${lastShown} of ${total} appointments`}
              </span>

              <div className="hta-pagination">
                <button
                  type="button"
                  onClick={() =>
                    setPage((p) =>
                      Math.max(1, p - 1)
                    )
                  }
                  disabled={
                    page <= 1 || loading
                  }
                  aria-label="Previous page"
                >
                  <ChevronLeft
                    size={18}
                  />
                </button>

                <span>
                  Page {page} of {lastPage}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setPage((p) =>
                      Math.min(
                        lastPage,
                        p + 1
                      )
                    )
                  }
                  disabled={
                    page >= lastPage ||
                    loading
                  }
                  aria-label="Next page"
                >
                  <ChevronRight
                    size={18}
                  />
                </button>
              </div>

              <></>
            </footer>
          </section>
        </div>

        {                   }

        <aside
          className="hta-sidebar"
          aria-label="Calendar and daily schedule"
        >
          <DateCalendar
            month={month}
            selected={scheduleDate}
            today={today}
            onMonth={shiftMonth}
            onSelect={pickDate}
          />

          <section className="hta-sidecard hta-schedule-card">
            <div className="hta-side-title">
              <Clock3 size={20} />

              <h2>
                {scheduleDate === today
                  ? "Today's Schedule"
                  : "Daily Schedule"}
              </h2>
            </div>

            <div className="hta-schedule-sub">
              <span>
                {displayDate(
                  scheduleDate
                )}
              </span>

              <button
                type="button"
                onClick={() =>
                  pickDate(
                    scheduleDate
                  )
                }
              >
                View Date
                <ArrowRight size={14} />
              </button>
            </div>

            {scheduleLoading ? (
              <p className="hta-muted">
                Loading schedule…
              </p>
            ) : schedule.length === 0 ? (
              <p className="hta-muted">
                No appointments on this date.
              </p>
            ) : (
              <div className="hta-timeline">
                {schedule
                  .slice(0, 6)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="hta-timeline-item"
                    >
                      <time>
                        {displayTime(
                          appointmentTime(
                            item
                          )
                        )}
                      </time>

                      <span
                        className={`hta-timeline-dot hta-dot--${item.status}`}
                      />

                      <div>
                        <strong>
                          {item.patient
                            ?.full_name ||
                            "Patient"}
                        </strong>

                        <small>
                          {item.doctor?.name ||
                            "Doctor"}
                        </small>

                        <span
                          className={`hta-status hta-status--${item.status}`}
                        >
                          {statusLabel(
                            item.status
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {scheduleTotal > 6 && (
              <p className="hta-side-help">
                Showing 6 of{" "}
                {scheduleTotal}. Use
                “View Date” for the
                paginated list.
              </p>
            )}
          </section>

          {                }

          <motion.button
            type="button"
            className="hta-quickbook"
            onClick={() =>
              setModal({
                mode: "create",
                prefillDate:
                  scheduleDate,
              })
            }
            whileHover={
              reduced
                ? undefined
                : { y: -3 }
            }
          >
            <span>
              <CalendarCheck2
                size={24}
              />
            </span>

            <span>
              <strong>
                Quick Book Appointment
              </strong>

              <small>
                Choose a patient,
                doctor and time
              </small>
            </span>

            <ArrowRight size={19} />
          </motion.button>
        </aside>
      </div>

      {                  }

      {modal && (
        <AppointmentModal
          key={`${modal.mode}-${
            modal.item?.id || "new"
          }`}
          modal={modal}
          role={role}
          onClose={() =>
            setModal(null)
          }
          onSaved={saved}
        />
      )}
    </div>
  );
}
