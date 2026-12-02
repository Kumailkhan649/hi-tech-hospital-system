
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertCircle, BadgeCheck, BriefcaseBusiness,
  Building2, CheckCircle2, ChevronLeft, ChevronRight,
  Clock3, LockKeyhole, Mail, Pencil, Phone, Plus,
  RefreshCw, Search, ShieldCheck, UserRound, UsersRound,
  UserPlus, Trash2, X
} from 'lucide-react';
import {
  getStaffDirectory,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount
} from '../api/staff.js';
import './staff-reference.css';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const blankForm = {
  name: '',
  email: '',
  phone: '',
  role_id: '',
  department_id: '',
  password: '',
  password_confirmation: '',
  status: 'active'
};

const dateText = (value) => {
  if (!value) return 'Not recorded';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not recorded';

  return date.toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const errorText = (error) => {
  const first = Object.values(
    error?.response?.data?.errors || {}
  )[0];

  return first?.[0] ||
    error?.response?.data?.message ||
    'Unable to complete the request.';
};

function Metric({ icon: Icon, label, value, caption, tone }) {
  return (
    <div className={`stf-metric stf-metric-${tone}`}>
      <div className="stf-metric-icon">
        <Icon size={23} />
      </div>

      <div className="stf-metric-info">
        <span>{label}</span>
        <strong>
          {Number(value || 0).toLocaleString('en-PK')}
        </strong>
        <small>{caption}</small>
      </div>

      <span className="stf-metric-decoration" aria-hidden="true">
        <i /><i /><i />
      </span>
    </div>
  );
}

function Avatar({ name, size = '' }) {
  const initials = String(name || 'Staff')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <span className={`stf-avatar ${size}`}>
      {initials}
    </span>
  );
}

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [canManageManagers, setCanManageManagers] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    suspended: 0,
    clinical: 0
  });

  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState('');
  const [form, setForm] = useState(blankForm);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');

      try {
        const response = await getStaffDirectory({
          page,
          search: debouncedSearch || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          department_id: departmentFilter || undefined
        });

        if (!active) return;

        const payload = response.data || {};
        const rows = Array.isArray(payload.data)
          ? payload.data
          : [];

        setStaff(rows);
        setRoles(payload.roles || []);
        setDepartments(payload.departments || []);
        setStats(payload.stats || {});
        setCanManageManagers(
          Boolean(payload.can_manage_managers)
        );

        setTotal(Number(payload.meta?.total || 0));
        setLastPage(
          Math.max(1, Number(payload.meta?.last_page || 1))
        );

        setSelectedId((current) => {
          const existing = rows.some(
            (item) => item.id === current
          );

          return existing
            ? current
            : rows[0]?.id ?? null;
        });
      } catch (err) {
        if (active) {
          setError(errorText(err));
          setStaff([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [
    page,
    debouncedSearch,
    roleFilter,
    statusFilter,
    departmentFilter,
    refresh
  ]);

  const selected = useMemo(
    () => staff.find((item) => item.id === selectedId) || null,
    [staff, selectedId]
  );

  const canEditSelected = Boolean(
    selected &&
    (canManageManagers || selected.role_slug !== 'manager')
  );

  const assignableRoles = roles.filter(
    (role) =>
      canManageManagers || role.slug !== 'manager'
  );

  const hasFilters = Boolean(
    search || roleFilter || statusFilter || departmentFilter
  );

  function refreshPage() {
    setRefresh((value) => value + 1);
  }

  function updateFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setSearch('');
    setDebouncedSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setDepartmentFilter('');
    setPage(1);
  }

  function openCreate() {
    setForm({ ...blankForm });
    setSaveError('');
    setModal('create');
  }

  function openEdit() {
    if (!selected || !canEditSelected) return;

    setForm({
      name: selected.name || '',
      email: selected.email || '',
      phone: selected.phone || '',
      role_id: String(selected.role_id || ''),
      department_id: selected.department_id
        ? String(selected.department_id)
        : '',
      password: '',
      password_confirmation: '',
      status: selected.status || 'active'
    });

    setSaveError('');
    setModal('edit');
  }

  function changeForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function submitForm(event) {
    event.preventDefault();

    if (saving) return;

    setSaveError('');

    if (modal === 'create') {
      if (form.password.length < 8) {
        setSaveError('Password must be at least 8 characters.');
        return;
      }

      if (form.password !== form.password_confirmation) {
        setSaveError('Passwords do not match.');
        return;
      }
    }

    setSaving(true);

    try {
      const basic = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        role_id: Number(form.role_id),
        department_id: form.department_id
          ? Number(form.department_id)
          : null
      };

      if (modal === 'create') {
        await createStaffAccount({
          ...basic,
          password: form.password,
          password_confirmation: form.password_confirmation
        });

        setNotice('New staff account created successfully.');
        setPage(1);
      } else if (selected) {
        await updateStaffAccount(selected.id, {
          ...basic,
          status: form.status
        });

        setNotice('Staff member updated successfully.');
      }

      setModal('');
      setForm({ ...blankForm });
      refreshPage();
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus() {
    if (!selected || !canEditSelected || actionLoading) return;

    const nextStatus = selected.status === 'active'
      ? 'suspended'
      : 'active';

    const verb = nextStatus === 'suspended'
      ? 'suspend'
      : 'activate';

    if (!await requestSiteConfirm(
      `Are you sure you want to ${verb} ${selected.name}'s account?`
    )) return;

    setActionLoading(true);
    setError('');

    try {
      await updateStaffAccount(selected.id, {
        status: nextStatus
      });

      setNotice(
        `${selected.name}'s account is now ${nextStatus}.`
      );

      refreshPage();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function removeStaff() {
    if (
      !selected ||
      !canEditSelected ||
      deleting ||
      actionLoading
    ) {
      return;
    }

    const member = selected;

    const confirmed = await requestSiteConfirm(
      `Are you sure you want to remove "${member.name}"?\n\n` +
      `This account will disappear from Staff Directory and ` +
      `its active login tokens will be revoked.\n\n` +
      `Historical records will not be permanently erased.`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError('');

    try {
      await deleteStaffAccount(member.id);

      setNotice(
        `${member.name} has been removed successfully.`
      );

      setSelectedId(null);
      setPage(1);
      refreshPage();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="stf-page">
      <div className="stf-breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <ChevronRight size={14} />
        <strong>Staff Management</strong>
      </div>

      <section className="stf-hero">
        <div className="stf-hero-copy">
          <div className="stf-hero-label">
            <ShieldCheck size={15} />
            Human Resources & Administration
          </div>

          <h1>Staff Management</h1>

          <p>
            Manage hospital staff, roles, departments and account
            access from one centralized workspace.
          </p>

          <button
            type="button"
            className="stf-btn stf-btn-primary"
            onClick={openCreate}
          >
            <UserPlus size={17} />
            Add New Staff
          </button>
        </div>

        <div className="stf-hero-graphic" aria-hidden="true">
          <div className="stf-hero-ring stf-ring-1" />
          <div className="stf-hero-ring stf-ring-2" />
          <div className="stf-hero-main-icon">
            <UsersRound size={70} strokeWidth={1.6} />
          </div>
          <div className="stf-hero-badge stf-badge-one">
            <BadgeCheck size={21} />
          </div>
          <div className="stf-hero-badge stf-badge-two">
            <BriefcaseBusiness size={20} />
          </div>
          <span>One Team. Better Care.</span>
        </div>
      </section>

      <section className="stf-metrics">
        <Metric
          icon={UsersRound}
          tone="blue"
          label="Total Staff"
          value={stats.total}
          caption="Registered staff accounts"
        />

        <Metric
          icon={CheckCircle2}
          tone="green"
          label="Active Staff"
          value={stats.active}
          caption="Active accounts"
        />

        <Metric
          icon={LockKeyhole}
          tone="orange"
          label="Suspended Staff"
          value={stats.suspended}
          caption="Suspended accounts"
        />

        <Metric
          icon={Activity}
          tone="purple"
          label="Clinical Team"
          value={stats.clinical}
          caption="Clinical-role accounts"
        />
      </section>

      {notice && (
        <div className="stf-notice stf-success" role="status">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice('')}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="stf-notice stf-danger" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError('')}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="stf-filters">
        <div className="stf-search">
          <Search size={18} />
          <input
            aria-label="Search staff"
            placeholder="Search staff by name, email or phone..."
            value={search}
            onChange={(event) =>
              updateFilter(setSearch, event.target.value)
            }
          />
        </div>

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(event) =>
            updateFilter(setRoleFilter, event.target.value)
          }
        >
          <option value="">All Roles</option>
          {roles.map((role) => (
            <option key={role.id} value={role.slug}>
              {role.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(event) =>
            updateFilter(setDepartmentFilter, event.target.value)
          }
        >
          <option value="">All Departments</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) =>
            updateFilter(setStatusFilter, event.target.value)
          }
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            className="stf-btn stf-btn-outline"
            onClick={clearFilters}
          >
            <X size={15} />
            Clear
          </button>
        )}

        <button
          type="button"
          className="stf-btn stf-btn-primary"
          onClick={openCreate}
        >
          <Plus size={17} />
          Add Staff
        </button>
      </div>

      <div className="stf-layout">
        <section className="stf-card stf-directory">
          <div className="stf-card-heading">
            <div>
              <h2>
                <UsersRound size={19} />
                Staff Directory
                <span>({total})</span>
              </h2>
              <p>
                View and manage authorized staff accounts
              </p>
            </div>

            <button
              type="button"
              className="stf-icon-button"
              aria-label="Refresh staff directory"
              title="Refresh"
              onClick={refreshPage}
              disabled={loading}
            >
              <RefreshCw size={17} />
            </button>
          </div>

          <div className="stf-table-wrap">
            <table className="stf-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Staff Member</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Last Login</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="stf-empty">
                      Loading staff...
                    </td>
                  </tr>
                ) : staff.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="stf-empty">
                      No staff members found.
                    </td>
                  </tr>
                ) : (
                  staff.map((member, index) => (
                    <tr
                      key={member.id}
                      className={
                        selectedId === member.id
                          ? 'stf-row-selected'
                          : ''
                      }
                      onClick={() => setSelectedId(member.id)}
                    >
                      <td>
                        {(page - 1) * 20 + index + 1}
                      </td>

                      <td>
                        <div className="stf-member">
                          <Avatar name={member.name} />

                          <span>
                            <strong>{member.name}</strong>
                            <small>{member.email}</small>
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className="stf-role">
                          {member.role_name || 'Not assigned'}
                        </span>
                      </td>

                      <td>
                        {member.department_name || 'Unassigned'}
                      </td>

                      <td>
                        <span
                          className={`stf-status stf-status-${member.status}`}
                        >
                          <span className="stf-status-dot" />
                          {member.status === 'active'
                            ? 'Active'
                            : member.status === 'suspended'
                              ? 'Suspended'
                              : member.status || 'Unknown'}
                        </span>
                      </td>

                      <td>
                        <span className="stf-muted">
                          {member.last_login_at
                            ? dateText(member.last_login_at)
                            : 'Never recorded'}
                        </span>
                      </td>

                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="stf-pagination">
            <span>
              Showing {total ? (page - 1) * 20 + 1 : 0}
              {'–'}
              {Math.min(page * 20, total)}
              {' '}of {total} staff members
            </span>

            <div className="stf-page-controls">
              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1 || loading}
                onClick={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
              >
                <ChevronLeft size={17} />
              </button>

              <span>Page</span>

              <select
                value={Math.min(page, lastPage)}
                aria-label="Select staff page"
                onChange={(event) =>
                  setPage(Number(event.target.value))
                }
              >
                {Array.from(
                  { length: lastPage },
                  (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {index + 1}
                    </option>
                  )
                )}
              </select>

              <span>/ {lastPage}</span>

              <button
                type="button"
                aria-label="Next page"
                disabled={page >= lastPage || loading}
                onClick={() =>
                  setPage((current) =>
                    Math.min(lastPage, current + 1)
                  )
                }
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </section>

        <aside className="stf-sidebar">
          <section className="stf-card stf-details">
            <div className="stf-card-heading">
              <h2>
                <UserRound size={18} />
                Staff Profile
              </h2>

              {canEditSelected && (
                <button
                  type="button"
                  className="stf-text-button"
                  onClick={openEdit}
                >
                  <Pencil size={15} />
                  Edit Staff
                </button>
              )}
            </div>

            {!selected ? (
              <div className="stf-no-selection">
                <UsersRound size={32} />
                <strong>No staff selected</strong>
                <span>
                  Select a staff member from the directory.
                </span>
              </div>
            ) : (
              <>
                <div className="stf-profile-top">
                  <Avatar name={selected.name} size="stf-avatar-large" />

                  <h3>{selected.name}</h3>

                  <span className="stf-role">
                    {selected.role_name || 'Not assigned'}
                  </span>

                  <span
                    className={`stf-status stf-status-${selected.status}`}
                  >
                    <span className="stf-status-dot" />
                    {selected.status === 'active'
                      ? 'Active Account'
                      : selected.status === 'suspended'
                        ? 'Suspended Account'
                        : selected.status || 'Unknown'}
                  </span>
                </div>

                <div className="stf-profile-info">
                  <div>
                    <Mail size={17} />
                    <span>
                      <small>Email Address</small>
                      <strong>{selected.email}</strong>
                    </span>
                  </div>

                  <div>
                    <Phone size={17} />
                    <span>
                      <small>Phone Number</small>
                      <strong>
                        {selected.phone || 'Not provided'}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <Building2 size={17} />
                    <span>
                      <small>Department</small>
                      <strong>
                        {selected.department_name || 'Unassigned'}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <BriefcaseBusiness size={17} />
                    <span>
                      <small>Role</small>
                      <strong>
                        {selected.role_name || 'Not assigned'}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <Clock3 size={17} />
                    <span>
                      <small>Last Login</small>
                      <strong>
                        {dateText(selected.last_login_at)}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <BadgeCheck size={17} />
                    <span>
                      <small>Account Created</small>
                      <strong>
                        {dateText(selected.created_at)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="stf-profile-actions">
                  <button
                    type="button"
                    className="stf-btn stf-btn-primary"
                    disabled={!canEditSelected}
                    onClick={openEdit}
                  >
                    <Pencil size={16} />
                    Edit Profile
                  </button>

                  <button
                    type="button"
                    className={`stf-btn ${
                      selected.status === 'active'
                        ? 'stf-btn-warning'
                        : 'stf-btn-outline'
                    }`}
                    disabled={!canEditSelected || actionLoading}
                    onClick={changeStatus}
                  >
                    <LockKeyhole size={16} />


                    {actionLoading
                      ? 'Updating...'
                      : selected.status === 'active'
                        ? 'Suspend Account'
                        : 'Activate Account'}
                  </button>

                  <button
                    type="button"
                    className="stf-btn stf-btn-danger"
                    disabled={
                      !canEditSelected ||
                      deleting ||
                      actionLoading
                    }
                    onClick={removeStaff}
                  >
                    <Trash2 size={16} />

                    {deleting
                      ? 'Removing...'
                      : 'Remove Staff'}
                  </button>
                </div>

              </>
            )}
          </section>

          <></>
        </aside>
      </div>

      {modal && (
        <div
          className="stf-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              setModal('');
            }
          }}
        >
          <section
            className="stf-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === 'create'
                ? 'Add staff member'
                : 'Edit staff member'
            }
          >
            <div className="stf-modal-header">
              <div>
                <h2>
                  {modal === 'create'
                    ? 'Add New Staff Member'
                    : 'Edit Staff Member'}
                </h2>

                <p>
                  {modal === 'create'
                    ? 'Create a staff account and assign access.'
                    : 'Update account and department information.'}
                </p>
              </div>

              <button
                type="button"
                className="stf-icon-button"
                aria-label="Close"
                disabled={saving}
                onClick={() => setModal('')}
              >
                <X size={19} />
              </button>
            </div>

            <form
              className="stf-modal-body"
              onSubmit={submitForm}
            >
              {saveError && (
                <div
                  className="stf-notice stf-danger"
                  role="alert"
                >
                  <AlertCircle size={17} />
                  {saveError}
                </div>
              )}

              <div className="stf-form-grid">
                <label className="stf-field">
                  Full Name *

                  <input
                    required
                    maxLength={255}
                    value={form.name}
                    placeholder="Enter full name"
                    onChange={(event) =>
                      changeForm('name', event.target.value)
                    }
                  />
                </label>

                <label className="stf-field">
                  Email Address *

                  <input
                    required
                    type="email"
                    maxLength={255}
                    value={form.email}
                    placeholder="name@example.com"
                    onChange={(event) =>
                      changeForm('email', event.target.value)
                    }
                  />
                </label>

                <label className="stf-field">
                  Phone Number

                  <input
                    type="tel"
                    maxLength={20}
                    value={form.phone}
                    placeholder="Phone number"
                    onChange={(event) =>
                      changeForm('phone', event.target.value)
                    }
                  />
                </label>

                <label className="stf-field">
                  Staff Role *

                  <select
                    required
                    value={form.role_id}
                    onChange={(event) =>
                      changeForm('role_id', event.target.value)
                    }
                  >
                    <option value="">Select staff role</option>

                    {assignableRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="stf-field">
                  Department

                  <select
                    value={form.department_id}
                    onChange={(event) =>
                      changeForm(
                        'department_id',
                        event.target.value
                      )
                    }
                  >
                    <option value="">No department assigned</option>

                    {departments.map((department) => (
                      <option
                        key={department.id}
                        value={department.id}
                      >
                        {department.name}
                      </option>
                    ))}
                  </select>
                </label>

                {modal === 'edit' && (
                  <label className="stf-field">
                    Account Status

                    <select
                      value={form.status}
                      onChange={(event) =>
                        changeForm('status', event.target.value)
                      }
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </label>
                )}

                {modal === 'create' && (
                  <>
                    <label className="stf-field">
                      Password *

                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={form.password}
                        placeholder="Minimum 8 characters"
                        onChange={(event) =>
                          changeForm('password', event.target.value)
                        }
                      />
                    </label>

                    <label className="stf-field">
                      Confirm Password *

                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={form.password_confirmation}
                        placeholder="Re-enter password"
                        onChange={(event) =>
                          changeForm(
                            'password_confirmation',
                            event.target.value
                          )
                        }
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="stf-modal-footer">
                <button
                  type="button"
                  className="stf-btn stf-btn-outline"
                  disabled={saving}
                  onClick={() => setModal('')}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="stf-btn stf-btn-primary"
                  disabled={saving}
                >
                  {saving ? (
                    <RefreshCw size={16} className="stf-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}

                  {saving
                    ? 'Saving...'
                    : modal === 'create'
                      ? 'Create Staff Account'
                      : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
