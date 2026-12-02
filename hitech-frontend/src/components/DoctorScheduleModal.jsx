import { useEffect, useState } from "react";

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Trash2,
} from "lucide-react";

import {
  getDoctorSchedules,
  createDoctorSchedule,
  deleteDoctorSchedule,
} from "../api/doctorSchedules.js";
import { requestSiteConfirm } from './siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                           
                           
                                           

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DEFAULT_FORM = {
  day: "monday",
  start_time: "09:00",
  end_time: "17:00",
  break_start_time: "",
  break_end_time: "",
};

function dayName(day) {
  const text = String(day || "");

  return (
    text.charAt(0).toUpperCase() +
    text.slice(1)
  );
}

function getError(error) {
  const validation =
    error?.response?.data?.errors;

  return (
    (validation &&
      Object.values(validation)
        .flat()
        .join(" · ")) ||
    error?.response?.data?.message ||
    error?.message ||
    "Request failed."
  );
}

                                           
                      
                                           

export default function DoctorScheduleModal({
  doctor,
  onClose,
}) {
  const [schedules, setSchedules] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [saveError, setSaveError] =
    useState("");

  const [form, setForm] =
    useState(DEFAULT_FORM);

                          

  const [adding, setAdding] =
    useState(false);

  const [deletingId, setDeletingId] =
    useState(null);

                        

  const [bulkBusy, setBulkBusy] =
    useState(false);

  const [bulkProgress, setBulkProgress] =
    useState("");

  const [bulkResult, setBulkResult] =
    useState(null);

  const busy =
    adding ||
    deletingId !== null ||
    bulkBusy;

                        

  const existingDays = new Set(
    schedules.map((item) =>
      String(item.day).toLowerCase()
    )
  );

  const missingDays = DAYS.filter(
    (day) => !existingDays.has(day)
  );

                                             
                 
                                             

  useEffect(() => {
    let active = true;

    async function initialLoad() {
      setLoading(true);
      setError("");

      try {
        const response =
          await getDoctorSchedules(
            doctor.id
          );

        if (!active) return;

        setSchedules(
          Array.isArray(
            response?.data?.schedules
          )
            ? response.data.schedules
            : []
        );
      } catch (err) {
        if (active) {
          setError(getError(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialLoad();

    return () => {
      active = false;
    };
  }, [doctor.id]);

                                             
                      
                                             

  async function reloadSchedules() {
    const response =
      await getDoctorSchedules(
        doctor.id
      );

    const items = Array.isArray(
      response?.data?.schedules
    )
      ? response.data.schedules
      : [];

    setSchedules(items);
    setError("");

    return items;
  }

                                             
                
                                             

  function handleChange(event) {
    const { name, value } =
      event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

                                             
                   
                                             

  async function handleAdd(event) {
    event.preventDefault();

    if (busy) return;

    setAdding(true);
    setSaveError("");
    setBulkResult(null);

    try {
      await createDoctorSchedule(
        doctor.id,
        form
      );

      setForm(DEFAULT_FORM);

      await reloadSchedules();
    } catch (err) {
      setSaveError(getError(err));
    } finally {
      setAdding(false);
    }
  }

                                             
                      
                                             

  async function handleDelete(
    scheduleId
  ) {
    if (
      busy ||
      !await requestSiteConfirm(
        "Remove this schedule day?"
      )
    ) {
      return;
    }

    setDeletingId(scheduleId);
    setSaveError("");
    setBulkResult(null);

    try {
      await deleteDoctorSchedule(
        scheduleId
      );

      await reloadSchedules();
    } catch (err) {
      setSaveError(getError(err));
    } finally {
      setDeletingId(null);
    }
  }

                                             
                                
                     
                         
                                             

  async function handleAddFullWeek() {
    if (
      busy ||
      loading ||
      error
    ) {
      return;
    }

    setBulkBusy(true);

    setBulkProgress(
      "Checking existing schedule..."
    );

    setBulkResult(null);
    setSaveError("");

    try {
        
                                       
                                  
         

      const current =
        await reloadSchedules();

      const saved = new Set(
        current.map((row) =>
          String(row.day).toLowerCase()
        )
      );

      const missing = DAYS.filter(
        (day) => !saved.has(day)
      );

                                  

      if (missing.length === 0) {
        setBulkResult({
          type: "info",
          text:
            "Monday to Sunday schedules already exist. Nothing was changed.",
        });

        return;
      }

      let created = 0;
      let alreadyAdded = 0;

      const failures = [];

                                  

      for (
        let index = 0;
        index < missing.length;
        index += 1
      ) {
        const day = missing[index];

        setBulkProgress(
          `Saving ${dayName(day)} (${index + 1} of ${missing.length})...`
        );

        try {
          await createDoctorSchedule(
            doctor.id,
            {
              day,
              start_time: "09:00",
              end_time: "17:00",
              break_start_time: null,
              break_end_time: null,
            }
          );

          created += 1;
        } catch (err) {
          const message =
            getError(err);

          if (
            /already exists for this day/i.test(
              message
            )
          ) {
            alreadyAdded += 1;
          } else {
            failures.push(
              `${dayName(day)}: ${message}`
            );
          }
        }
      }

                                   

      try {
        await reloadSchedules();
      } catch (err) {
        failures.push(
          `Refresh: ${getError(err)}`
        );
      }

      const summary = [
        `${created} day(s) added with 9:00 AM–5:00 PM timings.`,
        `${saved.size + alreadyAdded} already existed / were skipped.`,
      ];

      if (failures.length > 0) {
        summary.push(
          `Failed: ${failures.join(" | ")}`
        );
      }

      setBulkResult({
        type:
          failures.length > 0
            ? "warning"
            : "success",

        text: summary.join(" "),
      });
    } catch (err) {
      setBulkResult({
        type: "danger",

        text:
          `Could not verify doctor schedules: ${getError(err)}. ` +
          "No new days were started.",
      });
    } finally {
      setBulkBusy(false);
      setBulkProgress("");
    }
  }

                                             
             
                                             

  return (
    <div
      className="modal d-block"
      style={{
        background:
          "rgba(0,0,0,0.5)",
      }}
    >
      <div className="modal-dialog modal-lg">
        <div className="modal-content">

          {                  }

          <div className="modal-header">
            <h5 className="modal-title text-brand-navy">
              Schedule —{" "}
              {doctor.user?.name}
            </h5>

            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
              disabled={busy}
            />
          </div>

          {                }

          <div className="modal-body">

            {             }

            {loading && (
              <p className="text-muted">
                Loading schedules...
              </p>
            )}

            {               }

            {error && (
              <div
                className="alert alert-danger"
                role="alert"
              >
                {error}
              </div>
            )}

            {                          }

            {!loading && !error && (
              <div className="table-responsive mb-3">
                <table className="table table-sm">

                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Break</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>

                  <tbody>
                    {schedules.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="text-muted"
                        >
                          No schedule set yet.
                        </td>
                      </tr>
                    )}

                    {schedules.map(
                      (item) => (
                        <tr key={item.id}>
                          <td className="text-capitalize">
                            {item.day}
                          </td>

                          <td>
                            {item.start_time}
                          </td>

                          <td>
                            {item.end_time}
                          </td>

                          <td>
                            {item.break_start_time
                              ? `${item.break_start_time} - ${item.break_end_time}`
                              : "—"}
                          </td>

                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              title={`Remove ${item.day}`}
                              onClick={() =>
                                handleDelete(
                                  item.id
                                )
                              }
                              disabled={busy}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {                                    
                                    
                                                }

            <section
              className="mb-4 p-3 rounded-3"
              style={{
                background:
                  "linear-gradient(110deg, #eef7ff, #f7fbff)",

                border:
                  "1px solid #d9e9fb",
              }}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">

                <div>
                  <h6 className="text-brand-navy fw-bold mb-1 d-flex align-items-center gap-2">
                    <CalendarDays size={18} />

                    Quick Schedule — Full Week
                  </h6>

                  <p className="small text-muted mb-0">
                    Monday to Sunday ·
                    9:00 AM–5:00 PM ·
                    No breaks
                  </p>

                  <p
                    className="small mb-0 mt-1"
                    style={{
                      color: "#4773a0",
                    }}
                  >
                    Existing days are skipped automatically.
                  </p>
                </div>

                {                      }

                <button
                  type="button"
                  className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2"
                  onClick={
                    handleAddFullWeek
                  }
                  disabled={
                    busy ||
                    loading ||
                    Boolean(error) ||
                    missingDays.length === 0
                  }
                  style={{
                    minHeight: 40,
                    borderRadius: 9,
                    fontWeight: 700,
                  }}
                >
                  {bulkBusy ? (
                    <>
                      <Clock3 size={17} />
                      Adding...
                    </>
                  ) : missingDays.length === 0 &&
                    !loading ? (
                    <>
                      <CheckCircle2
                        size={17}
                      />
                      Full Week Added
                    </>
                  ) : (
                    <>
                      <CalendarDays
                        size={17}
                      />

                      Add Full Week (
                      {missingDays.length} days)
                    </>
                  )}
                </button>
              </div>

              {              }

              {bulkBusy &&
                bulkProgress && (
                  <p
                    className="small mt-3 mb-0"
                    role="status"
                  >
                    {bulkProgress}
                  </p>
                )}

              {                    }

              {bulkResult && (
                <div
                  className={`alert alert-${bulkResult.type} mt-3 mb-0 py-2 small`}
                  role="status"
                >
                  {bulkResult.text}
                </div>
              )}
            </section>

            {                                    
                                        
                                                }

            <h6 className="text-brand-navy">
              Add Schedule Day
            </h6>

            {saveError && (
              <div
                className="alert alert-danger py-2 small"
                role="alert"
              >
                {saveError}
              </div>
            )}

            <form
              onSubmit={handleAdd}
              className="row g-2"
            >

              {         }

              <div className="col-md-3">
                <label className="form-label small">
                  Day
                </label>

                <select
                  name="day"
                  className="form-select form-select-sm"
                  value={form.day}
                  onChange={handleChange}
                  disabled={busy}
                >
                  {DAYS.map((day) => (
                    <option
                      key={day}
                      value={day}
                    >
                      {dayName(day)}
                    </option>
                  ))}
                </select>
              </div>

              {                }

              <div className="col-md-2">
                <label className="form-label small">
                  Start
                </label>

                <input
                  name="start_time"
                  type="time"
                  className="form-control form-control-sm"
                  value={
                    form.start_time
                  }
                  onChange={
                    handleChange
                  }
                  disabled={busy}
                  required
                />
              </div>

              {              }

              <div className="col-md-2">
                <label className="form-label small">
                  End
                </label>

                <input
                  name="end_time"
                  type="time"
                  className="form-control form-control-sm"
                  value={
                    form.end_time
                  }
                  onChange={
                    handleChange
                  }
                  disabled={busy}
                  required
                />
              </div>

              {                 }

              <div className="col-md-2">
                <label className="form-label small">
                  Break Start
                </label>

                <input
                  name="break_start_time"
                  type="time"
                  className="form-control form-control-sm"
                  value={
                    form.break_start_time
                  }
                  onChange={
                    handleChange
                  }
                  disabled={busy}
                />
              </div>

              {               }

              <div className="col-md-2">
                <label className="form-label small">
                  Break End
                </label>

                <input
                  name="break_end_time"
                  type="time"
                  className="form-control form-control-sm"
                  value={
                    form.break_end_time
                  }
                  onChange={
                    handleChange
                  }
                  disabled={busy}
                />
              </div>

              {                }

              <div className="col-md-1 d-flex align-items-end">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm w-100"
                  disabled={busy}
                >
                  {adding
                    ? "Saving..."
                    : "Add"}
                </button>
              </div>
            </form>

          </div>
        </div>
      </div>
    </div>
  );
}