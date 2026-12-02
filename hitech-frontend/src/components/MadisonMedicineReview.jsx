import { createPortal } from 'react-dom';
import { useEffect, useState, Children, cloneElement, isValidElement } from 'react';
import {
  deleteMadisonMedicineReview,
  getMadisonMedicineReview,
  updateMadisonMedicineReview,
} from '../api/madisonMedicineReview.js';
import './madison-medicine-review.css';
import { requestSiteConfirm } from './siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


// HITECH_MEDICINE_MODAL_V3
function HiTechMedicineModalPortal({ children }) {
  if (typeof document === 'undefined') return children;
  return createPortal(children, document.body);
}


// HITECH_MEDICINE_HIGHLIGHT_V1
function HitechMedicineMatch({ children, query }) {
  const terms = String(query || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  function highlight(value) {
    if (!terms.length) return value;

    const text = String(value);
    const lower = text.toLowerCase();
    const result = [];

    let cursor = 0;

    while (cursor < text.length) {
      let found = -1;
      let matched = '';

      for (const term of terms) {
        const index = lower.indexOf(term, cursor);

        if (
          index !== -1 &&
          (
            found === -1 ||
            index < found ||
            (index === found && term.length > matched.length)
          )
        ) {
          found = index;
          matched = term;
        }
      }

      if (found === -1) {
        result.push(text.slice(cursor));
        break;
      }

      if (found > cursor) {
        result.push(text.slice(cursor, found));
      }

      result.push(
        <mark
          key={'match-' + found}
          className="hitech-medicine-search-highlight"
          style={{
            backgroundColor: '#ffe58f',
            color: '#172b4d',
            borderRadius: '3px',
            padding: '0 1px',
            fontWeight: 700
          }}
        >
          {text.slice(found, found + matched.length)}
        </mark>
      );

      cursor = found + matched.length;
    }

    return result;
  }

  function render(node) {
    if (typeof node === 'string' || typeof node === 'number') {
      return highlight(node);
    }

    if (isValidElement(node) && node.props?.children !== undefined) {
      return cloneElement(node, {
        children: Children.map(node.props.children, render)
      });
    }

    return node;
  }

  return <>{Children.map(children, render)}</>;
}

const PAGE_SIZE = 25;

const statusOptions = [
  ['pending', 'Pending'],
  ['needs_review', 'Needs review'],
  ['verified', 'Verified source'],
  ['rejected', 'Rejected'],
];

function displayPrice(value) {
  if (value === null || value === undefined || value === '') return 'Not readable';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 'Needs review';
  return `PKR ${amount.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function medicineNameIssue(item) {
  if (item.source_kind !== 'ocr_candidate') return '';

  const name = String(item.medicine_name_source || '').trim();

  if (/^(available medicine|medicine\(s\)|medicine list)$/i.test(name)) {
    return 'List heading â€” not a medicine';
  }

  if (/^(te nes|24 308 19289)$/i.test(name)) {
    return 'Unclear OCR â€” use Edit to correct';
  }

  if (/^\d+(?:\.\d+)?\s*(mg|mcg|ml|g|iu|cc)$/i.test(name)) {
    return 'Incomplete medicine name â€” edit required';
  }

  if (!name) {
    return 'Medicine name missing';
  }

  return '';
}

function medicineSourceLabel(value) {
  const source = String(value || '').trim();

  if (/^Madison\s+lists?\s*\.pdf$/i.test(source)) {
    return 'Medicine List (photo)';
  }

  return source || 'Source photo';
}
function editValues(item) {
  return {
    source_pdf: item.source_pdf || '',
    screenshot: String(item.screenshot ?? ''),
    source_row: String(item.source_row ?? ''),
    medicine_name_source: item.medicine_name_source || '',
    medicine_type_source: item.medicine_type_source || '',
    sale_price: item.sale_price ?? '',
    source_kind: item.source_kind || 'ocr_candidate',
    review_status: item.review_status || 'pending',
    review_flags: item.review_flags || '',
  };
}

function errorText(error) {
  const fieldError = Object.values(error?.response?.data?.errors || {})[0];
  return fieldError?.[0] || error?.response?.data?.message || 'Request failed. Try again.';
}

export default function MadisonMedicineReview({ onSelectMedicine, selectedSourceId }) {
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState('source');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [sourceTotal, setSourceTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [denied, setDenied] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  // HITECH_LIVE_MEDICINE_SEARCH_V1
  // Filter saved source medicines as the user types.
  // Uses the existing server search across all pages.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextQuery = search.trim();

      setPage(1);
      setQuery((previous) =>
        previous === nextQuery ? previous : nextQuery
      );
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);
  useEffect(() => {
    if (!open) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const response = await getMadisonMedicineReview({
          search: query,
          page,
          sort: sortMode,
          per_page: PAGE_SIZE,
        });
        if (!active) return;
        const data = response.data;
        const pagination = data?.records || {};
        setRows(Array.isArray(pagination.data) ? pagination.data : []);
        setTotal(Number(pagination.total || 0));
        setSourceTotal(Number(data?.total_source_candidates || 0));
      } catch (err) {
        if (!active) return;
        if (err?.response?.status === 403) {
          setDenied(true);
        } else {
          setError(errorText(err));
        }
        setRows([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, [open, query, page, reload, sortMode]);

  if (denied) return null;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  function startEdit(item) {
    setEditing(item);
    setForm(editValues(item));
    setFormError('');
    setNotice('');
  }

  function changeField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editing || !form || saving) return;
    setSaving(true);
    setFormError('');
    try {
      await updateMadisonMedicineReview(editing.id, {
        ...form,
        screenshot: Number(form.screenshot),
        source_row: Number(form.source_row),
        sale_price: form.sale_price === '' ? null : Number(form.sale_price),
        medicine_type_source: form.medicine_type_source.trim() || null,
        review_flags: form.review_flags.trim() || null,
      });
      setEditing(null);
      setForm(null);
      setNotice('Medicine review entry updated. Active inventory was not changed.');
      setReload((n) => n + 1);
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function removeRow(item) {
    if (deletingId !== null) return;
    const ok = await requestSiteConfirm(
      `Delete "${item.medicine_name_source || 'Unreadable'}" from Medicine Review?\n\nIt will disappear from this review list, but the original staging record will be preserved for recovery. This will NOT delete active pharmacy inventory.`
    );
    if (!ok) return;
    setDeletingId(item.id);
    setError('');
    setNotice('');
    try {
      await deleteMadisonMedicineReview(item.id);
      setNotice('Record removed from review list. Original source preserved.');
      if (rows.length === 1 && page > 1) setPage((p) => p - 1);
      else setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setDeletingId(null);
    }
  }

  const canEdit = (item) => item.review_status !== 'imported_verified';

  return (
    <section className="mmr-section">
      <button type="button" className="mmr-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>
          <strong>Medicine Import Review</strong>
          <small>Photo-extracted medicines â€” not active inventory</small>
        </span>
        <span>{open ? 'Hide list' : 'View source list'}</span>
      </button>

      {open && (
        <div className="mmr-content">
          <div className="mmr-summary">
            <strong>{sourceTotal.toLocaleString('en-PK')} review candidates</strong>
            <span>Names and prices require verification before pharmacy use. Stock, batch and purchase prices have not been supplied.</span>
          </div>

          <form className="mmr-search" onSubmit={handleSearch}>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search source medicine names" aria-label="Search medicine names" />
            <button type="submit">Search</button>
            <button type="button" onClick={() => setReload((n) => n + 1)}>Refresh</button>
                      <label className="hitech-sort-control">
              <span>Sort</span>
              <select aria-label="Sort medicine review results" value={sortMode} onChange={(event) => { setPage(1); setSortMode(event.target.value); }}>
                <option value="source">Sort</option>
                <option value="name_asc">A-Z</option>
                <option value="name_desc">Z-A</option>
                <option value="numeric_asc">ID low</option>
                <option value="numeric_desc">ID high</option>
                <option value="price_asc">Price low</option>
                <option value="price_desc">Price high</option>
              </select>
            </label>
          </form>

          {notice && <p className="mmr-success" role="status">{notice}</p>}
          {error && <p role="alert" className="mmr-error">{error}</p>}

          <div className="mmr-table-wrap">
            <table className="mmr-table">
              <thead>
                <tr>
                  <th>Source #</th>
                  <th>Medicine Name</th>
                  <th>Type</th>
                  <th>Source Sale Price</th>
                  <th>Extraction</th>
                  <th>Review Status</th>
                  <th>Review Flags</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={8}>Loading source records...</td></tr>}
                {!loading && rows.length === 0 && <tr><td colSpan={8}>{error || 'No matching records found.'}</td></tr>}
                {!loading && rows.map((item, index) => (
                  <tr
      key={item.id}
      className={
        onSelectMedicine
          ? `mmr-clickable-row${Number(selectedSourceId) === Number(item.id) ? ' mmr-selected-row' : ''}`
          : undefined
      }
      tabIndex={onSelectMedicine ? 0 : undefined}
      aria-selected={
        onSelectMedicine
          ? Number(selectedSourceId) === Number(item.id)
          : undefined
      }
      onClick={(event) => {
        if (event.target.closest('button, a, input, select, textarea')) return;
        onSelectMedicine?.(item);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectMedicine?.(item);
        }
      }}
    >
                    <td title={item.source_pdf || ''}>{medicineSourceLabel(item.source_pdf)} / {item.screenshot ?? 'â€”'} / {item.source_row ?? 'â€”'}</td>
                    <td><HitechMedicineMatch query={search}>
  {medicineNameIssue(item) ? (
    <span className="mmr-name-alert">
      {medicineNameIssue(item)}
    </span>
  ) : (
    <strong>{item.medicine_name_source || 'Unreadable'}</strong>
  )}
  {item.source_kind === 'ocr_candidate' && (
    <small className="mmr-ocr-note">OCR â€” requires verification</small>
  )}
</HitechMedicineMatch></td>
                    <td>{item.medicine_type_source || 'Not specified'}</td>
                    <td>{displayPrice(item.sale_price)}</td>
                    <td>{item.source_kind === 'visual_transcription' ? 'Visual transcription' : 'OCR candidate'}</td>
                    <td>{item.review_status || 'pending'}</td>
                    <td>{item.review_flags || 'â€”'}</td>
                    <td>
                      <div className="mmr-actions">
                        <button type="button" onClick={() => startEdit(item)} disabled={!canEdit(item) || deletingId !== null}>Edit</button>
                        <button type="button" className="mmr-delete" onClick={() => removeRow(item)} disabled={!canEdit(item) || deletingId !== null}>
                          {deletingId === item.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mmr-pagination">
            <span>{total.toLocaleString('en-PK')} matching records â€” page {page} of {totalPages}</span>
            <div>
              <button type="button" disabled={loading || page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <button type="button" disabled={loading || page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        </div>
      )}

      {editing && form && (
        <HiTechMedicineModalPortal><div className="mmr-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) { setEditing(null); setForm(null); } }}>
          <div className="mmr-modal" role="dialog" aria-modal="true" aria-labelledby="mmr-edit-title">
            <h3 id="mmr-edit-title">Edit Medicine Source</h3>
            <p>Changes apply only to the review list, not live pharmacy stock.</p>
            <form onSubmit={saveEdit}>
              <div className="mmr-edit-grid">
                <label>Source PDF<input required maxLength={255} value={form.source_pdf} onChange={(e) => changeField('source_pdf', e.target.value)} /></label>
                
                <label>Source row #<input type="number" min="0" max="65535" required value={form.source_row} onChange={(e) => changeField('source_row', e.target.value)} /></label>
                <label>Medicine Name<input required maxLength={2000} value={form.medicine_name_source} onChange={(e) => changeField('medicine_name_source', e.target.value)} /></label>
                <label>Type<input maxLength={100} value={form.medicine_type_source} onChange={(e) => changeField('medicine_type_source', e.target.value)} /></label>
                <label>Source Sale Price (PKR)<input type="number" step="0.01" min="0" max="99999999.99" value={form.sale_price} onChange={(e) => changeField('sale_price', e.target.value)} placeholder="Unknown / not readable" /></label>
                <label>Extraction<select value={form.source_kind} onChange={(e) => changeField('source_kind', e.target.value)}>
                  <option value="ocr_candidate">OCR candidate</option>
                  <option value="visual_transcription">Visual transcription</option>
                </select></label>
                <label>Review Status<select value={form.review_status} onChange={(e) => changeField('review_status', e.target.value)}>
                  {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
                <label className="mmr-wide">Review Flags<textarea rows={3} maxLength={20000} value={form.review_flags} onChange={(e) => changeField('review_flags', e.target.value)} /></label>
              </div>
              {formError && <p className="mmr-error" role="alert">{formError}</p>}
              <div className="mmr-modal-actions">
                <button type="button" disabled={saving} onClick={() => { setEditing(null); setForm(null); }}>Cancel</button>
                <button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div></HiTechMedicineModalPortal>
      )}
    </section>
  );
}
