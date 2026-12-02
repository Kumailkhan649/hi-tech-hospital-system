
import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Clock3, Loader2, X } from 'lucide-react';
import { getMedicineStockHistory } from '../api/medicines.js';
import './medicine-stock-history.css';

const labels = {
  created: 'Initial Stock',
  received: 'Stock Received',
  adjusted: 'Stock Adjusted',
  dispensed: 'Dispensed',
  removed: 'Removed'
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function MedicineStockHistory({ medicine, onClose }) {
  const [page, setPage] = useState(1);
  const [movements, setMovements] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getMedicineStockHistory(medicine.id, { page, per_page: 10 })
      .then((response) => {
        if (!active) return;
        setMovements(response.data.data || []);
        setLastPage(Math.max(1, Number(response.data.last_page || 1)));
        setTotal(Number(response.data.total || 0));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Unable to load stock history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [medicine.id, page, retry]);

  return (
    <div className="msh-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="msh-modal" role="dialog" aria-modal="true" aria-labelledby="msh-title">
        <header className="msh-header">
          <div>
            <h2 id="msh-title">Stock History</h2>
            <p>{medicine.name} · Batch {medicine.batch_number || 'N/A'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close stock history"><X size={20} /></button>
        </header>

        <div className="msh-info">
          <Clock3 size={16} />
          <span>{total} recorded movements. History starts when this feature is activated.</span>
        </div>

        {error && (
          <div className="msh-error" role="alert">
            {error}
            <button type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button>
          </div>
        )}

        <div className="msh-table-wrap">
          <table className="msh-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Movement</th>
                <th>Change</th>
                <th>Before</th>
                <th>After</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="msh-empty">
                    <Loader2 size={17} className="msh-spin" /> Loading history...
                  </td>
                </tr>
              )}

              {!loading && !error && movements.length === 0 && (
                <tr>
                  <td colSpan={6} className="msh-empty">No stock movements have been recorded yet.</td>
                </tr>
              )}

              {!loading && !error && movements.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.created_at)}</td>
                  <td>
                    <span className={`msh-type msh-${item.movement_type}`}>
                      {labels[item.movement_type] || item.movement_type}
                    </span>
                  </td>
                  <td>
                    <span className={Number(item.quantity_change) >= 0 ? 'msh-plus' : 'msh-minus'}>
                      {Number(item.quantity_change) >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                      {Number(item.quantity_change) > 0 ? '+' : ''}
                      {Number(item.quantity_change).toLocaleString('en-PK')}
                    </span>
                  </td>
                  <td>{Number(item.quantity_before).toLocaleString('en-PK')}</td>
                  <td><strong>{Number(item.quantity_after).toLocaleString('en-PK')}</strong></td>
                  <td>{item.actor?.name || 'System'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="msh-footer">
          <span>Page {page} of {lastPage}</span>
          <div>
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
              <ChevronLeft size={16} /> Previous
            </button>
            <button type="button" disabled={page >= lastPage || loading} onClick={() => setPage((value) => value + 1)}>
              Next <ChevronRight size={16} />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
