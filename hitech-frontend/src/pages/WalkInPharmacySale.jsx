// HITECH_STEP32_SAFE_WALKIN_SALES_V1
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Loader2, Minus, Pill, Plus, ReceiptText, Search, ShieldCheck, ShoppingCart, Trash2, UserRound, X } from 'lucide-react';
import { getMedicines } from '../api/medicines.js';
import { createWalkInPharmacyBill } from '../api/walkInPharmacy.js';
import PharmacyBill from '../components/PharmacyBill.jsx';
import './walk-in-pharmacy.css';

const money = (amount) => Number(amount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatError = (error) => Object.values(error?.response?.data?.errors || {})[0]?.[0] || error?.response?.data?.message || error?.message || 'Request failed.';
const todayInPakistan = () => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (key) => parts.find((part) => part.type === key)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
function isExpired(row) {
  const date = String(row.expiry_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (key) => parts.find((part) => part.type === key)?.value;
  return date < `${get('year')}-${get('month')}-${get('day')}`;
}

export default function WalkInPharmacySale() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [term, setTerm] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortMode, setSortMode] = useState('name');
  const [visibleLimit, setVisibleLimit] = useState(100);
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  // STEP40: Walk-in Pharmacy is a paper-prescription-only workflow.
  // Every checkout transmits external_rx with genuine prescription verification.
  const saleMode = 'external_rx';
  const [prescriberName, setPrescriberName] = useState('');
  const [prescriptionRef, setPrescriptionRef] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState('');
  const [prescriptionChecked, setPrescriptionChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState('');
  // HITECH_STEP35_REAL_WALKIN_CHECKOUT
  const [confirmSale, setConfirmSale] = useState(false);
  const [lastInvoice, setLastInvoice] = useState(null);
  const pendingRef = useRef(null);
  const submittingRef = useRef(false);

  async function reloadCatalog() {
    setError('');
    setLoading(true);
    try {
      const first = (await getMedicines({ page: 1, per_page: 100 })).data;
      const pages = Math.min(Number(first?.last_page || first?.meta?.last_page || 1), 500);
      const records = new Map((first?.data || []).map((row) => [String(row.id), row]));
      for (let page = 2; page <= pages; page += 4) {
        const batch = await Promise.all(
          Array.from({ length: Math.min(4, pages - page + 1) }, (_, i) =>
            getMedicines({ page: page + i, per_page: 100 })
          )
        );
        batch.forEach((response) => (response.data?.data || []).forEach((row) => records.set(String(row.id), row)));
      }
      setCatalog([...records.values()]);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { reloadCatalog(); }, []);

  const categories = useMemo(() => [...new Set(catalog.map((row) => String(row.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [catalog]);
  const matching = useMemo(() => {
    // Every word can match any searchable field (name, brand, category, manufacturer, batch).
    const searchWords = term.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    const matches = catalog.filter((row) => {
      const available = Number(row.quantity || 0);
      const searchText = [row.name, row.brand, row.manufacturer, row.category, row.batch_number, row.unit, row.generic_name]
        .map((value) => String(value || '').toLocaleLowerCase()).join(' ');
      if (searchWords.length && !searchWords.every((word) => searchText.includes(word))) return false;
      if (stockFilter === 'available' && (available < 1 || isExpired(row))) return false;
      if (stockFilter === 'low' && (available < 1 || available >= 10)) return false;
      if (stockFilter === 'out' && available > 0) return false;
      if (categoryFilter !== 'all' && String(row.category || '') !== categoryFilter) return false;
      return true;
    });
    if (sortMode === 'price') matches.sort((a, b) => Number(a.sale_price || 0) - Number(b.sale_price || 0) || String(a.name || '').localeCompare(String(b.name || '')));
    else if (sortMode === 'stock') matches.sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0) || String(a.name || '').localeCompare(String(b.name || '')));
    else matches.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return matches;
  }, [catalog, term, stockFilter, categoryFilter, sortMode]);
  const visible = useMemo(() => matching.slice(0, visibleLimit), [matching, visibleLimit]);
  useEffect(() => { setVisibleLimit(100); }, [term, stockFilter, categoryFilter, sortMode]);

  const selected = useMemo(() => items.map((item) => ({
    ...item,
    medicine: catalog.find((row) => String(row.id) === String(item.id))
  })), [items, catalog]);
  const total = selected.reduce((sum, row) => sum + Number(row.medicine?.sale_price || 0) * Number(row.qty || 0), 0);
  // STEP37: Review requirements are visible at checkout, not as large banners.
  // Backend enforces every rule again under an inventory transaction lock.
  const checkoutIssues = useMemo(() => selected.flatMap((row) => {
    const med = row.medicine;
    if (!med) return ['Medicine no longer exists in inventory'];
    const issues = [];
    if (isExpired(med)) issues.push(`${med.name}: expired`);
    const qty = Number(row.qty);
    if (!Number.isSafeInteger(qty) || qty < 1) issues.push(`${med.name}: invalid quantity`);
    else if (qty > Number(med.quantity || 0)) issues.push(`${med.name}: insufficient stock`);
    if (!Number.isFinite(Number(med.sale_price)) || Number(med.sale_price) < 0)
      issues.push(`${med.name}: invalid unit price`);
    return issues;
  }), [selected, saleMode]);
  const invalid = checkoutIssues.length > 0;

  function add(row) {
    // STEP36: Same +/- basket behavior as registered-patient dispensing.
    // An in-stock, unexpired medicine can be added to the paper Rx bill;
    // backend independently checks prescription, stock, expiry and permissions.
    if (!row || isExpired(row) || Number(row.quantity) < 1 || submitting || loading) return;
    if (!Number.isFinite(Number(row.sale_price)) || Number(row.sale_price) < 0) return;
    setNotice(''); setError('');
    setItems((current) => current.some((item) => String(item.id) === String(row.id))
      ? current.map((item) => String(item.id) === String(row.id)
        ? { ...item, qty: Math.min(Number(row.quantity), Number(item.qty || 0) + 1) } : item)
      : current.length >= 50 ? current : [...current, { id: row.id, qty: 1 }]);
  }

  function decrease(id) {
    if (submitting) return;
    setNotice(''); setError('');
    setItems((current) => current.flatMap((item) => {
      if (String(item.id) !== String(id)) return [item];
      const next = Number(item.qty) - 1;
      return next > 0 ? [{ ...item, qty: next }] : [];
    }));
  }

  function changeQuantity(id, value) {
    if (submitting) return;
    setNotice(''); setError('');
    setItems((current) => current.map((item) => String(item.id) === String(id) ? { ...item, qty: value } : item));
  }

  function prepareCheckout(event) {
    event.preventDefault();
    if (submittingRef.current || submitting || loading) return;
    setError(''); setNotice('');
    if (!selected.length) { setError('Use the + controls to select at least one medicine.'); return; }
    if (invalid) { setError(`Unable to generate bill: ${checkoutIssues.slice(0, 3).join('; ')}${checkoutIssues.length > 3 ? ` (+${checkoutIssues.length - 3} more)` : ''}.`); return; }
    if (saleMode === 'external_rx') {
      if (!customerName.trim()) { setError("Enter the customer name exactly as shown on the prescription."); return; }
      if (!prescriberName.trim() || !prescriptionRef.trim() || !prescriptionDate) {
        setError('Enter the prescribing doctor, prescription reference and prescription date.'); return;
      }
      if (prescriptionDate > todayInPakistan()) {
        setError('Prescription date cannot be in the future.'); return;
      }
      if (!prescriptionChecked) { setError('Verify the original prescription and confirm it matches every selected medicine and quantity.'); return; }
    }
    if (!Number.isFinite(total) || total <= 0) { setError('Set a valid positive inventory sale price before creating a bill.'); return; }
    setConfirmSale(true);
  }

  async function finalizeCheckout() {
    if (submittingRef.current || !selected.length || invalid || !Number.isFinite(total) || total <= 0 || (saleMode === 'external_rx' && (!customerName.trim() || !prescriberName.trim() || !prescriptionRef.trim() || !prescriptionDate || prescriptionDate > todayInPakistan() || !prescriptionChecked))) {
      setConfirmSale(false);
      return;
    }
    // Keep exactly the same request token when the network response is lost.
    // The server has a unique token constraint, so stock cannot be deducted twice.
    const payload = {
      customer_name: customerName.trim() || null,
      customer_phone: customerPhone.trim() || null,
      items: selected.map((row) => ({ medicine_id: Number(row.id), quantity_dispensed: Number(row.qty) }))
    };
    if (saleMode === 'external_rx') {
      payload.sale_mode = 'external_rx';
      payload.external_prescription = {
        prescriber_name: prescriberName.trim(),
        reference: prescriptionRef.trim(),
        issued_on: prescriptionDate,
        verified: prescriptionChecked
      };
    }
    const signature = JSON.stringify(payload);
    if (!pendingRef.current || pendingRef.current.signature !== signature) {
      pendingRef.current = { signature, token: crypto.randomUUID() };
    }
    submittingRef.current = true;
    setSubmitting(true); setError(''); setNotice('');
    try {
      const response = await createWalkInPharmacyBill({ ...payload, request_token: pendingRef.current.token });
      if (!response.data?.invoice?.id) throw new Error('Server response did not include an invoice. Retry the SAME checkout to safely retrieve it, or check invoice records.');
      const invoice = response.data.invoice;
      setResult(invoice); setLastInvoice(invoice); setConfirmSale(false);
      setNotice(response.data?.message || `Real bill ${invoice.invoice_number} created. Record payment only after receiving it.`);
      setItems([]); setCustomerName(''); setCustomerPhone(''); setPrescriberName(''); setPrescriptionRef(''); setPrescriptionDate(''); setPrescriptionChecked(false); pendingRef.current = null;
      await reloadCatalog();
    } catch (err) {
      setConfirmSale(false);
      const status = err?.response?.status;
      setError(status
        ? formatError(err)
        : `${formatError(err)} If the request reached the server, the invoice may already exist. Retrying the same unchanged sale uses its original checkout reference; never create a second cart to retry an uncertain payment.`);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="hd-page wi-page">
      <nav className="wi-breadcrumb"><Link to="/dashboard">Dashboard</Link><ChevronRight size={15}/><Link to="/dispensing">Dispensing</Link><ChevronRight size={15}/><strong>Walk-in counter sale</strong></nav>
      <div className="wi-hero">
        <div><span className="wi-kicker"><ShieldCheck size={16}/> PHARMACY COUNTER</span><h1>Walk-in Medicine Sale</h1>
          <p>For a paper prescription, enter customer details, select medicines and verify the original prescription before generating a real bill. No patient registration is needed.</p></div>
        <span className="wi-big-icon"><ShoppingCart size={52}/></span>
      </div>
      <div className="wi-grid">
        <section className="wi-panel">
          <header className="wi-panel-title"><div><h2><Pill size={20}/> Select medicines</h2><p>Quantity and current saved inventory prices apply.</p></div><button type="button" className="wi-link" onClick={reloadCatalog} disabled={loading}>Refresh stock</button></header>
          <div className="wi-tools">
            <div className="wi-search" role="search"><Search size={18} aria-hidden="true"/><input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search all medicines by name, brand, category or batch…" aria-label="Search all pharmacy medicines" autoComplete="off"/>{term && <button type="button" className="wi-clear-search" onClick={() => setTerm('')} aria-label="Clear medicine search"><X size={16}/></button>}</div>
            <div className="wi-filter-bar">
              <label>Stock<select aria-label="Filter medicine stock" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}><option value="all">All stock</option><option value="available">In stock</option><option value="low">Low stock (1–9)</option><option value="out">Out of stock</option></select></label>
              <label>Category<select aria-label="Filter medicine category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
              <label>Sort<select aria-label="Sort medicines" value={sortMode} onChange={(e) => setSortMode(e.target.value)}><option value="name">Name A–Z</option><option value="price">Lowest price</option><option value="stock">Highest stock</option></select></label>
              <button type="button" className="wi-reset" onClick={() => { setTerm(''); setStockFilter('all'); setCategoryFilter('all'); setSortMode('name'); }}>Reset filters</button>
            </div>
            <div className="wi-catalog-summary" role="status">{loading ? 'Loading medicines…' : `${catalog.length} medicines loaded · ${matching.length} matching`}</div>
            {!loading && (stockFilter !== 'all' || categoryFilter !== 'all' || !!term) && <div className="wi-active-filters">Some medicines may be hidden by your search/filters. <button type="button" onClick={() => { setTerm(''); setStockFilter('all'); setCategoryFilter('all'); setSortMode('name'); }}>Show all medicines</button></div>}
          </div>
          {loading && <p className="wi-message"><Loader2 size={16} className="hd-spin"/> Loading inventory…</p>}
          {!loading && !matching.length && <p className="wi-message">No medicines match these filters. Try Reset filters or Refresh stock.</p>}
          <div className="wi-catalog">{visible.map((row) => {
            const canSelect = Number(row.quantity) > 0 && !isExpired(row) && Number.isFinite(Number(row.sale_price)) && Number(row.sale_price) >= 0;
            const eligible = canSelect;
            const inCart = items.find((item) => String(item.id) === String(row.id));
            const selectedQty = Number(inCart?.qty || 0);
            const expired = isExpired(row);
            const statusText = expired ? 'Expired' : Number(row.quantity) <= 0 ? 'Out of stock' : 'In stock';
            return <div className={`wi-medicine${inCart ? ' wi-medicine-selected' : ''}`} key={row.id}>
              <div className="wi-medicine-main"><strong>{row.name}</strong><span>{[row.brand, row.category, row.batch_number ? `Batch ${row.batch_number}` : ''].filter(Boolean).join(' · ') || 'Medicine'}</span><small>Available: {row.quantity} {row.unit || 'units'} · Expiry: {String(row.expiry_date || 'Not set').slice(0, 10)}</small></div>
              <div className="wi-medicine-action"><b>PKR {money(row.sale_price)}</b><span className={eligible ? 'wi-status ok' : 'wi-status blocked'}>{statusText}</span>
                <div className="wi-catalog-stepper wi-catalog-counter" role="group" aria-label={`${row.name} counter bill quantity`}>
                  <button type="button" aria-label={`Remove one ${row.name}`} title="Decrease quantity" onClick={() => decrease(row.id)} disabled={submitting || !inCart}><Minus size={16}/></button>
                  <strong aria-label={`${selectedQty} selected`}>{selectedQty}</strong>
                  <button type="button" aria-label={`Add one ${row.name}`} title={!canSelect ? statusText : 'Add medicine to counter bill'} onClick={() => add(row)} disabled={submitting || loading || !canSelect || selectedQty >= Number(row.quantity)}><Plus size={16}/></button>
                </div>
              </div>
            </div>;
          })}</div>
          {!loading && visible.length < matching.length && <div className="wi-more"><span>Showing {visible.length} of {matching.length} matching medicines</span><button type="button" onClick={() => setVisibleLimit((value) => value + 100)}>Show next 100</button><button type="button" onClick={() => setVisibleLimit(matching.length)}>Show all {matching.length}</button></div>}
        </section>
        <section className="wi-panel wi-checkout">
          <header className="wi-panel-title"><div><h2><ReceiptText size={20}/> Real counter bill</h2><p>Enter customer details, verify the paper prescription and generate a real bill. No hospital registration needed.</p></div></header>
          <form onSubmit={prepareCheckout}>
            <p className="wi-paper-mode-label"><ShieldCheck size={16}/> Paper prescription sale</p>
            <div className="wi-customer"><label><UserRound size={16}/> Customer name (required)<input required maxLength={150} value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in Customer" disabled={submitting}/></label>
              <label>Phone (optional)<input maxLength={40} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="For receipt reference only" disabled={submitting}/></label></div>
            <div className="wi-rx-fields" aria-label="External prescription verification">
              <p>Keep the customer's real paper prescription in hand. Check the patient, doctor, date, and that each selected medicine and quantity matches before confirming the bill.</p>
              <label>Prescribing doctor *<input value={prescriberName} onChange={(event) => setPrescriberName(event.target.value)} maxLength={150} placeholder="Doctor's name" required disabled={submitting}/></label>
              <label>Prescription reference *<input value={prescriptionRef} onChange={(event) => setPrescriptionRef(event.target.value)} maxLength={100} placeholder="Number or reference on prescription" required disabled={submitting}/></label>
              <label>Prescription date *<input type="date" value={prescriptionDate} onChange={(event) => setPrescriptionDate(event.target.value)} required disabled={submitting}/></label>
              <label className="wi-rx-attestation"><input type="checkbox" checked={prescriptionChecked} onChange={(event) => setPrescriptionChecked(event.target.checked)} disabled={submitting}/> I have checked the original valid prescription, confirmed it belongs to this customer, and confirmed every selected medicine and quantity matches it.</label>
            </div>

            <h3>Selected medicines ({selected.length})</h3>
            {selected.length === 0 && <p className="wi-message">Choose medicines from the left to prepare this bill.</p>}
            <div className="wi-lines">{selected.map((row) => <div key={row.id} className="wi-line">
              <div><strong>{row.medicine?.name || 'Medicine removed'}</strong><small>PKR {money(row.medicine?.sale_price)} / unit</small></div>
              <div className="wi-stepper"><button type="button" aria-label={`Decrease ${row.medicine?.name || 'medicine'} quantity`} disabled={submitting} onClick={() => decrease(row.id)}><Minus size={14}/></button>
                <input aria-label={`Quantity for ${row.medicine?.name || 'medicine'}`} type="number" min="1" max={row.medicine?.quantity || 1} step="1" value={row.qty} disabled={submitting} onChange={(e) => changeQuantity(row.id, e.target.value)} onBlur={() => { const qty = Number(row.qty); const max = Number(row.medicine?.quantity || 1); if (!Number.isSafeInteger(qty) || qty < 1) changeQuantity(row.id, 1); else if (qty > max) changeQuantity(row.id, max); }}/>
                <button type="button" aria-label={`Increase ${row.medicine?.name || 'medicine'} quantity`} disabled={submitting || Number(row.qty) >= Number(row.medicine?.quantity || 0)} onClick={() => row.medicine && add(row.medicine)}><Plus size={14}/></button>
                <button type="button" className="wi-trash" aria-label="Remove medicine" disabled={submitting} onClick={() => setItems((current) => current.filter((x) => String(x.id) !== String(row.id)))}><Trash2 size={15}/></button>
              </div><b>PKR {money(Number(row.qty) * Number(row.medicine?.sale_price))}</b>
              {(isExpired(row.medicine) || Number(row.qty) > Number(row.medicine?.quantity || 0)) && <small className="wi-line-error">Review required before checkout.</small>}
            </div>)}</div>
            <div className="wi-total"><span>Grand total</span><strong>PKR {money(total)}</strong></div>
            {selected.length > 0 && invalid && <div role="status" className="wi-review-inline">
              <span>Check stock, expiry, sale price and quantity</span>
              <div className="wi-review-inline-actions"><button type="button" onClick={reloadCatalog} disabled={submitting || loading}>Refresh inventory</button></div>
            </div>}
            {selected.length > 0 && !invalid && total > 0 && (prescriberName.trim() && prescriptionRef.trim() && prescriptionDate && prescriptionChecked) && <p role="status" className="wi-notice wi-ready"><CheckCircle2 size={17}/> Review the sale details before final confirmation.</p>}
            {notice && <p role="status" className="wi-notice success"><CheckCircle2 size={17}/>{notice}</p>}
            {error && <p role="alert" className="wi-notice error">{error}</p>}
            <button type="submit" className="wi-submit" disabled={!items.length || submitting || loading || total <= 0}>{submitting ? <><Loader2 size={18} className="hd-spin"/> Creating real invoice…</> : <><ReceiptText size={18}/> Review & Generate Real Bill</>}</button>
            {lastInvoice && !result && <button type="button" className="wi-reopen" onClick={() => setResult(lastInvoice)}>Reopen last bill: {lastInvoice.invoice_number}</button>}
          </form>
        </section>
      </div>
      {confirmSale && <div className="wi-review-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setConfirmSale(false); }}>
        <section className="wi-review wi-final-sale" role="alertdialog" aria-modal="true" aria-label="Confirm real pharmacy invoice">
          <h2><ReceiptText size={20}/> Confirm Real Walk-in Sale</h2>
          <p>This is a <strong>REAL transaction</strong>, not a draft. Confirming creates an invoice and permanently deducts stock for these medicines.</p>
          <div className="wi-final-summary"><span>Customer</span><strong>{customerName.trim() || 'Walk-in Customer'}</strong><span>Medicine lines</span><strong>{selected.length}</strong><span>Total quantity</span><strong>{selected.reduce((n,row) => n + Number(row.qty || 0),0)}</strong><span>Grand total</span><strong>PKR {money(total)}</strong></div>
          <p>Paper prescription checked: {prescriptionRef.trim()} · {prescriberName.trim()}. Payment is recorded only after it is received.</p>
          <div className="wi-review-actions"><button type="button" disabled={submitting} onClick={() => setConfirmSale(false)}>Cancel</button><button type="button" className="wi-submit" disabled={submitting} onClick={finalizeCheckout}>{submitting ? 'Creating invoice…' : 'Confirm Real Bill & Deduct Stock'}</button></div>
        </section>
      </div>}
      {result && <PharmacyBill invoice={result} onChange={setResult} onClose={() => setResult(null)}/>}
    </div>
  );
}
