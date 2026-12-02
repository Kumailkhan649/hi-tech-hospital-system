import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';

import {
  Activity, Building2, CalendarDays, CheckCircle2,
  ChevronLeft, ChevronRight, Download, Eye,
  FlaskConical, HeartPulse, Headphones, Landmark,
  Pencil, Pill, Plus, RefreshCw, ScanLine,
  Search, SlidersHorizontal, Stethoscope,
  Trash2, Users, Wallet, X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import FormModal from '../components/FormModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deactivateDepartment,
} from '../api/departments.js';

import { getUsers, updateUser } from '../api/users.js';
import { getAppointments } from '../api/appointments.js';

import './departments-step13.css';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                             
            
                                             

const EMPTY = {
  name: '',
  description: '',
  status: 'active',
};

const PAGE_SIZES = [5, 10, 20];

                                             
          
                                             

function errorMessage(error) {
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

function fmtDate(value) {
  const date = String(value || '').slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return '—';
  }

  const [y, m, d] = date.split('-').map(Number);

  return new Date(y, m - 1, d).toLocaleDateString(
    'en-GB',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }
  );
}

function todayInPakistan() {
  const items = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const part = (key) =>
    items.find((item) => item.type === key)?.value || '';

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function departmentIcon(name) {
  const n = String(name || '').toLowerCase();

  if (/general|medicine|consult/.test(n))
    return Stethoscope;

  if (/cardio|heart/.test(n))
    return HeartPulse;

  if (/radio|imaging|scan/.test(n))
    return ScanLine;

  if (/lab|patholog/.test(n))
    return FlaskConical;

  if (/pharm|drug/.test(n))
    return Pill;

  if (/physio|rehabil/.test(n))
    return Activity;

  if (/recept|front desk/.test(n))
    return Headphones;

  if (/bill|account|financ/.test(n))
    return Wallet;

  if (/admin|management/.test(n))
    return Landmark;

  return Building2;
}

function deptTone(name) {
  const n = String(name || '').toLowerCase();

  if (/cardio|heart/.test(n)) return 'rose';
  if (/lab|patholog/.test(n)) return 'purple';
  if (/pharm/.test(n)) return 'orange';
  if (/physio/.test(n)) return 'green';
  if (/bill/.test(n)) return 'amber';

  return 'blue';
}

function userDepartmentId(user) {
  return (
    user?.department?.id ??
    user?.department_id ??
    null
  );
}

                                             
                                   
                                             

async function fetchDoctorUsers() {
  const first = await getUsers({
    role: 'doctor',
    page: 1,
  });

  let people = Array.isArray(first?.data?.data)
    ? first.data.data
    : [];

  const last = Math.max(
    1,
    Number(first?.data?.meta?.last_page || 1)
  );

  for (let page = 2; page <= last; page += 1) {
    const response = await getUsers({
      role: 'doctor',
      page,
    });

    people = people.concat(
      Array.isArray(response?.data?.data)
        ? response.data.data
        : []
    );
  }

  return people;
}

                                             
             
                                             

function csvCell(value) {
  let text = String(value ?? '');

  if (/^[\s]*[=+@-]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(records, doctorCounts) {
  const headers = [
    'ID',
    'Department',
    'Description',
    'Assigned Doctors',
    'Status',
    'Created At',
  ];

  const lines = [
    headers,
    ...records.map((item) => [
      item.id,
      item.name,
      item.description || '',
      doctorCounts.get(String(item.id)) ??
        'Unavailable',
      item.status,
      item.created_at
        ? fmtDate(item.created_at)
        : '',
    ]),
  ];

  const csv =
    '\ufeff' +
    lines
      .map((line) => line.map(csvCell).join(','))
      .join('\r\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  a.href = url;
  a.download = 'hitech-departments.csv';

  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

                                             
                           
                                             

function DetailModal({
  department,
  doctors,
  doctorsReady,
  canManage,
  onAssign,
  onClose,
}) {
  useEffect(() => {
    const esc = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', esc);

    return () =>
      document.removeEventListener('keydown', esc);
  }, [onClose]);

  const assigned = doctors.filter(
    (doctor) =>
      String(userDepartmentId(doctor)) ===
      String(department.id)
  );

  const Icon = departmentIcon(department.name);

  return createPortal(
    <div
      className="htp-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="htp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="htp-detail-title"
      >
        <header className="htp-dialog-head">
          <span
            className={`htp-dept-icon htp-${deptTone(
              department.name
            )}`}
          >
            <Icon size={26} />
          </span>

          <div>
            <h2 id="htp-detail-title">
              {department.name}
            </h2>

            <p>
              Department details and assigned doctors
            </p>
          </div>

          <button
            className="htp-close"
            type="button"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>

        <div className="htp-dialog-body">
          <span
            className={`htp-status ${
              department.status === 'active'
                ? 'is-active'
                : 'is-inactive'
            }`}
          >
            {department.status === 'active'
              ? 'Active'
              : 'Inactive'}
          </span>

          <h3>Description</h3>

          <p>
            {department.description ||
              'No description has been provided.'}
          </p>

          <h3>Assigned Doctors</h3>

          {!doctorsReady ? (
            <p className="htp-muted">
              Doctor assignments are unavailable
              right now.
            </p>
          ) : assigned.length ? (
            <div className="htp-people">
              {assigned.map((doctor) => (
                <div key={doctor.id}>
                  <span className="htp-person-avatar">
                    {String(doctor.name || '?')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((x) => x[0])
                      .join('')
                      .toUpperCase()}
                  </span>

                  <span>
                    <strong>{doctor.name}</strong>
                    <small>
                      {doctor.email || 'No email'}
                    </small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="htp-muted">
              No doctors currently assigned.
            </p>
          )}
        </div>

        <footer className="htp-dialog-footer">
          <button
            type="button"
            className="htp-outline"
            onClick={onClose}
          >
            Close
          </button>

          {canManage && (
            <button
              type="button"
              className="htp-primary"
              onClick={() => {
                onClose();
                onAssign(department);
              }}
            >
              <Users size={16} />
              Manage Doctors
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body
  );
}

                                             
                       
                                             

function AssignDoctorsDialog({
  department,
  onClose,
  onChanged,
}) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      setPeople(await fetchDoctorUsers());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const esc = (event) => {
      if (
        event.key === 'Escape' &&
        savingId === null
      ) {
        onClose();
      }
    };

    document.addEventListener('keydown', esc);

    return () =>
      document.removeEventListener('keydown', esc);
  }, [onClose, savingId]);

  const visible = people.filter((p) =>
    [p.name, p.email].some((v) =>
      String(v || '')
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );

  async function toggle(person) {
    if (savingId !== null) return;

    const assigned =
      String(userDepartmentId(person)) ===
      String(department.id);

    const currentDept = person.department?.name;

    if (
      !assigned &&
      currentDept &&
      !await requestSiteConfirm(
        `Move ${person.name} from "${currentDept}" to "${department.name}"?`
      )
    ) {
      return;
    }

    setSavingId(person.id);
    setError('');

    try {
      await updateUser(person.id, {
        department_id: assigned
          ? null
          : department.id,
      });

      const next = await fetchDoctorUsers();

      setPeople(next);
      onChanged(next);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  return createPortal(
    <div className="htp-overlay">
      <section
        className="htp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="htp-assign-title"
      >
        <header className="htp-dialog-head">
          <span className="htp-dept-icon htp-blue">
            <Users size={25} />
          </span>

          <div>
            <h2 id="htp-assign-title">
              Assign Doctors
            </h2>

            <p>{department.name}</p>
          </div>

          <button
            type="button"
            className="htp-close"
            onClick={onClose}
            disabled={savingId !== null}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </header>

        <div className="htp-dialog-body">
          <label className="htp-assign-search">
            <Search size={16} />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search doctors..."
            />
          </label>

          {error && (
            <p
              className="htp-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {loading ? (
            <p className="htp-muted">
              Loading doctors...
            </p>
          ) : visible.length ? (
            <div className="htp-assign-list">
              {visible.map((person) => {
                const assigned =
                  String(userDepartmentId(person)) ===
                  String(department.id);

                return (
                  <div key={person.id}>
                    <span className="htp-person-avatar">
                      {String(person.name || '?')
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((x) => x[0])
                        .join('')
                        .toUpperCase()}
                    </span>

                    <span className="htp-assign-name">
                      <strong>{person.name}</strong>

                      <small>
                        {person.department?.name ||
                          'Unassigned'}
                        {' · '}
                        {person.email || 'No email'}
                      </small>
                    </span>

                    <button
                      type="button"
                      className={
                        assigned
                          ? 'htp-unassign'
                          : 'htp-primary'
                      }
                      disabled={savingId !== null}
                      onClick={() => toggle(person)}
                    >
                      {savingId === person.id
                        ? 'Saving...'
                        : assigned
                          ? 'Remove'
                          : 'Assign'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="htp-muted">
              No matching doctors found.
            </p>
          )}

          <p className="htp-muted htp-small">
            Each doctor can be assigned to one
            department at a time.
          </p>
        </div>

        <footer className="htp-dialog-footer">
          <button
            className="htp-outline"
            type="button"
            disabled={savingId !== null}
            onClick={onClose}
          >
            Done
          </button>
        </footer>
      </section>
    </div>,
    document.body
  );
}

                                             
                        
                                             

export default function Departments() {
  const { user } = useAuth();

  const role =
    typeof user?.role === 'object'
      ? user.role?.slug
      : user?.role;

  const canManage = [
    'super-admin',
    'admin',
    'manager',
  ].includes(role);

  const reducedMotion = useReducedMotion();

  const today = useMemo(todayInPakistan, []);

                  

  const [departments, setDepartments] =
    useState([]);

  const [doctorUsers, setDoctorUsers] =
    useState([]);

  const [doctorsReady, setDoctorsReady] =
    useState(false);

  const [doctorsError, setDoctorsError] =
    useState('');

  const [todayCount, setTodayCount] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState('');

  const [notice, setNotice] =
    useState('');

  const [revision, setRevision] =
    useState(0);

                     

  const [tab, setTab] =
    useState('all');

  const [search, setSearch] =
    useState('');

  const [sort, setSort] =
    useState('name');

  const [page, setPage] =
    useState(1);

  const [perPage, setPerPage] =
    useState(5);

  const [selectedIds, setSelectedIds] =
    useState([]);

                    

  const [adding, setAdding] =
    useState(false);

  const [editing, setEditing] =
    useState(null);

  const [form, setForm] =
    useState(EMPTY);

  const [saving, setSaving] =
    useState(false);

  const [saveError, setSaveError] =
    useState('');

  const [deactivating, setDeactivating] =
    useState(null);

  const [deactivateBusy, setDeactivateBusy] =
    useState(false);

  const [detail, setDetail] =
    useState(null);

  const [assigning, setAssigning] =
    useState(null);

  const refresh = () =>
    setRevision((n) => n + 1);

                                          
                     
                                          

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError('');

    getDepartments()
      .then((res) => {
        if (!live) return;

        setDepartments(
          Array.isArray(res?.data?.departments)
            ? res.data.departments
            : []
        );
      })
      .catch((err) => {
        if (live) {
          setError(errorMessage(err));
        }
      })
      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [revision]);

                                          
                            
                                          

  useEffect(() => {
    let live = true;

    setDoctorsReady(false);
    setDoctorsError('');

    fetchDoctorUsers()
      .then((people) => {
        if (live) {
          setDoctorUsers(people);
          setDoctorsReady(true);
        }
      })
      .catch((err) => {
        if (live) {
          setDoctorsError(errorMessage(err));
        }
      });

    return () => {
      live = false;
    };
  }, [revision]);

                                          
                               
                                          

  useEffect(() => {
    let live = true;

    setTodayCount(null);

    getAppointments({
      page: 1,
      date: today,
    })
      .then((res) => {
        if (!live) return;

        const t =
          res?.data?.meta?.total ??
          res?.data?.total;

        setTodayCount(
          t == null ? null : Number(t)
        );
      })
      .catch(() => {
        if (live) {
          setTodayCount(null);
        }
      });

    return () => {
      live = false;
    };
  }, [today, revision]);

                                          
                                  
                                          

  const counts = useMemo(() => {
    const map = new Map();

    for (const person of doctorUsers) {
      const id = userDepartmentId(person);

      if (id != null) {
        map.set(
          String(id),
          (map.get(String(id)) || 0) + 1
        );
      }
    }

    return map;
  }, [doctorUsers]);

                                          
               
                                          

  const stats = [
    {
      label: 'Total Departments',
      value: loading
        ? null
        : departments.length,
      Icon: Building2,
      tone: 'blue',
      caption: 'Recorded departments',
    },
    {
      label: 'Active Departments',
      value: loading
        ? null
        : departments.filter(
            (d) => d.status === 'active'
          ).length,
      Icon: CheckCircle2,
      tone: 'green',
      caption: 'Currently active',
    },
    {
      label: 'Assigned Doctors',
      value: doctorsReady
        ? doctorUsers.filter(
            (u) =>
              userDepartmentId(u) != null
          ).length
        : null,
      Icon: Users,
      tone: 'purple',
      caption: 'Doctor assignments',
    },
    {
      label: "Today's Appointments",
      value: todayCount,
      Icon: CalendarDays,
      tone: 'rose',
      caption: fmtDate(today),
    },
  ];

                                          
                    
                                          

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    const result = departments.filter((d) => {
      return (
        (tab === 'all' || d.status === tab) &&
        (!q ||
          [
            d.name,
            d.description,
            d.status,
          ].some((s) =>
            String(s || '')
              .toLowerCase()
              .includes(q)
          ))
      );
    });

    result.sort((a, b) => {
      if (sort === 'created') {
        return (
          new Date(b.created_at || 0) -
          new Date(a.created_at || 0)
        );
      }

      if (sort === 'doctors') {
        return (
          (counts.get(String(b.id)) || 0) -
          (counts.get(String(a.id)) || 0)
        );
      }

      return String(a.name || '').localeCompare(
        String(b.name || '')
      );
    });

    return result;
  }, [
    departments,
    tab,
    search,
    sort,
    counts,
  ]);

                                          
               
                                          

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / perPage)
  );

  const currentPage = Math.min(
    page,
    pageCount
  );

  const shown = filtered.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage
  );

  const checkedOnPage =
    shown.length > 0 &&
    shown.every((d) =>
      selectedIds.includes(d.id)
    );

                                          
            
                                          

  function changeTab(value) {
    setTab(value);
    setPage(1);
    setSelectedIds([]);
  }

  function changeSearch(value) {
    setSearch(value);
    setPage(1);
    setSelectedIds([]);
  }

  function openAdd() {
    setForm(EMPTY);
    setSaveError('');
    setAdding(true);
  }

  function openEdit(dept) {
    setForm({
      name: dept.name,
      description: dept.description || '',
      status: dept.status || 'active',
    });

    setSaveError('');
    setEditing(dept);
  }

  function changeForm(e) {
    setForm((f) => ({
      ...f,
      [e.target.name]: e.target.value,
    }));
  }

                                          
                          
                                          

  async function saveDepartment(e) {
    e.preventDefault();

    if (!canManage || saving) {
      return;
    }

    setSaveError('');
    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        status: form.status,
      };

      if (editing) {
        await updateDepartment(
          editing.id,
          payload
        );
      } else {
        await createDepartment(payload);
      }

      setNotice(
        editing
          ? 'Department updated successfully.'
          : 'Department created successfully.'
      );

      setEditing(null);
      setAdding(false);

      refresh();
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

                                          
                          
                                          

  async function confirmDeactivate() {
    if (
      !canManage ||
      !deactivating ||
      deactivateBusy
    ) {
      return;
    }

    setDeactivateBusy(true);

    try {
      await deactivateDepartment(
        deactivating.id
      );

      setNotice(
        `"${deactivating.name}" marked inactive. You can reactivate it through Edit.`
      );

      setDeactivating(null);
      refresh();
    } catch (err) {
      setError(errorMessage(err));
      setDeactivating(null);
    } finally {
      setDeactivateBusy(false);
    }
  }

                                          
                    
                                          

  function toggleAll() {
    const ids = shown.map((d) => d.id);

    setSelectedIds((old) =>
      checkedOnPage
        ? old.filter(
            (id) => !ids.includes(id)
          )
        : [
            ...new Set([
              ...old,
              ...ids,
            ]),
          ]
    );
  }

  function doExport() {
    const records = selectedIds.length
      ? departments.filter((d) =>
          selectedIds.includes(d.id)
        )
      : filtered;

    downloadCsv(
      records,
      doctorsReady
        ? counts
        : new Map()
    );
  }

                                          
             
                                          

  return (
    <div className="htp-page">

      {          }

      <section className="htp-hero">
        <nav className="htp-crumb">
          <Link to="/dashboard">
            Dashboard
          </Link>

          <ChevronRight size={15} />

          <strong>
            Departments
          </strong>
        </nav>

        <div className="htp-hero-content">
          <div className="htp-intro">
            <h1>Departments</h1>

            <p>
              Manage hospital departments,
              services and assigned medical staff.
            </p>
          </div>

        </div>
      </section>

      {               }

      <section
        className="htp-stats"
        aria-label="Department statistics"
      >
        {stats.map(
          ({
            label,
            value,
            Icon,
            tone,
            caption,
          }) => (
            <motion.article
              key={label}
              className={`htp-stat htp-tone-${tone}`}
              whileHover={
                reducedMotion
                  ? undefined
                  : { y: -3 }
              }
              transition={{
                duration: 0.16,
              }}
            >
              <span className="htp-stat-icon">
                <Icon size={23} />
              </span>

              <span className="htp-stat-text">
                <small>{label}</small>

                <strong>
                  {value == null
                    ? '—'
                    : value}
                </strong>

                <em>{caption}</em>
              </span>

              <span
                className="htp-bars"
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

      {                         }

      <section className="htp-toolbar">
        <div
          className="htp-tabs"
          role="tablist"
          aria-label="Department status"
        >
          {[
            ['all', 'All Departments'],
            ['active', 'Active'],
            ['inactive', 'Inactive'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={
                tab === key
                  ? 'active'
                  : ''
              }
              onClick={() =>
                changeTab(key)
              }
            >
              {label}
            </button>
          ))}
        </div>

        <label className="htp-search">
          <Search size={17} />

          <input
            type="search"
            placeholder="Search departments..."
            value={search}
            onChange={(e) =>
              changeSearch(
                e.target.value
              )
            }
          />
        </label>

        {canManage && (
          <button
            type="button"
            className="htp-primary"
            onClick={openAdd}
          >
            <Plus size={17} />
            Add Department
          </button>
        )}
      </section>

      {              }

      {notice && (
        <div
          className="htp-notice"
          role="status"
        >
          <CheckCircle2 size={17} />

          {notice}

          <button
            type="button"
            onClick={() =>
              setNotice('')
            }
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div
          className="htp-error"
          role="alert"
        >
          {error}

          <button
            type="button"
            onClick={refresh}
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {doctorsError && (
        <p className="htp-muted htp-datalimit">
          Doctor counts unavailable: {doctorsError}
        </p>
      )}

      {                      }

      <section
        className="htp-card-grid"
        aria-label="Department cards"
      >
        {loading ? (
          <p className="htp-muted">
            Loading departments...
          </p>
        ) : filtered.length === 0 ? (
          <p className="htp-muted">
            No matching departments found.
          </p>
        ) : (
          filtered.map((dept) => {
            const Icon = departmentIcon(
              dept.name
            );

            return (
              <motion.button
                type="button"
                key={dept.id}
                className="htp-card"
                whileHover={
                  reducedMotion
                    ? undefined
                    : { y: -3 }
                }
                onClick={() =>
                  setDetail(dept)
                }
              >
                <span
                  className={`htp-dept-icon htp-${deptTone(
                    dept.name
                  )}`}
                >
                  <Icon size={24} />
                </span>

                <span className="htp-card-text">
                  <strong>
                    {dept.name}
                  </strong>

                  <small>
                    {doctorsReady
                      ? `${
                          counts.get(
                            String(dept.id)
                          ) || 0
                        } assigned doctors`
                      : 'Doctor count unavailable'}

                    {' · '}

                    {dept.status === 'active'
                      ? 'Active'
                      : 'Inactive'}
                  </small>
                </span>

                <ChevronRight
                  size={18}
                  className="htp-card-arrow"
                />
              </motion.button>
            );
          })
        )}
      </section>

      {                }

      <section className="htp-table-panel">
        <div className="htp-table-head">
          <div>
            <h2>
              <Building2 size={19} />

              Departments List

              <span>
                ({filtered.length})
              </span>
            </h2>

            <p>
              Actual department records
              and assignments
            </p>
          </div>

          <div className="htp-table-controls">
            <label className="htp-sort">
              <SlidersHorizontal size={15} />

              <select
                value={sort}
                aria-label="Sort departments"
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="name">
                  Name A–Z
                </option>

                <option value="created">
                  Newest
                </option>

                <option value="doctors">
                  Most Doctors
                </option>
              </select>
            </label>

            <button
              type="button"
              className="htp-outline"
              onClick={doExport}
              disabled={
                loading ||
                filtered.length === 0
              }
            >
              <Download size={16} />

              Export CSV

              {selectedIds.length
                ? ` (${selectedIds.length})`
                : ''}
            </button>

            <button
              type="button"
              className="htp-refresh"
              onClick={refresh}
              title="Refresh"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        <div className="htp-table-scroll">
          <table className="htp-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Select all departments on this page"
                    checked={checkedOnPage}
                    onChange={toggleAll}
                  />
                </th>

                <th>#</th>
                <th>Department</th>
                <th>Description</th>
                <th>Assigned Doctors</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="htp-empty"
                  >
                    Loading departments...
                  </td>
                </tr>
              ) : shown.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="htp-empty"
                  >
                    No departments found.
                  </td>
                </tr>
              ) : (
                shown.map((dept, i) => {
                  const Icon = departmentIcon(
                    dept.name
                  );

                  return (
                    <tr key={dept.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${dept.name}`}
                          checked={selectedIds.includes(
                            dept.id
                          )}
                          onChange={(e) =>
                            setSelectedIds(
                              (old) =>
                                e.target.checked
                                  ? [
                                      ...new Set([
                                        ...old,
                                        dept.id,
                                      ]),
                                    ]
                                  : old.filter(
                                      (id) =>
                                        id !== dept.id
                                    )
                            )
                          }
                        />
                      </td>

                      <td className="htp-row-number">
                        {(currentPage - 1) *
                          perPage +
                          i +
                          1}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="htp-dept-name"
                          onClick={() =>
                            setDetail(dept)
                          }
                        >
                          <span
                            className={`htp-mini-icon htp-${deptTone(
                              dept.name
                            )}`}
                          >
                            <Icon size={16} />
                          </span>

                          <strong>
                            {dept.name}
                          </strong>
                        </button>
                      </td>

                      <td
                        className="htp-description"
                        title={
                          dept.description || ''
                        }
                      >
                        {dept.description || '—'}
                      </td>

                      <td>
                        {doctorsReady
                          ? counts.get(
                              String(dept.id)
                            ) || 0
                          : '—'}
                      </td>

                      <td>
                        <span
                          className={`htp-status ${
                            dept.status === 'active'
                              ? 'is-active'
                              : 'is-inactive'
                          }`}
                        >
                          {dept.status === 'active'
                            ? 'Active'
                            : 'Inactive'}
                        </span>
                      </td>

                      <td className="htp-date">
                        {fmtDate(dept.created_at)}
                      </td>

                      <td>
                        <div className="htp-actions">
                          <button
                            type="button"
                            title="View department"
                            onClick={() =>
                              setDetail(dept)
                            }
                          >
                            <Eye size={16} />
                          </button>

                          {canManage && (
                            <button
                              type="button"
                              title="Assign doctors"
                              onClick={() =>
                                setAssigning(dept)
                              }
                            >
                              <Users size={16} />
                            </button>
                          )}

                          {canManage && (
                            <button
                              type="button"
                              title="Edit department"
                              onClick={() =>
                                openEdit(dept)
                              }
                            >
                              <Pencil size={16} />
                            </button>
                          )}

                          {canManage &&
                            dept.status !==
                              'inactive' && (
                              <button
                                type="button"
                                className="danger"
                                title="Deactivate department"
                                onClick={() =>
                                  setDeactivating(
                                    dept
                                  )
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {                }

        <footer className="htp-pagination">
          <span>
            Showing{' '}
            {filtered.length
              ? (currentPage - 1) *
                  perPage +
                1
              : 0}
            –
            {Math.min(
              currentPage * perPage,
              filtered.length
            )}{' '}
            of {filtered.length} departments
          </span>

          <div className="htp-pages">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(1)
              }
              aria-label="First page"
            >
              <ChevronLeft size={15} />
              <ChevronLeft size={15} />
            </button>

            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(currentPage - 1)
              }
              aria-label="Previous page"
            >
              <ChevronLeft size={15} />
            </button>

            <span>
              {currentPage} / {pageCount}
            </span>

            <button
              type="button"
              disabled={
                currentPage >= pageCount
              }
              onClick={() =>
                setPage(currentPage + 1)
              }
              aria-label="Next page"
            >
              <ChevronRight size={15} />
            </button>

            <button
              type="button"
              disabled={
                currentPage >= pageCount
              }
              onClick={() =>
                setPage(pageCount)
              }
              aria-label="Last page"
            >
              <ChevronRight size={15} />
              <ChevronRight size={15} />
            </button>
          </div>

          <label>
            <select
              aria-label="Rows per page"
              value={perPage}
              onChange={(e) => {
                setPerPage(
                  Number(e.target.value)
                );
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((n) => (
                <option
                  key={n}
                  value={n}
                >
                  {n} / page
                </option>
              ))}
            </select>
          </label>
        </footer>
      </section>

      {                      }

      {(adding || editing) && (
        <FormModal
          title={
            editing
              ? `Edit — ${editing.name}`
              : 'Add Department'
          }
          onClose={() => {
            if (!saving) {
              setAdding(false);
              setEditing(null);
            }
          }}
          onSubmit={saveDepartment}
          submitDisabled={saving}
          submitLabel={
            saving
              ? 'Saving...'
              : editing
                ? 'Save Changes'
                : 'Create Department'
          }
        >
          {saveError && (
            <div
              className="alert alert-danger small"
              role="alert"
            >
              {saveError}
            </div>
          )}

          <div className="htp-form-fields">
            <label>
              Department Name *

              <input
                className="form-control"
                name="name"
                required
                maxLength={255}
                value={form.name}
                onChange={changeForm}
              />
            </label>

            <label>
              Status

              <select
                className="form-select"
                name="status"
                value={form.status}
                onChange={changeForm}
              >
                <option value="active">
                  Active
                </option>

                <option value="inactive">
                  Inactive
                </option>
              </select>
            </label>

            <label className="full">
              Description

              <textarea
                className="form-control"
                name="description"
                rows={4}
                value={form.description}
                onChange={changeForm}
                placeholder="Describe the department and its responsibilities"
              />
            </label>
          </div>
        </FormModal>
      )}

      {                             }

      {deactivating && (
        <ConfirmModal
          title="Deactivate Department"
          message={`Mark "${deactivating.name}" inactive? This does not permanently delete the department.`}
          onConfirm={confirmDeactivate}
          onCancel={() => {
            if (!deactivateBusy) {
              setDeactivating(null);
            }
          }}
        />
      )}

      {                        }

      {detail && (
        <DetailModal
          department={detail}
          doctors={doctorUsers}
          doctorsReady={doctorsReady}
          canManage={canManage}
          onClose={() =>
            setDetail(null)
          }
          onAssign={setAssigning}
        />
      )}

      {                          }

      {assigning && (
        <AssignDoctorsDialog
          department={assigning}
          onClose={() =>
            setAssigning(null)
          }
          onChanged={(next) => {
            setDoctorUsers(next);
            setDoctorsReady(true);
          }}
        />
      )}
    </div>
  );
}