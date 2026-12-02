import { useEffect, useState } from 'react';
import {
  AlertCircle, CalendarDays, CheckCircle2, ChevronDown, ChevronUp,
  ClipboardCheck, LockKeyhole, RefreshCw, Search, ShieldCheck,
  Trash2, UsersRound,
} from 'lucide-react';
import {
  assignPrivateVisits,
  listAssignedPrivateVisits,
  listPrivateVisits,
  removePrivateVisit,
} from '../api/privatePatientManagement.js';
import './private-patient-management.css';
import { requestSiteConfirm } from './siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


function todayInPakistan() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function paged(response) {
  const value = response?.data || {};
  return {
    data: Array.isArray(value.data) ? value.data : [],
    page: Number(value.current_page || 1),
    lastPage: Math.max(1, Number(value.last_page || 1)),
    total: Number(value.total || 0),
  };
}

function errorText(error) {
  const validation = error?.response?.data?.errors;
  const message = validation && Object.values(validation).flat()[0];
  if (message) return String(message);
  if (error?.response?.status === 403) {
    return 'You do not have permission to manage private patient assignments.';
  }
  if (error?.response?.status === 500) {
    return 'This feature is not activated in the database yet. Please complete the controlled migration step before using it.';
  }
  return error?.response?.data?.message || error?.message || 'Request failed. Please retry.';
}

function visitTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

function patientLabel(patient) {
  return String(patient?.full_name || 'Patient name unavailable');
}

const EMPTY_PAGE = { data: [], page: 1, lastPage: 1, total: 0 };

export default function PrivatePatientManagementPanel() {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayInPakistan);
  const [allDates, setAllDates] = useState(false);
  const [tab, setTab] = useState('visits');
  const [page, setPage] = useState(1);
  const [visits, setVisits] = useState(EMPTY_PAGE);
  const [assigned, setAssigned] = useState(EMPTY_PAGE);
  const [pendingIds, setPendingIds] = useState([]);
  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(search.trim());
      setPage(1);
      setPendingIds([]);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoading(true);
    setError('');

    const options = { allDates, search: searchTerm };
    Promise.all([
      listPrivateVisits(date, tab === 'visits' ? page : 1, options),
      listAssignedPrivateVisits(date, tab === 'assigned' ? page : 1, options),
    ])
      .then(([visitResponse, assignedResponse]) => {
        if (!active) return;
        setVisits(paged(visitResponse));
        setAssigned(paged(assignedResponse));
      })
      .catch((err) => {
        if (active) setError(errorText(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [open, date, allDates, searchTerm, tab, page, refresh]);

  function toggleAllDates(value) {
    setAllDates(value);
    setPage(1);
    setPendingIds([]);
    setError('');
    setSuccess('');
    setSearch('');
    setSearchTerm('');
  }

  function changeDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    setDate(value);
    setPage(1);
    setPendingIds([]);
    setSuccess('');
    setSearch('');
    setSearchTerm('');
  }

  function switchTab(value) {
    setTab(value);
    setPage(1);
    setPendingIds([]);
    setSuccess('');
    setSearch('');
    setSearchTerm('');
  }

  function togglePending(id, selected) {
    if (selected) return;
    setPendingIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  const source = tab === 'visits' ? visits : assigned;
  const visibleRows = source.data;

  async function saveSelection() {
    if (working || loading || !pendingIds.length) return;

    // The existing backend requires one service date per request. Keep that
    // invariant by grouping selected appointments by their verified service date.
    const groups = new Map();
    for (const visit of visits.data) {
      if (!pendingIds.includes(visit.appointment_id) || visit.selected) continue;
      const day = allDates ? visit.service_date : date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) {
        setError(`Visit #${visit.appointment_id} has no valid service date. Nothing was saved.`);
        return;
      }
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(visit.appointment_id);
    }

    const count = [...groups.values()].reduce((sum, ids) => sum + ids.length, 0);
    if (!count) return;
    const range = allDates ? 'across all dates' : `from ${date}`;
    if (!await requestSiteConfirm(`Assign ${count} selected visit(s) ${range} to Private Patient Viewer?`)) return;

    setWorking(true);
    setError('');
    setSuccess('');
    let saved = 0;
    try {
      for (const [day, ids] of groups) {
        const response = await assignPrivateVisits(day, ids);
        saved += Number(response?.data?.newly_selected ?? ids.length);
      }
      setPendingIds([]);
      setSuccess(`${saved} visit(s) assigned successfully.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setPendingIds([]);
      setError(`${errorText(err)}${saved ? ` ${saved} earlier visit(s) were saved; the list will refresh.` : ''}`);
      setRefresh((value) => value + 1);
    } finally {
      setWorking(false);
    }
  }

  async function removeAssignment(appointmentId, name) {
    if (working || loading) return;
    if (!await requestSiteConfirm(`Remove private access to ${name}'s visit #${appointmentId}? The original hospital record will remain unchanged.`)) return;
    setWorking(true);
    setError('');
    setSuccess('');
    try {
      await removePrivateVisit(appointmentId);
      setSuccess('Visit removed from the private assignment list.');
      setPendingIds((current) => current.filter((id) => id !== appointmentId));
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setWorking(false);
    }
  }

  const eligible = visits.data.filter((item) => !item.selected);
  const eligibleIds = eligible.map((item) => item.appointment_id);
  const allEligibleSelected = eligibleIds.length > 0 && eligibleIds.every((id) => pendingIds.includes(id));

  function togglePage() {
    setPendingIds((current) => allEligibleSelected
      ? current.filter((id) => !eligibleIds.includes(id))
      : [...new Set([...current, ...eligibleIds])]);
  }

  return (
    <section id="hset-private" className="hset-card hppm-shell" aria-label="Private Patient Management">
      <div className="hppm-header">
        <div className="hppm-intro">
          <span className="hppm-symbol"><ShieldCheck size={21} /></span>
          <div>
            <h2>Private Patient Management</h2>
            <p>Assign individual patient visits to the restricted Private Patient Viewer role.</p>
          </div>
        </div>
        <button
          type="button"
          className="hppm-manage"
          onClick={() => {
            setOpen((value) => !value);
            setError('');
            setSuccess('');
            setPendingIds([]);
          }}
          aria-expanded={open}
          aria-controls="hppm-manager"
        >
          <LockKeyhole size={16} />
          {open ? 'Close Manager' : 'Manage Patients'}
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {open && (
        <div id="hppm-manager" className="hppm-manager" onKeyDown={(event) => {
          // This panel lives inside the existing Hospital Settings form.
          if (event.key === 'Enter') event.preventDefault();
        }}>
          <div className="hppm-toolbar">
            <div className="hppm-scope-row" role="group" aria-label="Choose visit date range">
              <button type="button" className={`hppm-scope-btn ${allDates ? 'is-active' : ''}`}
                aria-pressed={allDates} disabled={loading || working}
                onClick={() => toggleAllDates(true)}>
                <UsersRound size={16} /> All Dates / All Visits
              </button>
              <button type="button" className={`hppm-scope-btn ${!allDates ? 'is-active' : ''}`}
                aria-pressed={!allDates} disabled={loading || working}
                onClick={() => toggleAllDates(false)}>
                <CalendarDays size={16} /> Specific Date
              </button>
              {!allDates && (
                <label className="hppm-date">
                  <span>Visit date</span>
                  <input type="date" value={date} max={todayInPakistan()}
                    onChange={(event) => changeDate(event.target.value)} disabled={working} />
                </label>
              )}
            </div>
            <button type="button" className="hppm-icon-btn" title="Refresh visits"
              onClick={() => { setRefresh((value) => value + 1); setPendingIds([]); }}
              disabled={loading || working}>
              <RefreshCw size={17} /> Refresh
            </button>
          </div>

          <div className="hppm-tabs" role="tablist" aria-label="Private patient manager views">
            <button type="button" role="tab" aria-selected={tab === 'visits'}
              className={tab === 'visits' ? 'is-active' : ''}
              onClick={() => switchTab('visits')}>All Visits ({visits.total})</button>
            <button type="button" role="tab" aria-selected={tab === 'assigned'}
              className={tab === 'assigned' ? 'is-active' : ''}
              onClick={() => switchTab('assigned')}>Assigned visits ({assigned.total})</button>
          </div>

          {error && <div className="hppm-feedback is-error" role="alert"><AlertCircle size={16} />{error}</div>}
          {success && <div className="hppm-feedback is-success" role="status"><CheckCircle2 size={16} />{success}</div>}

          <div className="hppm-searchbar">
            <label className="hppm-search"><Search size={16} />
              <input type="search" value={search} placeholder="Search all visits by patient, ID or phone"
                onChange={(event) => setSearch(event.target.value)} disabled={working} />
            </label>
            <span>{source.total} matching visit(s) {allDates ? 'across all dates' : `on ${date}`} · 50 per page</span>
          </div>

          {tab === 'visits' && !loading && !error && visits.data.length > 0 && (
            <div className="hppm-page-actions">
              <button type="button" onClick={togglePage} disabled={working || !eligibleIds.length}>
                <ClipboardCheck size={15} />
                {allEligibleSelected ? 'Clear pending on page' : 'Select unassigned on page'}
              </button>
              <span>Already assigned visits cannot be selected again.</span>
            </div>
          )}

          <div className="hppm-table-scroll">
            <table className="hppm-table">
              <thead><tr>
                <th scope="col">{tab === 'visits' ? 'Select' : 'Status'}</th>
                <th scope="col">Patient</th>
                <th scope="col">Visit</th>
                <th scope="col">Doctor / Status</th>
                <th scope="col">Private access</th>
              </tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="hppm-empty">Loading patient visits…</td></tr>
                ) : !error && visibleRows.length === 0 ? (
                  <tr><td colSpan={5} className="hppm-empty">
                    {searchTerm ? 'No matching visits found.' : allDates ? 'No appointment visits found.' : 'No visits for the selected date.'}
                  </td></tr>
                ) : !error && visibleRows.map((entry) => {
                  const isVisit = tab === 'visits';
                  const id = entry.appointment_id;
                  const person = entry.patient || {};
                  const active = isVisit ? Boolean(entry.selected) : true;
                  const checked = active || pendingIds.includes(id);
                  const appointmentDate = isVisit ? entry.appointment_date : entry.appointment?.appointment_date;
                  const status = isVisit ? entry.status : entry.appointment?.status;
                  return (
                    <tr key={id}>
                      <td>
                        {isVisit ? (
                          <input type="checkbox" aria-label={`Select ${patientLabel(person)}, visit ${id}`}
                            checked={checked} disabled={active || working}
                            onChange={() => togglePending(id, active)} />
                        ) : <CheckCircle2 size={17} className="hppm-assigned-icon" />}
                      </td>
                      <td>
                        <strong>{patientLabel(person)}</strong>
                        <small>{person.patient_id || `Record #${person.id || '—'}`}</small>
                        {person.phone && <small>{person.phone}</small>}
                      </td>
                      <td><strong>#{id}</strong><small>{allDates ? `${entry.service_date || String(appointmentDate || '').slice(0, 10)} · ` : ''}{visitTime(appointmentDate)}</small></td>
                      <td><span>{entry.doctor || '—'}</span><small>{status || '—'}</small></td>
                      <td>
                        {active ? (
                          <span className="hppm-chip">Assigned</span>
                        ) : (
                          <span className={checked ? 'hppm-chip is-pending' : 'hppm-muted'}>
                            {checked ? 'Pending Done' : 'Not assigned'}
                          </span>
                        )}
                        {tab === 'assigned' && (
                          <button type="button" className="hppm-remove" disabled={working}
                            onClick={() => removeAssignment(id, patientLabel(person))}>
                            <Trash2 size={14} /> Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!error && !loading && source.lastPage > 1 && (
            <div className="hppm-pagination">
              <button type="button" disabled={page <= 1 || working} onClick={() => {
                setPage((p) => p - 1); setPendingIds([]);
              }}>Previous</button>
              <span>Page {source.page} of {source.lastPage}</span>
              <button type="button" disabled={page >= source.lastPage || working} onClick={() => {
                setPage((p) => p + 1); setPendingIds([]);
              }}>Next</button>
            </div>
          )}

          {tab === 'visits' && <div className="hppm-footer">
            <div><UsersRound size={16} /> {pendingIds.length} pending selection(s)</div>
            <button type="button" className="hppm-done" disabled={!pendingIds.length || working || loading || !!error}
              onClick={saveSelection}>{working ? 'Saving…' : `Done — Assign ${pendingIds.length} Visit(s)`}</button>
          </div>}
          <p className="hppm-footnote">Only Admin and Super Admin can assign or remove visits. Original hospital records remain unchanged. This restricted operational view is not a replacement for complete financial or regulatory reporting.</p>
        </div>
      )}
    </section>
  );
}
