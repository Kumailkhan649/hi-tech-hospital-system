import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '../api/axiosClient.js';

export default function PendingDoctorPrescriptions({ refreshKey = 0 }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await axiosClient.get(
          '/dispensing/pending-prescriptions'
        );

        if (!active) return;

        setItems(
          Array.isArray(response.data?.data)
            ? response.data.data
            : []
        );

        setTotal(Number(response.data?.meta?.total || 0));
        setError('');
      } catch (err) {
        if (!active) return;

        setError(
          err.response?.data?.message ||
          'Unable to load doctor prescriptions.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    const timer = window.setInterval(load, 30000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refresh, refreshKey]);

  const patients = useMemo(() => {
    const grouped = new Map();

    for (const item of items) {
      const key = Number(item.patient_id);

      if (!grouped.has(key)) {
        grouped.set(key, {
          id: key,
          code: item.patient_code,
          name: item.patient_name,
          prescriptions: []
        });
      }

      grouped.get(key).prescriptions.push(item);
    }

    const query = search.trim().toLowerCase();

    return [...grouped.values()].filter((patient) => {
      if (!query) return true;

      return (
        String(patient.name || '').toLowerCase().includes(query) ||
        String(patient.code || '').toLowerCase().includes(query) ||
        patient.prescriptions.some((p) =>
          String(p.medicine_name || '').toLowerCase().includes(query)
        )
      );
    });
  }, [items, search]);

  const shown = expanded ? patients : patients.slice(0, 6);

  return (
    <section
      aria-label="Pending doctor prescriptions"
      style={{
        background: '#fff',
        border: '1px solid #e5e7eb',
        borderRadius: 12,
        padding: 18,
        margin: '18px 0'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <h2 style={{ fontSize: 18, margin: 0, color: '#222' }}>
            Pending Doctor Prescriptions
          </h2>
          <p style={{ fontSize: 13, color: '#667085', margin: '5px 0' }}>
            Select a patient, verify prescribed medicines, then add
            available stock to the dispensing cart.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}
          disabled={loading}
          style={{
            border: '1px solid #ddd',
            borderRadius: 7,
            padding: '8px 14px',
            background: '#fff',
            color: '#333',
            cursor: 'pointer'
          }}
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <input
        aria-label="Search pending prescriptions"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search patient or prescribed medicine"
        style={{
          width: '100%',
          maxWidth: 410,
          margin: '12px 0',
          padding: '10px 12px',
          border: '1px solid #ddd',
          borderRadius: 7,
          background: '#fff',
          color: '#222'
        }}
      />

      {error && (
        <p role="alert" style={{ color: '#b42318', fontSize: 13 }}>
          {error}
        </p>
      )}

      {loading && items.length === 0 && (
        <p style={{ color: '#667085' }}>Loading prescriptions...</p>
      )}

      {!loading && !error && patients.length === 0 && (
        <p style={{ color: '#667085', fontSize: 13 }}>
          No matching unlinked doctor prescriptions found.
        </p>
      )}

      <div style={{ display: 'grid', gap: 10 }}>
        {shown.map((patient) => {
          const first = patient.prescriptions[0];

          const link =
            `/dispensing?patient_record=${patient.id}` +
            `&prescription_id=${first.id}`;

          return (
            <div
              key={patient.id}
              style={{
                border: '1px solid #e9e9ee',
                borderRadius: 9,
                padding: 13,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <strong style={{ fontSize: 14, color: '#252525' }}>
                  {patient.name}
                </strong>

                <div style={{ fontSize: 12, color: '#777', marginTop: 3 }}>
                  Patient ID: {patient.code || patient.id}
                </div>

                <div
                  style={{
                    fontSize: 13,
                    color: '#444',
                    marginTop: 8,
                    lineHeight: 1.7
                  }}
                >
                  {patient.prescriptions.slice(0, 5).map((rx) => (
                    <div key={rx.id}>
                      • {rx.medicine_name}
                      {rx.dosage ? ` — ${rx.dosage}` : ''}
                      {rx.frequency ? `, ${rx.frequency}` : ''}
                    </div>
                  ))}

                  {patient.prescriptions.length > 5 && (
                    <small>
                      +{patient.prescriptions.length - 5} more prescriptions
                    </small>
                  )}
                </div>
              </div>

              <Link
                to={link}
                style={{
                  display: 'inline-block',
                  background: '#4c297a',
                  color: '#fff',
                  padding: '10px 15px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: 'none'
                }}
              >
                Open Dispensing Form
              </Link>
            </div>
          );
        })}
      </div>

      {patients.length > 6 && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          style={{
            marginTop: 12,
            border: 'none',
            background: 'transparent',
            color: '#4c297a',
            cursor: 'pointer',
            fontWeight: 600
          }}
        >
          {expanded ? 'Show fewer patients' : 'Show all patients'}
        </button>
      )}

      {total > items.length && (
        <p style={{ fontSize: 12, color: '#777', marginTop: 12 }}>
          Showing the latest {items.length} of {total} prescription
          entries. Older records remain accessible through patient search.
        </p>
      )}

      <p style={{ fontSize: 12, color: '#777', marginTop: 12 }}>
        Prescription listing does not reserve stock, record payment,
        or confirm medicine collection.
      </p>
    </section>
  );
}