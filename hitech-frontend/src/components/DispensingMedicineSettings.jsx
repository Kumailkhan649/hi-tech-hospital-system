import { useEffect, useState } from 'react';
import { saveDispensingMedicineSettings } from '../api/medicines.js';

// HITECH_DISPENSING_SAVED_SETTINGS_V2: persisted inventory values (not temporary bill input).
const asDate = (value) => String(value || '').slice(0, 10);
const fmt = (value) => Number(value || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const priceIsValid = (value) => /^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(String(value)) && Number(value) <= 999999.99;
const messageFrom = (error) => Object.values(error?.response?.data?.errors || {})[0]?.[0] || error?.response?.data?.message || error?.message || 'Unable to save medicine settings.';

export default function DispensingMedicineSettings({ medicine, editing, disabled, busy, onEdit, onCancel, onSavingChange, onSaved }) {
  const [draftPrice, setDraftPrice] = useState(String(medicine?.sale_price ?? 0));
  const [draftExpiry, setDraftExpiry] = useState(asDate(medicine?.expiry_date));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!editing) {
      setDraftPrice(String(medicine?.sale_price ?? 0));
      setDraftExpiry(asDate(medicine?.expiry_date));
    }
  }, [editing, medicine?.sale_price, medicine?.expiry_date]);

  function startEdit() {
    setDraftPrice(String(medicine?.sale_price ?? 0));
    setDraftExpiry(asDate(medicine?.expiry_date));
    setNotice('');
    setError('');
    onEdit();
  }

  function cancelEdit() {
    setError('');
    onCancel();
  }

  async function saveDetails() {
    if (busy || disabled) return;
    if (!priceIsValid(draftPrice)) {
      setError('Enter a valid unit price between PKR 0 and 999,999.99 (up to 2 decimals).');
      return;
    }
    if (draftExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(draftExpiry)) {
      setError('Choose a valid expiry date.');
      return;
    }
    setError('');
    onSavingChange(true);
    try {
      const response = await saveDispensingMedicineSettings(medicine.id, {
        sale_price: Number(draftPrice),
        expiry_date: draftExpiry || null
      });
      const updated = response?.data?.medicine;
      if (!updated || String(updated.id) !== String(medicine.id)) {
        throw new Error('The server did not confirm the saved medicine.');
      }
      onSaved(updated);
      setNotice('Saved to medicine inventory');
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      onSavingChange(false);
    }
  }

  return (
    <div className="hd-inventory-settings">
      <div className="hd-inventory-meta">
        <strong>Unit Price &amp; Expiry</strong>
        {!editing && <button type="button" disabled={disabled || busy} onClick={startEdit}>Edit</button>}
      </div>
      {editing ? (
        <>
          <div className="hd-inventory-fields">
            <label>Unit Price (PKR) *
              <input type="number" inputMode="decimal" min="0" max="999999.99" step="0.01" required disabled={busy} value={draftPrice} onChange={(event) => setDraftPrice(event.target.value)} />
            </label>
            <label>Expiry Date
              <input type="date" disabled={busy} value={draftExpiry} onChange={(event) => setDraftExpiry(event.target.value)} />
            </label>
          </div>
          <div className="hd-inventory-actions">
            <button type="button" className="hd-save-settings" disabled={busy} onClick={saveDetails}>{busy ? 'Saving...' : 'Save'}</button>
            <button type="button" disabled={busy} onClick={cancelEdit}>Cancel</button>
          </div>
          <small>Save updates inventory permanently. Finish saving before generating a bill.</small>
        </>
      ) : (
        <div className="hd-inventory-values">
          <span>Unit Price<b>PKR {fmt(medicine?.sale_price)}</b></span>
          <span>Expiry<b>{asDate(medicine?.expiry_date) || 'Not specified'}</b></span>
        </div>
      )}
      {notice && !editing && <small className="hd-inventory-ok" role="status">{notice}</small>}
      {error && <small className="hd-inventory-error" role="alert">{error}</small>}
    </div>
  );
}
