
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight,
  ChevronsLeft, ChevronsRight, ClipboardList, Edit3,
  Loader2, Package, PackageCheck, PackagePlus, PackageX, Pill, Plus,
  RefreshCw, RotateCcw, Search, Trash2, X
} from 'lucide-react';
import { createMedicine, deleteMedicine, getMedicines, receiveMedicineStock, updateMedicine } from '../api/medicines.js';
import axiosClient from '../api/axiosClient.js';
import './medicines-reference.css';
import MedicineStockHistory from '../components/MedicineStockHistory.jsx';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const blank = {
name: '', brand: '', manufacturer: '', category: '', unit: '', quantity: '0', purchase_price: '',  
  sale_price: '', expiry_date: '', batch_number: ''
};
const formatNumber = (value) => Number(value || 0).toLocaleString('en-PK');
const formatPrice = (value) => Number(value || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function dateKey() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date());
  const part = (type) => parts.find((value) => value.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function dateText(value) {
  if (!value) return 'Not specified';
  const date = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Not specified';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
}

function stockStatus(medicine) {
  const quantity = Number(medicine.quantity || 0);
  if (quantity <= 0) return { label: 'Out of Stock', tone: 'out' };
  if (quantity < 10) return { label: 'Low Stock', tone: 'low' };
  return { label: 'In Stock', tone: 'in' };
}

function expiryStatus(medicine) {
  const expiry = String(medicine.expiry_date || '').slice(0, 10);
  if (!expiry) return '';
  const today = dateKey();
  if (expiry < today) return 'Expired';
  const limit = new Date(`${today}T12:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + 30);
  return expiry <= limit.toISOString().slice(0, 10) ? 'Expiring Soon' : '';
}

function payload(form) {
  return {
    name: form.name.trim(),
brand: form.brand.trim() || null,
manufacturer: form.manufacturer.trim() || null,
category: form.category.trim() || null,
    unit: form.unit.trim() || null, quantity: Number(form.quantity),
    purchase_price: Number(form.purchase_price), sale_price: Number(form.sale_price),
    expiry_date: form.expiry_date || null, batch_number: form.batch_number.trim() || null
  };
}

function errorText(error) {
  const first = Object.values(error?.response?.data?.errors || {})[0];
  return first?.[0] || error?.response?.data?.message || 'Request failed. Check your connection and try again.';
}

function Stat({ label, value, icon: Icon, tone, active, onClick }) {
  return (
    <button type="button" className={`hm-stat hm-${tone}${active ? ' hm-active' : ''}`} onClick={onClick}>
      <span className="hm-stat-icon"><Icon size={26} /></span>
      <span className="hm-stat-copy"><small>{label}</small><strong>{formatNumber(value)}</strong><span>Live inventory records</span></span>
      <span className="hm-stat-bars" aria-hidden="true"><i /><i /><i /><i /></span>
    </button>
  );
}

export default function Medicines() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({ total: 0, in_stock: 0, low_stock: 0, out_of_stock: 0, expired: 0, expiring_soon: 0 });
  const [categories, setCategories] = useState([]);
  const [batches, setBatches] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const perPage = 20;
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [batch, setBatch] = useState('all');
  const [stock, setStock] = useState('all');
  const [expiry, setExpiry] = useState('all');
  const [sort, setSort] = useState('name');
  const [direction, setDirection] = useState('asc');
  const [selectedId, setSelectedId] = useState(null);

  // HITECH_SOURCE_MEDICINE_ROW_SELECTION_V1
  const [sourceMedicine, setSourceMedicine] = useState(null);
  const [selectedSourceId, setSelectedSourceId] = useState(null);
  const [sourceSelectionBusy, setSourceSelectionBusy] = useState(false);
  const [sourceSelectionError, setSourceSelectionError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [modal, setModal] = useState('');
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState(blank);
  const [incoming, setIncoming] = useState('1');
  // HITECH_ACTIVE_MEDICINE_EDIT_STOCK_V1
  const [stockNotice, setStockNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [historyMedicine, setHistoryMedicine] = useState(null);
  // HITECH_SOURCE_STYLE_EDIT_V2
  const [sourceRecord, setSourceRecord] = useState(null);
  const [sourceFields, setSourceFields] = useState({});
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const sourceLoadRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => { setPage(1); setQuery(search.trim()); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const response = await getMedicines({
          page, per_page: perPage, search: query, category, batch,
          stock_status: stock, expiry_status: expiry, sort, direction
        });
        if (!active) return;
        const data = response.data;
        const list = Array.isArray(data.data) ? data.data : [];
        setRows(list);
        setStats(data.stats || { total: data.total || 0, in_stock: 0, low_stock: 0, out_of_stock: 0 });
        setCategories(data.filters?.categories || []);
        setBatches(data.filters?.batches || []);
        setTotalResults(Number(data.total || 0));
        setLastPage(Math.max(1, Number(data.last_page || 1)));
        setSelectedId((current) => list.some((item) => item.id === current) ? current : list[0]?.id ?? null);
      } catch (err) {
        if (active) { setError(errorText(err)); setRows([]); }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [page, perPage, query, category, batch, stock, expiry, sort, direction, reload]);

  useEffect(() => {
    let active = true;
    getMedicines({ page: 1, per_page: 3, stock_status: 'low', sort: 'quantity' })
      .then((response) => { if (active) setAlerts(response.data.data || []); })
      .catch(() => { if (active) setAlerts([]); });
    return () => { active = false; };
  }, [reload]);

  const selected = useMemo(
    () =>
      rows.find((item) => item.id === selectedId) ||
      (
        sourceMedicine && sourceMedicine.id === selectedId
          ? sourceMedicine
          : null
      ),
    [rows, selectedId, sourceMedicine]
  );
  const showingStart = totalResults ? (page - 1) * perPage + 1 : 0;
  const showingEnd = Math.min(page * perPage, totalResults);

  async function selectSourceMedicine(item) {
    if (sourceSelectionBusy) return;

    const sourceId = Number(item?.id);

    if (!Number.isSafeInteger(sourceId) || sourceId < 1) return;

    setSourceSelectionBusy(true);
    setSourceSelectionError('');

    try {
      // Exact original import link, not a guessed name match.
      const response = await axiosClient.get(
        `/medicines/source/${sourceId}`
      );

      const medicine = response.data?.medicine;

      if (!medicine?.id) {
        throw new Error('Linked inventory medicine not found.');
      }

      setSourceMedicine(medicine);
      setSelectedId(medicine.id);
      setSelectedSourceId(sourceId);
    } catch (error) {
      setSourceSelectionError(
        errorText(error) || 'Unable to select medicine.'
      );
    } finally {
      setSourceSelectionBusy(false);
    }
  }

  function updateFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function chooseStock(value) {
    setStock(value);
    setExpiry('all');
    setPage(1);
  }

  function reset() {
    setSearch(''); setQuery(''); setCategory('all'); setBatch('all');
    setStock('all'); setExpiry('all'); setSort('name'); setDirection('asc'); setPage(1);
  }

  function changeSort(field) {
    if (sort === field) setDirection((value) => value === 'asc' ? 'desc' : 'asc');
    else { setSort(field); setDirection('asc'); }
    setPage(1);
  }

  function openAdd() {
    setTarget(null); setForm({ ...blank }); setSaveError(''); setModal('add');
  }

  function openEdit(medicine) {
    setTarget(medicine);
    setForm({
      name: medicine.name || '',
brand: medicine.brand || '',
manufacturer: medicine.manufacturer || '',
category: medicine.category || '',
unit: medicine.unit || '',
      quantity: String(medicine.quantity ?? 0), purchase_price: String(medicine.purchase_price ?? ''),
      sale_price: String(medicine.sale_price ?? ''), expiry_date: String(medicine.expiry_date || '').slice(0, 10),
      batch_number: medicine.batch_number || ''
    });
    setIncoming(''); setStockNotice('');
    setSaveError(''); setModal('edit');
    setSourceRecord(null);
    setSourceFields({});
    setSourceLoading(true);
    setSourceError('');
    const requestId = ++sourceLoadRef.current;
    axiosClient.get(`/medicines/${medicine.id}/catalog-details`)
      .then(({ data }) => {
        if (sourceLoadRef.current !== requestId) return;
        const src = data?.source || null;
        setSourceRecord(src);
        setSourceFields(src ? {
          source_pdf: src.source_pdf || '',
          screenshot: String(src.screenshot ?? 0),
          source_row: String(src.source_row ?? 0),
          source_kind: src.source_kind || 'visual_transcription',
          review_status: src.review_status || 'pending',
          review_flags: src.review_flags || ''
        } : {});
      })
      .catch((err) => {
        if (sourceLoadRef.current === requestId) setSourceError(errorText(err));
      })
      .finally(() => {
        if (sourceLoadRef.current === requestId) setSourceLoading(false);
      });

  }

  function openReceive(medicine) {
    if (!medicine) return;
    setTarget(medicine); setIncoming('1'); setSaveError(''); setModal('receive');
  }

  async function submitMedicine(event) {
    event.preventDefault();
    setSaving(true); setSaveError('');
    try {
      if (modal === 'edit') {
        if (sourceLoading || sourceError) throw new Error('Source details not ready. Please reopen the form.');
        await axiosClient.put(`/medicines/${target.id}/catalog-details`, {
          name: form.name.trim(),
          type: form.category.trim(),
          sale_price: Number(form.sale_price),
          ...(sourceRecord ? {
            source_pdf: sourceFields.source_pdf,
            screenshot: Number(sourceFields.screenshot),
            source_row: Number(sourceFields.source_row),
            source_kind: sourceFields.source_kind,
            review_status: sourceFields.review_status,
            review_flags: sourceFields.review_flags
          } : {})
        });
      } else {
        await createMedicine(payload(form));
      }
      setNotice(modal === 'edit' ? 'Medicine updated successfully.' : 'Medicine added successfully.');
      setModal(''); setReload((value) => value + 1); setPage(1);
    } catch (err) {
      setSaveError(err?.response ? errorText(err) : (err?.message || 'Unable to save medicine.'));
    } finally {
      setSaving(false);
    }
  }

  async function addStockFromEdit() {
    if (modal !== 'edit' || !target || saving) return;

    const quantity = Number(incoming);

    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 1000000
    ) {
      setSaveError('Enter stock quantity from 1 to 1,000,000.');
      return;
    }

    setSaving(true);
    setSaveError('');
    setStockNotice('');

    try {
      const response = await receiveMedicineStock(
        target.id,
        quantity
      );

      const updated = response.data?.medicine;

      if (
        !updated ||
        Number(updated.id) !== Number(target.id)
      ) {
        throw new Error(
          'Stock response could not be verified. Refresh before retrying.'
        );
      }

      setTarget(updated);

      setForm((current) => ({
        ...current,
        quantity: String(updated.quantity)
      }));

      setIncoming('');

      setStockNotice(
        `${formatNumber(quantity)} units added successfully. ` +
        `New stock: ${formatNumber(updated.quantity)}.`
      );

      setReload((value) => value + 1);

    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }


  async function submitReceive(event) {
    event.preventDefault();
    const quantity = Number(incoming);
    if (!Number.isInteger(quantity) || quantity < 1) { setSaveError('Enter a valid positive whole number.'); return; }
    setSaving(true); setSaveError('');
    try {
      await receiveMedicineStock(target.id, quantity);
      setNotice(`${formatNumber(quantity)} units received for ${target.name}.`);
      setModal(''); setReload((value) => value + 1);
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function removeMedicine(medicine) {
    if (!await requestSiteConfirm(`Remove ${medicine.name} from inventory? This cannot be undone.`)) return;
    setError(''); setNotice('');
    try {
      await deleteMedicine(medicine.id);
      setNotice(`${medicine.name} removed from inventory.`);
      if (rows.length === 1 && page > 1) setPage((value) => value - 1);
      setReload((value) => value + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <main className="hm-page">
      <header className="hm-hero">
        <div className="hm-heading">
          <div className="hm-breadcrumb"><Link to="/dashboard">Dashboard</Link><ChevronRight size={14} /><strong>Medicines</strong></div>
          <h1>Medicines</h1>
          <p>Manage medicine inventory, stock, and dispensing.</p>
        </div>

      </header>

      

      <section className="hm-stats" aria-label="Inventory overview">
        <Stat label="Total Medicines" value={stats.total} icon={Pill} tone="blue" active={stock === 'all' && expiry === 'all'} onClick={() => chooseStock('all')} />
        <Stat label="In Stock" value={stats.in_stock} icon={PackageCheck} tone="green" active={stock === 'in'} onClick={() => chooseStock('in')} />
        <Stat label="Low Stock" value={stats.low_stock} icon={AlertTriangle} tone="orange" active={stock === 'low'} onClick={() => chooseStock('low')} />
        <Stat label="Out of Stock" value={stats.out_of_stock} icon={PackageX} tone="red" active={stock === 'out'} onClick={() => chooseStock('out')} />
      </section>

      <section className="hm-toolbar" aria-label="Medicine filters">
        <label className="hm-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search medicines, category or batch..." aria-label="Search medicines" /></label>
        <select value={category} onChange={(event) => updateFilter(setCategory, event.target.value)} aria-label="Filter by category"><option value="all">All Categories</option>{categories.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <select value={batch} onChange={(event) => updateFilter(setBatch, event.target.value)} aria-label="Filter by batch"><option value="all">All Batches</option>{batches.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <select value={stock} onChange={(event) => chooseStock(event.target.value)} aria-label="Filter by stock"><option value="all">All Stock Status</option><option value="in">In Stock (10+)</option><option value="low">Low Stock (1–9)</option><option value="out">Out of Stock (0)</option></select>
        <button className="hm-reset" type="button" onClick={reset}><RotateCcw size={16} />Reset</button>
        <button className="hm-primary" type="button" onClick={openAdd}><Plus size={17} />Add Medicine</button>
      </section>

      {notice && <div className="hm-notice hm-success" role="status"><CheckCircle2 size={17} />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice"><X size={15} /></button></div>}
      {error && <div className="hm-notice hm-error" role="alert"><AlertTriangle size={17} />{error}<button type="button" onClick={() => setReload((value) => value + 1)}>Retry</button></div>}

      <section className="hm-layout hm-integrated-review-layout">
        <div className="hm-panel hm-inventory">
          <div className="hm-panel-top"><h2><ClipboardList size={20} />Medicines List <span>({formatNumber(totalResults)})</span></h2><button type="button" className="hm-refresh" onClick={() => setReload((value) => value + 1)} disabled={loading} title="Refresh medicines"><RefreshCw size={17} className={loading ? 'hm-spin' : ''} /></button></div>

          <div className="hm-table-wrap">
            <table className="hm-table">
              <thead><tr>
                <th>#</th>
                <th><button type="button" onClick={() => changeSort('name')}>Medicine Name {sort === 'name' ? direction === 'asc' ? '↑' : '↓' : ''}</button></th>
                <th><button type="button" onClick={() => changeSort('category')}>Category {sort === 'category' ? direction === 'asc' ? '↑' : '↓' : ''}</button></th>
                <th>Brand</th>
                <th>Manufacturer</th>
<th>Batch</th>
                <th><button type="button" onClick={() => changeSort('quantity')}>Stock {sort === 'quantity' ? direction === 'asc' ? '↑' : '↓' : ''}</button></th>
                <th>Unit</th>
                <th><button type="button" onClick={() => changeSort('sale_price')}>Price (PKR) {sort === 'sale_price' ? direction === 'asc' ? '↑' : '↓' : ''}</button></th>
                <th>Status</th>
                <th>Actions</th>
              </tr></thead>
              <tbody>
                {loading && !rows.length ? <tr><td colSpan={11} className="hm-placeholder"><Loader2 size={20} className="hm-spin" />Loading medicines...</td></tr> : null}
                {!loading && !rows.length ? <tr><td colSpan={11} className="hm-placeholder">No medicines match your filters.</td></tr> : null}
                {rows.map((medicine, index) => {

const status = stockStatus(medicine);
const expiryAlert = expiryStatus(medicine);
return <tr

  key={medicine.id}
  className={`hm-selectable${selectedId === medicine.id ? ' hm-row-selected' : ''}`}
  tabIndex={0}
  aria-selected={selectedId === medicine.id}
  onClick={(event) => {
    if (!event.target.closest('button')) {
      setSelectedId(medicine.id);
    }
  }}
  onKeyDown={(event) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedId(medicine.id);
    }
  }}
>

                    <td>{(page - 1) * perPage + index + 1}</td>
                    <td><button type="button" className="hm-medicine-cell" onClick={() => setSelectedId(medicine.id)}><span className={`hm-mini-icon hm-${status.tone}`}><Pill size={15} /></span><strong>{medicine.name}</strong></button></td>
                    <td>{medicine.category || '—'}</td>
                   <td>{medicine.brand || 'Not specified'}</td>
                    <td>{medicine.manufacturer || 'Not specified'}</td>
                   <td title={medicine.batch_number || ''}>{medicine.batch_number || '—'}</td>
                    <td>{formatNumber(medicine.quantity)}</td>
                    <td>{medicine.unit || '—'}</td>
                    <td>{formatPrice(medicine.sale_price)}</td>
                    <td><span className={`hm-badge hm-badge-${status.tone}`}>{status.label}</span>{expiryAlert && <small className="hm-expiry-mini">{expiryAlert}</small>}</td>
                    <td><div className="hm-row-actions"><button type="button" onClick={() => openEdit(medicine)} title="Edit medicine"><Edit3 size={16} /></button><button type="button" onClick={() => openReceive(medicine)} title="Receive stock"><PackagePlus size={16} /></button><button type="button" onClick={() => removeMedicine(medicine)} title="Remove medicine"><Trash2 size={16} /></button></div></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>

<div className="hm-pagination">
  <span>
    Showing {formatNumber(showingStart)} to {formatNumber(showingEnd)} of{' '}
    {formatNumber(totalResults)} medicines
  </span>

  <div className="hm-page-buttons">
    <button
      type="button"
      onClick={() => setPage(1)}
      disabled={page <= 1 || loading}
      aria-label="First page"
    >
      <ChevronsLeft size={17} />
    </button>

    <button
      type="button"
      onClick={() => setPage((value) => value - 1)}
      disabled={page <= 1 || loading}
      aria-label="Previous page"
    >
      <ChevronLeft size={17} />
    </button>

    <label className="hm-page-picker">
      <span>Page</span>
      <select
        value={page}
        onChange={(event) => setPage(Number(event.target.value))}
        disabled={loading || lastPage <= 1}
        aria-label="Select page number"
      >
        {Array.from({ length: lastPage }, (_, index) => {
          const pageNumber = index + 1;

          return (
            <option key={pageNumber} value={pageNumber}>
              {pageNumber}
            </option>
          );
        })}
      </select>
      <span>/ {lastPage}</span>
    </label>

    <button
      type="button"
      onClick={() => setPage((value) => value + 1)}
      disabled={page >= lastPage || loading}
      aria-label="Next page"
    >
      <ChevronRight size={17} />
    </button>

    <button
      type="button"
      onClick={() => setPage(lastPage)}
      disabled={page >= lastPage || loading}
      aria-label="Last page"
    >
      <ChevronsRight size={17} />
    </button>
  </div>
</div>

        </div>

        <aside className="hm-aside">
          <section className="hm-panel hm-details">
            <div className="hm-panel-top"><h2>Medicine Details</h2>{selected && <button type="button" className="hm-link" onClick={() => openEdit(selected)}><Edit3 size={15} />Edit</button>}</div>
            {sourceSelectionBusy && (
              <p className="hm-muted" role="status">
                Loading selected medicine details...
              </p>
            )}
            {sourceSelectionError && (
              <p className="hm-muted" role="alert">
                {sourceSelectionError}
              </p>
            )}
            {selected ? <>
              <div className="hm-detail-lead"><span className="hm-detail-icon"><Pill size={25} /></span><div><strong>{selected.name}</strong><small>{selected.batch_number ? `Batch: ${selected.batch_number}` : 'No batch number'}</small></div><span className={`hm-badge hm-badge-${stockStatus(selected).tone}`}>{stockStatus(selected).label}</span></div>
              
              
              <dl className="hm-details-grid">
                
<div>
  <dt>Brand</dt>
  <dd>{selected.brand || 'Not specified'}</dd>
</div>
<div>
  <dt>Manufacturer</dt>
  <dd>{selected.manufacturer || 'Not specified'}</dd>
</div>

                <div><dt>Category</dt><dd>{selected.category || '—'}</dd></div>
                <div><dt>Unit</dt><dd>{selected.unit || '—'}</dd></div>
                <div><dt>Stock Quantity</dt><dd>{formatNumber(selected.quantity)}</dd></div>
                <div><dt>Expiry Date</dt><dd>{dateText(selected.expiry_date)}</dd></div>
                <div><dt>Purchase Price</dt><dd>PKR {formatPrice(selected.purchase_price)}</dd></div>
                <div><dt>Sale Price</dt><dd>PKR {formatPrice(selected.sale_price)}</dd></div>
                <div><dt>Batch Number</dt><dd>{selected.batch_number || '—'}</dd></div>
                <div><dt>Expiry Status</dt><dd>{expiryStatus(selected) || 'No expiry alert'}</dd></div>
              </dl>
            </> : <p className="hm-muted">Select a medicine to view its details.</p>}
          </section>

          <section className="hm-panel hm-quick">
            <div className="hm-panel-top"><h2>Quick Actions</h2></div>
            <div className="hm-action-grid">
              
<button type="button" disabled={!selected} onClick={() => setHistoryMedicine(selected)}>
  <CalendarClock size={17} />Stock History
</button>

              <button type="button" disabled={!selected} onClick={() => openReceive(selected)}><PackagePlus size={17} />Receive Stock</button>
              <button type="button" onClick={() => navigate('/dispensing')}><Pill size={17} />Dispense Medicine</button>
              <button type="button" onClick={() => { updateFilter(setExpiry, 'soon'); setStock('all'); }}><CalendarClock size={17} />Expiry Alerts ({formatNumber(stats.expiring_soon || 0)})</button>
              <button type="button" onClick={() => { updateFilter(setExpiry, 'expired'); setStock('all'); }}><AlertTriangle size={17} />Expired ({formatNumber(stats.expired || 0)})</button>
            </div>
          </section>

          <section className="hm-panel hm-alerts">
            <div className="hm-panel-top"><h2>Low Stock Alerts</h2><button type="button" className="hm-link" onClick={() => { updateFilter(setStock, 'low'); setExpiry('all'); }}>View All</button></div>
            {alerts.length ? <div className="hm-alert-list">{alerts.map((medicine) => <button key={medicine.id} type="button" onClick={() => { setSearch(medicine.name); setPage(1); }}><span className="hm-alert-symbol"><Package size={17} /></span><strong>{medicine.name}</strong><small>{formatNumber(medicine.quantity)} remaining</small><ChevronRight size={15} /></button>)}</div> : <p className="hm-muted">No low-stock medicines found.</p>}
          </section>
        </aside>
      </section>

      {modal && <div className="hm-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModal(''); }}>
        <section className={`hm-modal${modal === 'edit' ? ' hm-modal-edit' : ''}`} role="dialog" aria-modal="true" aria-labelledby="hm-modal-title">
          <div className="hm-modal-title"><h2 id="hm-modal-title">{modal === 'add' ? 'Add Medicine' : modal === 'edit' ? 'Edit Medicine Source' : 'Receive Medicine Stock'}</h2><button type="button" onClick={() => setModal('')} disabled={saving} aria-label="Close"><X size={20} /></button></div>
          <form onSubmit={modal === 'receive' ? submitReceive : submitMedicine}>
            {modal === 'edit' && (
              <p className="hm-edit-intro">Edit medicine source details. Use Add Stock below to receive stock.</p>
            )}
            {saveError && <div className="hm-notice hm-error" role="alert"><AlertTriangle size={17} />{saveError}</div>}
            {modal === 'receive' ? <div className="hm-form-grid"><p className="hm-form-hint">{target?.name} · Current stock: {formatNumber(target?.quantity)}</p><label>Quantity to receive<input type="number" min="1" max="1000000" step="1" required value={incoming} onChange={(event) => setIncoming(event.target.value)} /></label></div> : modal === 'edit' ? (
              <div className="hm-form-grid hm-source-form-grid">
                {sourceLoading && <p className="hm-source-meta-notice" role="status">Loading source record...</p>}
                {sourceError && <p className="hm-source-meta-notice" role="alert">{sourceError}</p>}
                {!sourceLoading && !sourceRecord && !sourceError && <p className="hm-source-meta-notice">No linked source record; edit name, type and price below.</p>}
                <label>Source PDF<input value={sourceFields.source_pdf || ''} disabled={!sourceRecord || sourceLoading || saving} onChange={(e) => setSourceFields({...sourceFields, source_pdf:e.target.value})} /></label>
                <label>Source row #<input type="number" min="0" max="65535" value={sourceFields.source_row ?? ''} disabled={!sourceRecord || sourceLoading || saving} onChange={(e) => setSourceFields({...sourceFields, source_row:e.target.value})} /></label>
                <label>Medicine Name *<input required maxLength={255} value={form.name} disabled={saving} onChange={(e) => setForm({...form, name:e.target.value})} /></label>
                <label>Type<input maxLength={100} value={form.category} disabled={saving} onChange={(e) => setForm({...form, category:e.target.value})} /></label>
                <label>Source Sale Price (PKR) *<input required type="number" min="0" step="0.01" value={form.sale_price} disabled={saving} onChange={(e) => setForm({...form, sale_price:e.target.value})} /></label>
                <label>Extraction<select value={sourceFields.source_kind || 'visual_transcription'} disabled={!sourceRecord || sourceLoading || saving} onChange={(e) => setSourceFields({...sourceFields, source_kind:e.target.value})}><option value="visual_transcription">Visual transcription</option><option value="ocr_candidate">OCR candidate</option></select></label>
                <label>Review Status<select value={sourceFields.review_status || 'pending'} disabled={!sourceRecord || sourceLoading || saving} onChange={(e) => setSourceFields({...sourceFields, review_status:e.target.value})}><option value="pending">Pending</option><option value="needs_review">Needs review</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label>
                <div aria-hidden="true" />
                <label className="hm-source-wide-field">Review Flags<textarea rows={3} value={sourceFields.review_flags || ''} disabled={!sourceRecord || sourceLoading || saving} onChange={(e) => setSourceFields({...sourceFields, review_flags:e.target.value})} /></label>
              </div>
            ) : <div className="hm-form-grid">
              <label>Medicine Name *<input name="name" required maxLength={255} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              
              
<label>
  Brand Name
  <input
    name="brand"
    maxLength={255}
    placeholder="Enter medicine brand"
    value={form.brand}
    onChange={(event) => setForm({ ...form, brand: event.target.value })}
  />
</label>
<label>
  Manufacturer
  <input
    name="manufacturer"
    maxLength={255}
    placeholder="Enter manufacturer name"
    value={form.manufacturer}
    onChange={(event) => setForm({ ...form, manufacturer: event.target.value })}
  />
</label>

              <label>Category<input name="category" maxLength={255} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
              <label>Unit<input name="unit" maxLength={50} placeholder="Tablet, Vial, Bottle..." value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></label>
              <label>Batch Number<input name="batch_number" maxLength={100} value={form.batch_number} onChange={(event) => setForm({ ...form, batch_number: event.target.value })} /></label>
              <label>Stock Quantity *<input type="number" name="quantity" required min="0" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></label>
              <label>Expiry Date<input type="date" name="expiry_date" value={form.expiry_date} onChange={(event) => setForm({ ...form, expiry_date: event.target.value })} /></label>
              <label>Purchase Price (PKR) *<input type="number" name="purchase_price" required min="0" step="0.01" value={form.purchase_price} onChange={(event) => setForm({ ...form, purchase_price: event.target.value })} /></label>
              <label>Sale Price (PKR) *<input type="number" name="sale_price" required min="0" step="0.01" value={form.sale_price} onChange={(event) => setForm({ ...form, sale_price: event.target.value })} /></label>
            </div>}
            
            {modal === 'edit' && (
              <section
                className="hm-edit-stock-panel"
                aria-label="Receive medicine stock"
              >
                <div className="hm-edit-stock-heading">
                  <strong>Add Stock</strong>
                  <span>
                    Current stock: {formatNumber(target?.quantity)}
                  </span>
                </div>

                <div className="hm-edit-stock-controls">
                  <label htmlFor="hm-edit-stock-units">
                    Units to add
                    <input
                      id="hm-edit-stock-units"
                      type="number"
                      min="1"
                      max="1000000"
                      step="1"
                      placeholder="e.g. 25"
                      value={incoming}
                      disabled={saving}
                      onChange={(event) =>
                        setIncoming(event.target.value)
                      }
                    />
                  </label>

                  <button
                    type="button"
                    className="hm-primary"
                    disabled={saving || !incoming.trim()}
                    onClick={addStockFromEdit}
                  >
                    <PackagePlus size={16} />
                    {saving ? 'Working...' : 'Add Stock'}
                  </button>
                </div>

                <small>
                  New stock is recorded in medicine stock history.
                </small>

                {stockNotice && (
                  <p className="hm-edit-stock-success" role="status">
                    {stockNotice}
                  </p>
                )}
              </section>
            )}
<div className="hm-modal-footer"><button type="button" className="hm-reset" onClick={() => setModal('')} disabled={saving}>Cancel</button><button type="submit" className="hm-primary" disabled={saving || (modal === 'edit' && (sourceLoading || !!sourceError))}>{saving && <Loader2 size={17} className="hm-spin" />}{saving ? 'Saving...' : modal === 'receive' ? 'Receive Stock' : modal === 'edit' ? 'Save Changes' : 'Add Medicine'}</button></div>
          </form>
        </section>
      </div>}
      
{historyMedicine && (
  <MedicineStockHistory
    medicine={historyMedicine}
    onClose={() => setHistoryMedicine(null)}
  />
)}

    </main>
  );
}
