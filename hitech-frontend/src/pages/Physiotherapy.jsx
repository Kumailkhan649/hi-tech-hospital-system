import { PHYSIOTHERAPY_CONDITION_GROUPS } from '../utils/physiotherapyConditions.js';

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, CalendarClock, CalendarPlus, CheckCircle2, ChevronLeft,
  ChevronRight, CircleAlert, ClipboardList, Eye, HeartPulse,
  LoaderCircle, Pencil, Plus, Printer, RefreshCw, Search,
  Stethoscope, UserRound, Users, X
} from 'lucide-react';
import {
  getPhysioDashboard, getPhysioDetail, getPhysioTherapists,
  searchPhysioPatients, createPhysiotherapyPlan,
  updatePhysiotherapyPlan, createSession, updatePhysioSession
} from '../api/physiotherapy.js';
import './physiotherapy-reference.css';

const emptyPlan = {
  patient_id: '',
  therapist_id: '',
  condition: '',
  goals: '',
  total_sessions_planned: '1',
  status: 'active'
};

const statuses = ['active', 'completed', 'discontinued'];

const dateText = (value) => value
  ? new Date(value).toLocaleString('en-PK', {
      timeZone: 'Asia/Karachi',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  : 'Not scheduled';

const safeDate = (value) =>
  value && !Number.isNaN(new Date(value).getTime())
    ? dateText(value)
    : 'Not scheduled';

const errorText = (err) => {
  const first = Object.values(
    err?.response?.data?.errors || {}
  )[0];

  return first?.[0] ||
    err?.response?.data?.message ||
    err?.message ||
    'Request failed.';
};

const doneCount = (plan) =>
  Number(
    plan?.completed_sessions_count ??
    (plan?.sessions || []).filter(
      (s) => s.status === 'completed'
    ).length ??
    0
  );

const progress = (plan) =>
  Math.min(
    100,
    Math.round(
      doneCount(plan) /
      Math.max(1, Number(plan?.total_sessions_planned || 1)) *
      100
    )
  );

const nameOf = (plan) =>
  plan?.patient?.full_name ||
  `Patient #${plan?.patient_id || '—'}`;

const statusLabel = (value) =>
  ({
    active: 'Active',
    completed: 'Completed',
    discontinued: 'Discontinued',
    scheduled: 'Scheduled',
    missed: 'Missed'
  }[value] || value || '—');

function Metric({ icon: Icon, label, value, suffix }) {
  return (
    <div className="pt-metric">
      <span className="pt-metric-icon">
        <Icon size={23} />
      </span>

      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        <span>{suffix}</span>
      </div>
    </div>
  );
}

export default function Physiotherapy() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [condition, setCondition] = useState('');
  const [therapistFilter, setTherapistFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [refresh, setRefresh] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [tab, setTab] = useState('plan');

  const [therapists, setTherapists] = useState([]);
  const [therapistError, setTherapistError] = useState('');

  const [modal, setModal] = useState('');
  const [form, setForm] = useState(emptyPlan);
  const [patientTerm, setPatientTerm] = useState('');
  const [patientOptions, setPatientOptions] = useState([]);
  const [chosenPatient, setChosenPatient] = useState(null);
  const [patientLoading, setPatientLoading] = useState(false);

  const [sessionDate, setSessionDate] = useState('');
  const [sessionForm, setSessionForm] = useState({
    status: 'scheduled',
    therapist_notes: '',
    progress_notes: ''
  });
  const [editingSessionId, setEditingSessionId] = useState(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearch(search),
      350
    );

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    getPhysioTherapists()
      .then((res) => {
        if (active) {
          setTherapists(res.data?.data || []);
        }
      })
      .catch((err) => {
        if (active) {
          setTherapistError(errorText(err));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');

    getPhysioDashboard({
      page,
      search: debouncedSearch || undefined,
      status: status || undefined,
      condition: condition || undefined,
      therapist_id: therapistFilter || undefined,
      from: from || undefined,
      to: to || undefined
    })
      .then((res) => {
        if (!active) return;

        setData(res.data);

        const rows = res.data?.plans?.data || [];

        setSelectedId((current) =>
          rows.some((item) => item.id === current)
            ? current
            : rows[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) setError(errorText(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    page, debouncedSearch, status, condition,
    therapistFilter, from, to, refresh
  ]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }

    let active = true;

    setDetailLoading(true);
    setDetailError('');

    getPhysioDetail(selectedId)
      .then((res) => {
        if (active) setDetail(res.data.plan);
      })
      .catch((err) => {
        if (active) {
          setDetail(null);
          setDetailError(errorText(err));
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, refresh]);

  useEffect(() => {
    if (
      modal !== 'create' ||
      chosenPatient ||
      patientTerm.trim().length < 2
    ) {
      setPatientOptions([]);
      return;
    }

    let active = true;

    const timer = setTimeout(async () => {
      setPatientLoading(true);

      try {
        const res = await searchPhysioPatients(
          patientTerm.trim()
        );

        if (active) {
          setPatientOptions(res.data?.data || []);
        }
      } catch (err) {
        if (active) setSaveError(errorText(err));
      } finally {
        if (active) setPatientLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [patientTerm, chosenPatient, modal]);

  const rows = data?.plans?.data || [];
  const total = Number(data?.plans?.total || 0);
  const lastPage = Math.max(
    1,
    Number(data?.plans?.last_page || 1)
  );
  const stats = data?.stats || {};

  const maxConditions = Math.max(
    1,
    ...(data?.conditions || []).map(
      (item) => Number(item.total)
    )
  );

  const sessions = detail?.sessions || [];

  const completed = sessions.filter(
    (item) => item.status === 'completed'
  ).length;

  const pct = detail
    ? Math.min(
        100,
        Math.round(
          100 * completed /
          Math.max(1, Number(detail.total_sessions_planned || 1))
        )
      )
    : 0;

  const nextSession = sessions
    .filter(
      (item) =>
        item.status === 'scheduled' &&
        new Date(item.session_date) >= new Date()
    )
    .sort(
      (a, b) =>
        new Date(a.session_date) - new Date(b.session_date)
    )[0];

  const conditions = useMemo(
    () => data?.conditions || [],
    [data]
  );

  const resetPage = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  function openCreate() {
    setModal('create');
    setForm({ ...emptyPlan });
    setPatientTerm('');
    setChosenPatient(null);
    setSaveError('');
  }

  function openEdit() {
    if (!detail) return;

    setForm({
      patient_id: String(detail.patient_id),
      therapist_id: String(detail.therapist_id),
      condition: detail.condition || '',
      goals: detail.goals || '',
      total_sessions_planned: String(
        detail.total_sessions_planned || 1
      ),
      status: detail.status || 'active'
    });

    setSaveError('');
    setModal('edit');
  }

  function openSchedule() {
    if (!selectedId) return;

    setSessionDate('');
    setSaveError('');
    setModal('schedule');
  }

  function openSessionEdit(session) {
    setEditingSessionId(session.id);

    setSessionForm({
      status: session.status || 'scheduled',
      therapist_notes: session.therapist_notes || '',
      progress_notes: session.progress_notes || ''
    });

    setSaveError('');
    setModal('session');
  }

  async function submitPlan(event) {
    event.preventDefault();
    setSaveError('');
    setSaving(true);

    try {
      if (modal === 'create') {
        if (!chosenPatient) {
          throw new Error(
            'Select a patient from the search results.'
          );
        }

        await createPhysiotherapyPlan({
          patient_id: Number(chosenPatient.id),
          therapist_id: Number(form.therapist_id),
          condition: form.condition.trim(),
          goals: form.goals,
          total_sessions_planned: Number(
            form.total_sessions_planned
          )
        });

        setNotice('New treatment plan created.');
        setPage(1);
        setSelectedId(null);
      } else {
        await updatePhysiotherapyPlan(selectedId, {
          condition: form.condition.trim(),
          goals: form.goals,
          total_sessions_planned: Number(
            form.total_sessions_planned
          ),
          status: form.status
        });

        setNotice('Treatment plan updated.');
      }

      setModal('');
      setRefresh((x) => x + 1);
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function submitSession(event) {
    event.preventDefault();
    setSaving(true);
    setSaveError('');

    try {
      if (modal === 'schedule') {
        await createSession(selectedId, {
          session_date: sessionDate
        });

        setNotice('Session scheduled successfully.');
      } else {
        await updatePhysioSession(
          editingSessionId,
          sessionForm
        );

        setNotice('Session status and notes updated.');
      }

      setModal('');
      setRefresh((x) => x + 1);
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pt-page">
      <div className="pt-crumb">
        <Link to="/dashboard">Dashboard</Link>
        <ChevronRight size={14} />
        <strong>Physiotherapy</strong>
      </div>

      <section className="pt-hero">
        <div>
          <span className="pt-eyebrow">
            <HeartPulse size={14} />
            Rehabilitation & Patient Care
          </span>

          <h1>Physiotherapy</h1>

          <p>
            Manage treatment plans, patient progress
            and rehabilitation sessions.
          </p>

          <button
            type="button"
            className="pt-primary"
            onClick={openCreate}
          >
            <Plus size={16} />
            New Treatment Plan
          </button>
        </div>

        <div className="pt-hero-visual" aria-hidden="true">
          <Activity size={90} />
          <span>
            Move Better
            {'\n'}
            Live Healthier
          </span>
        </div>
      </section>

      <div className="pt-metrics">
        <Metric
          icon={Users}
          label="Total Patients"
          value={stats.patients ?? '—'}
          suffix="With treatment plans"
        />

        <Metric
          icon={ClipboardList}
          label="Active Plans"
          value={stats.active_plans ?? '—'}
          suffix="Currently active"
        />

        <Metric
          icon={CheckCircle2}
          label="Completed Sessions"
          value={stats.completed_sessions ?? '—'}
          suffix="All recorded completions"
        />

        <Metric
          icon={CalendarClock}
          label="Upcoming Sessions"
          value={stats.upcoming_sessions ?? '—'}
          suffix="Future scheduled sessions"
        />
      </div>

      {notice && (
        <div className="pt-notice" role="status">
          <CheckCircle2 size={16} />
          {notice}
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="pt-filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) =>
              resetPage(setFrom)(e.target.value)
            }
          />
        </label>

        <label>
          To
          <input
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) =>
              resetPage(setTo)(e.target.value)
            }
          />
        </label>

        <select
          aria-label="Therapist filter"
          value={therapistFilter}
          onChange={(e) =>
            resetPage(setTherapistFilter)(e.target.value)
          }
        >
          <option value="">All Therapists</option>
          {therapists.map((t) => (
            <option value={t.id} key={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Status filter"
          value={status}
          onChange={(e) =>
            resetPage(setStatus)(e.target.value)
          }
        >
          <option value="">All Statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {statusLabel(value)}
            </option>
          ))}
        </select>

        <select
          aria-label="Condition filter"
          value={condition}
          onChange={(e) =>
            resetPage(setCondition)(e.target.value)
          }
        >
          <option value="">All Conditions</option>
                {/* hitech-step55-physiotherapy-condition-filter: dropdown additions, no DB changes */}
                {PHYSIOTHERAPY_CONDITION_GROUPS.map((group) => (
                  <optgroup key={group.category} label={group.category}>
                    {group.conditions.map((condition) => (
                      <option key={condition} value={condition}>{condition}</option>
                    ))}
                  </optgroup>
                ))}
          {conditions.map((c) => (
            <option key={c.condition} value={c.condition}>
              {c.condition}
            </option>
          ))}
        </select>

        <div className="pt-search">
          <Search size={17} />
          <input
            aria-label="Search plans"
            placeholder="Patient, condition, therapist..."
            value={search}
            onChange={(e) =>
              resetPage(setSearch)(e.target.value)
            }
          />
        </div>

        <button
          type="button"
          className="pt-primary"
          onClick={openCreate}
        >
          <Plus size={16} />
          New Plan
        </button>
      </div>

      <p className="pt-filter-note">
        Date filters use the treatment plan creation date.
        Statistics cover all plans you can access.
      </p>

      {therapistError && (
        <p className="pt-error">
          <CircleAlert size={15} />
          {therapistError}
        </p>
      )}

      <div className="pt-layout">
        <section className="pt-card pt-table-card">
          <div className="pt-card-head">
            <div>
              <h2>
                <Stethoscope size={19} />
                Physiotherapy Plans <span>({total})</span>
              </h2>
              <p>Click a row to view treatment details.</p>
            </div>

            <button
              type="button"
              className="pt-icon-btn"
              onClick={() => setRefresh((x) => x + 1)}
              aria-label="Refresh"
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {error && (
            <div className="pt-error">
              <CircleAlert size={16} />
              {error}
            </div>
          )}

          <div className="pt-table-scroll">
            <table className="pt-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Patient</th>
                  <th>Condition</th>
                  <th>Therapist</th>
                  <th>Next Session</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>View</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="pt-center">
                      <LoaderCircle className="pt-spin" />
                      Loading plans...
                    </td>
                  </tr>
                ) : !rows.length ? (
                  <tr>
                    <td colSpan={8} className="pt-center">
                      No matching treatment plans found.
                    </td>
                  </tr>
                ) : rows.map((plan, i) => (
                  <tr
                    key={plan.id}
                    className={
                      selectedId === plan.id
                        ? 'pt-selected-row'
                        : ''
                    }
                    onClick={() => {
                      setSelectedId(plan.id);
                      setTab('plan');
                    }}
                  >
                    <td>{(page - 1) * 20 + i + 1}</td>

                    <td>
                      <span className="pt-patient-cell">
                        <span className="pt-avatar">
                          {(plan.patient?.full_name || 'P')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>

                        <b>{nameOf(plan)}</b>
                      </span>
                    </td>

                    <td>{plan.condition}</td>
                    <td>{plan.therapist?.name || 'Not assigned'}</td>
                    <td>{safeDate(plan.next_session_date)}</td>

                    <td>
                      <div className="pt-progress-cell">
                        <div className="pt-track">
                          <span
                            style={{
                              width: `${progress(plan)}%`
                            }}
                          />
                        </div>
                        <small>{progress(plan)}%</small>
                      </div>
                    </td>

                    <td>
                      <span className={`pt-status pt-status-${plan.status}`}>
                        {statusLabel(plan.status)}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="pt-icon-btn"
                        aria-label={`View ${nameOf(plan)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(plan.id);
                          setTab('plan');
                        }}
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-pagination">
            <span>
              Showing {total ? (page - 1) * 20 + 1 : 0}
              {'–'}
              {Math.min(page * 20, total)} of {total}
            </span>

            <div>
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Previous"
              >
                <ChevronLeft size={17} />
              </button>

              <span>Page {page} of {lastPage}</span>

              <button
                type="button"
                disabled={page >= lastPage || loading}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </section>

        <aside className="pt-sidebar">
          <section className="pt-card pt-detail-card">
            <div className="pt-card-head">
              <h2>Patient Details</h2>

              {detail && (
                <button
                  className="pt-link"
                  type="button"
                  onClick={openEdit}
                >
                  <Pencil size={14} />
                  Edit Plan
                </button>
              )}
            </div>

            {detailLoading ? (
              <p className="pt-muted">
                Loading patient details...
              </p>
            ) : detailError ? (
              <p className="pt-error">{detailError}</p>
            ) : !detail ? (
              <p className="pt-muted">
                Select a treatment plan.
              </p>
            ) : (
              <div className="pt-print-area">
                <div className="pt-profile">
                  <span className="pt-profile-avatar">
                    <UserRound size={26} />
                  </span>

                  <div>
                    <strong>{nameOf(detail)}</strong>
                    <small>
                      ID: {detail.patient?.patient_id || detail.patient_id}
                    </small>
                  </div>
                </div>

                <div className="pt-tabs" role="tablist">
                  {[
                    ['plan', 'Treatment Plan'],
                    ['sessions', 'Sessions'],
                    ['notes', 'Notes']
                  ].map(([id, label]) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tab === id}
                      className={tab === id ? 'active' : ''}
                      key={id}
                      onClick={() => setTab(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {tab === 'plan' && (
                  <div className="pt-details">
                    <div>
                      <span>Condition</span>
                      <b>{detail.condition}</b>
                    </div>

                    <div>
                      <span>Therapist</span>
                      <b>{detail.therapist?.name || '—'}</b>
                    </div>

                    <div>
                      <span>Planned Sessions</span>
                      <b>{detail.total_sessions_planned}</b>
                    </div>

                    <div>
                      <span>Completed</span>
                      <b>{completed}</b>
                    </div>

                    <div>
                      <span>Next Session</span>
                      <b>{safeDate(nextSession?.session_date)}</b>
                    </div>

                    <div>
                      <span>Status</span>
                      <b
                        className={
                          `pt-status pt-status-${detail.status}`
                        }
                      >
                        {statusLabel(detail.status)}
                      </b>
                    </div>

                    <div>
                      <span>Progress</span>
                      <b>{pct}%</b>
                    </div>

                    <div className="pt-track pt-wide">
                      <span style={{ width: `${pct}%` }} />
                    </div>

                    <div className="pt-goals">
                      <span>Goals</span>
                      <p>{detail.goals || 'No goals recorded.'}</p>
                    </div>
                  </div>
                )}

                {tab === 'sessions' && (
                  <div className="pt-session-list">
                    {!sessions.length && (
                      <p className="pt-muted">
                        No sessions recorded.
                      </p>
                    )}

                    {sessions.map((s) => (
                      <div className="pt-session" key={s.id}>
                        <span>
                          <b>{safeDate(s.session_date)}</b>
                          <small>{statusLabel(s.status)}</small>
                        </span>

                        <button
                          type="button"
                          className="pt-link pt-no-print"
                          onClick={() => openSessionEdit(s)}
                        >
                          Update
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {tab === 'notes' && (
                  <div className="pt-session-list">
                    {sessions.filter(
                      (s) =>
                        s.therapist_notes ||
                        s.progress_notes
                    ).length === 0 && (
                      <p className="pt-muted">
                        No therapist or progress notes yet.
                      </p>
                    )}

                    {sessions
                      .filter(
                        (s) =>
                          s.therapist_notes ||
                          s.progress_notes
                      )
                      .map((s) => (
                        <div className="pt-note" key={s.id}>
                          <b>{safeDate(s.session_date)}</b>

                          {s.therapist_notes && (
                            <p>
                              Therapist: {s.therapist_notes}
                            </p>
                          )}

                          {s.progress_notes && (
                            <p>
                              Progress: {s.progress_notes}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                )}

                <div className="pt-detail-actions pt-no-print">
                  <button
                    type="button"
                    className="pt-primary"
                    onClick={openSchedule}
                    disabled={detail.status !== 'active'}
                  >
                    <CalendarPlus size={16} />
                    Schedule Session
                  </button>

                  <button
                    type="button"
                    className="pt-secondary"
                    onClick={() => window.print()}
                  >
                    <Printer size={16} />
                    Print Summary
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="pt-card">
            <div className="pt-card-head">
              <h2>Upcoming Sessions</h2>
              <CalendarClock size={18} />
            </div>

            <div className="pt-upcoming">
              {!(data?.upcoming || []).length && (
                <p className="pt-muted">
                  No upcoming sessions.
                </p>
              )}

              {(data?.upcoming || []).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setSelectedId(item.physiotherapy_plan_id);
                    setTab('sessions');
                  }}
                >
                  <CalendarClock size={18} />

                  <span>
                    <b>
                      {item.plan?.patient?.full_name ||
                        'Patient'}
                    </b>
                    <small>{safeDate(item.session_date)}</small>
                  </span>

                  <span className="pt-status pt-status-active">
                    Scheduled
                  </span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <div className="pt-lower">
        <section className="pt-card">
          <div className="pt-card-head">
            <h2>Treatment Conditions</h2>
            <span className="pt-small">
              Plan distribution
            </span>
          </div>

          <div className="pt-condition-list">
            {!conditions.length && (
              <p className="pt-muted">
                No conditions recorded.
              </p>
            )}

            {conditions.slice(0, 5).map((c) => (
              <div key={c.condition}>
                <span title={c.condition}>
                  {c.condition}
                </span>

                <div className="pt-track">
                  <span
                    style={{
                      width: `${
                        Number(c.total) / maxConditions * 100
                      }%`
                    }}
                  />
                </div>

                <b>{c.total}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-card">
          <div className="pt-card-head">
            <h2>Quick Actions</h2>
          </div>

          <div className="pt-quick">
            <button
              onClick={openCreate}
              type="button"
            >
              <Plus size={17} />
              Create Treatment Plan
            </button>

            <button
              onClick={openSchedule}
              type="button"
              disabled={!detail || detail.status !== 'active'}
            >
              <CalendarPlus size={17} />
              New Session
            </button>

            <button
              onClick={openEdit}
              type="button"
              disabled={!detail}
            >
              <Pencil size={17} />
              Edit Plan
            </button>

            <button
              onClick={() => window.print()}
              type="button"
              disabled={!detail}
            >
              <Printer size={17} />
              Print Summary
            </button>
          </div>
        </section>
      </div>

      {modal && (
        <div
          className="pt-modal-shade"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !saving
            ) {
              setModal('');
            }
          }}
        >
          <section
            className="pt-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Physiotherapy form"
          >
            <div className="pt-modal-head">
              <h2>
                {modal === 'create'
                  ? 'New Treatment Plan'
                  : modal === 'edit'
                    ? 'Edit Treatment Plan'
                    : modal === 'schedule'
                      ? 'Schedule Physiotherapy Session'
                      : 'Update Session'}
              </h2>

              <button
                type="button"
                className="pt-icon-btn"
                disabled={saving}
                onClick={() => setModal('')}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={
                modal === 'create' || modal === 'edit'
                  ? submitPlan
                  : submitSession
              }
              className="pt-modal-body"
            >
              {saveError && (
                <p className="pt-error" role="alert">
                  <CircleAlert size={16} />
                  {saveError}
                </p>
              )}

              {modal === 'create' && (
                <label className="pt-field">
                  Patient *

                  <input
                    required
                    placeholder="Search patient name or ID (2+ characters)"
                    value={patientTerm}
                    onChange={(e) => {
                      setPatientTerm(e.target.value);
                      setChosenPatient(null);
                    }}
                  />

                  {patientLoading && (
                    <small>Searching...</small>
                  )}

                  {!chosenPatient &&
                    patientOptions.length > 0 && (
                      <div className="pt-choices">
                        {patientOptions.map((p) => (
                          <button
                            type="button"
                            key={p.id}
                            onClick={() => {
                              setChosenPatient(p);
                              setPatientTerm(
                                `${p.full_name} (${p.patient_id || p.id})`
                              );
                            }}
                          >
                            <UserRound size={15} />
                            {p.full_name} · {p.patient_id || p.id}
                          </button>
                        ))}
                      </div>
                    )}

                  {chosenPatient && (
                    <small className="pt-green">
                      Selected: {chosenPatient.full_name}
                    </small>
                  )}
                </label>
              )}

              {(modal === 'create' ||
                modal === 'edit') && (
                <>
                  {modal === 'create' && (
                    <label className="pt-field">
                      Therapist *

                      <select
                        required
                        value={form.therapist_id}
                        onChange={(e) =>
                          setForm((v) => ({
                            ...v,
                            therapist_id: e.target.value
                          }))
                        }
                      >
                        <option value="">
                          Select therapist
                        </option>

                        {therapists.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="pt-field">
                    Condition *

                    <input
                      required
                      maxLength={255}
                      value={form.condition}
                      onChange={(e) =>
                        setForm((v) => ({
                          ...v,
                          condition: e.target.value
                        }))
                      }
                    />
                  </label>

                  <label className="pt-field">
                    Treatment Goals

                    <textarea
                      rows="3"
                      value={form.goals}
                      onChange={(e) =>
                        setForm((v) => ({
                          ...v,
                          goals: e.target.value
                        }))
                      }
                    />
                  </label>

                  <label className="pt-field">
                    Total Planned Sessions *

                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={form.total_sessions_planned}
                      onChange={(e) =>
                        setForm((v) => ({
                          ...v,
                          total_sessions_planned: e.target.value
                        }))
                      }
                    />
                  </label>

                  {modal === 'edit' && (
                    <label className="pt-field">
                      Plan Status

                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm((v) => ({
                            ...v,
                            status: e.target.value
                          }))
                        }
                      >
                        {statuses.map((value) => (
                          <option
                            key={value}
                            value={value}
                          >
                            {statusLabel(value)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}

              {modal === 'schedule' && (
                <label className="pt-field">
                  Session Date & Time *

                  <input
                    required
                    type="datetime-local"
                    value={sessionDate}
                    onChange={(e) =>
                      setSessionDate(e.target.value)
                    }
                  />
                </label>
              )}

              {modal === 'session' && (
                <>
                  <label className="pt-field">
                    Session Status

                    <select
                      value={sessionForm.status}
                      onChange={(e) =>
                        setSessionForm((v) => ({
                          ...v,
                          status: e.target.value
                        }))
                      }
                    >
                      <option value="scheduled">
                        Scheduled
                      </option>
                      <option value="completed">
                        Completed
                      </option>
                      <option value="missed">
                        Missed
                      </option>
                    </select>
                  </label>

                  <label className="pt-field">
                    Therapist Notes

                    <textarea
                      rows="3"
                      value={sessionForm.therapist_notes}
                      onChange={(e) =>
                        setSessionForm((v) => ({
                          ...v,
                          therapist_notes: e.target.value
                        }))
                      }
                    />
                  </label>

                  <label className="pt-field">
                    Progress Notes

                    <textarea
                      rows="3"
                      value={sessionForm.progress_notes}
                      onChange={(e) =>
                        setSessionForm((v) => ({
                          ...v,
                          progress_notes: e.target.value
                        }))
                      }
                    />
                  </label>
                </>
              )}

              <div className="pt-modal-actions">
                <button
                  type="button"
                  className="pt-secondary"
                  disabled={saving}
                  onClick={() => setModal('')}
                >
                  Cancel
                </button>

                <button
                  className="pt-primary"
                  disabled={saving}
                  type="submit"
                >
                  {saving ? (
                    <LoaderCircle
                      className="pt-spin"
                      size={16}
                    />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}

                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
