// HITECH_STEP30_REGISTERED_PHARMACY_PATIENTS_V1
// HITECH_STEP29_BILL_FLOW_V1

import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  ClipboardList, Loader2, Minus, Package, PackageCheck, Pill, Plus,
  ReceiptText, RefreshCw, Search, ShieldCheck, ShoppingCart,
  Trash2, UserRound, Users, Wallet, X
} from 'lucide-react';
import {
  getDispensingHistory,
  createPharmacyInvoice,
  getPharmacyBill,
  cancelDispensing
} from '../api/dispensing.js';
import { getMedicines } from '../api/medicines.js';
import DispensingMedicineSettings from '../components/DispensingMedicineSettings.jsx';
import {
  searchDispensingPatients,
  getPatientPrescriptions
} from '../api/prescriptions.js';
import PharmacyBill from '../components/PharmacyBill.jsx';
import './dispensing-reference.css';
import './dispensing-batch.css';
import PendingDoctorPrescriptions from '../components/PendingDoctorPrescriptions.jsx';

const PAGE_SIZE = 20;

const money = (value) => Number(value || 0).toLocaleString(
  'en-PK',
  {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }
);

const num = (value) =>
  Number(value || 0).toLocaleString('en-PK');

const patientName = (patient) =>
  patient?.full_name ||
  patient?.name ||
  `Patient #${patient?.id || ''}`;

const errorText = (error) => {
  const first = Object.values(
    error?.response?.data?.errors || {}
  )[0];

  return first?.[0] ||
    error?.response?.data?.message ||
    'Request failed.';
};

const pageData = (payload) => ({
  rows: Array.isArray(payload?.data) ? payload.data : [],
  total: Number(
    payload?.meta?.total ?? payload?.total ?? 0
  ),
  pages: Math.max(
    1,
    Number(
      payload?.meta?.last_page ??
      payload?.last_page ??
      1
    )
  )
});

const dateText = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-PK', {
        timeZone: 'Asia/Karachi',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
};

const validQty = (value) =>
  /^\d+$/.test(String(value)) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) >= 1 &&
  Number(value) <= 1000000;

// HITECH_MANUAL_DISPENSE_PRICE_V1 (required for accurate pharmacy billing)
const validUnitPrice = (value) => {
  const valueText = String(value ?? '');
  return /^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(valueText) &&
    Number.isFinite(Number(valueText)) && Number(valueText) <= 999999.99;
};

function expired(medicine) {
  const expiry = String(
    medicine?.expiry_date || ''
  ).slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
    return false;
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return expiry <
    `${get('year')}-${get('month')}-${get('day')}`;
}

function Kpi({ icon: Icon, tone, title, value, caption }) {
  return (
    <div className={`hd-kpi hd-kpi-${tone}`}>
      <span className="hd-kpi-icon">
        <Icon size={24} />
      </span>
      <div className="hd-kpi-copy">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{caption}</small>
      </div>
      <span className="hd-kpi-bars" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
    </div>
  );
}

// Highlight matching letters without changing medicine data.
function HighlightCatalogName({ value, search }) {
  const name = String(value ?? '');
  const query = String(search ?? '').trim();

  if (!query) return name;

  const lower = name.toLowerCase();
  const term = query.toLowerCase();
  const parts = [];

  let position = 0;

  while (position < name.length) {
    const found = lower.indexOf(term, position);

    if (found < 0) break;

    if (found > position) {
      parts.push(name.slice(position, found));
    }

    parts.push(
      <mark
        key={found}
        style={{
          backgroundColor: '#ffe58f',
          color: '#172b4d',
          fontWeight: 700,
          borderRadius: 3,
          padding: '0 1px'
        }}
      >
        {name.slice(found, found + term.length)}
      </mark>
    );

    position = found + term.length;
  }

  parts.push(name.slice(position));

  return <>{parts}</>;
}
export default function Dispensing() {
  const location = useLocation();
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [reload, setReload] = useState(0);

  const [patientSearch, setPatientSearch] = useState('');
  const [patient, setPatient] = useState(null);
  const [matches, setMatches] = useState([]);
  const [listOpen, setListOpen] = useState(false);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState('');

  const [prescriptions, setPrescriptions] = useState([]);
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState('');

  const [medicines, setMedicines] = useState([]);
  const [medicinePage, setMedicinePage] = useState(1);
  const [medicinePages, setMedicinePages] = useState(1);
  const [medicineLoading, setMedicineLoading] = useState(true);
  const [medicineError, setMedicineError] = useState('');
  const [medicineSearch, setMedicineSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  const [cart, setCart] = useState([]);
  const [note, setNote] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  // HITECH_DISPENSING_SAVED_SETTINGS_V2: one editable medicine at a time.
  const [editingMedicineId, setEditingMedicineId] = useState(null);
  const [medicineDetailsSaving, setMedicineDetailsSaving] = useState(false);

  const [bill, setBill] = useState(null);
  const [billError, setBillError] = useState('');
  const [billLoading, setBillLoading] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [stockReturnConfirmed, setStockReturnConfirmed] = useState(false);
  const [cancelSaving, setCancelSaving] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const [notificationTarget, setNotificationTarget] = useState(null);

  useEffect(() => {
    if (editingMedicineId && !cart.some((item) => item.medicine_id === editingMedicineId)) {
      setEditingMedicineId(null);
    }
  }, [editingMedicineId, cart]);

  // Scroll to the selected patient's dispensing form.
  useEffect(() => {
    if (!notificationTarget || Number(patient?.id) !== notificationTarget.patientId) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('hd-dispensing-form')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [notificationTarget, patient?.id]);

  // Open the correct patient from an authenticated pharmacy alert.
  // This does not add medicine to the cart or create a bill.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const rawPatient = params.get('patient_record');
    const rawPrescription = params.get('prescription_id');

    if (!rawPatient && !rawPrescription) {
      setNotificationTarget(null);
      return;
    }

    const validId = (value) =>
      /^[1-9]\d*$/.test(value || '') &&
      Number.isSafeInteger(Number(value));

    if (!validId(rawPatient) || !validId(rawPrescription)) {
      setNotificationTarget(null);
      setPatientError('Invalid prescription notification link.');
      return;
    }

    const patientId = Number(rawPatient);
    const prescriptionId = Number(rawPrescription);

    let active = true;

    async function openPrescriptionNotification() {
      setPatientLoading(true);
      setPatientError('');
      setNotificationTarget(null);

      try {
        const response = await getPatientPrescriptions(patientId);

        if (!active) return;

        const person = response.data?.patient;
        const items = response.data?.data;

        if (
          !person ||
          Number(person.id) !== patientId ||
          !Array.isArray(items)
        ) {
          throw new Error('Patient could not be verified.');
        }

        const prescriptionExists = items.some(
          (item) => Number(item.id) === prescriptionId
        );

        if (!prescriptionExists) {
          throw new Error(
            'Prescription not found for the selected patient.'
          );
        }

        // Reuse the existing pharmacy patient selection behavior.
        choosePatient(person);

        setNotificationTarget({
          patientId,
          prescriptionId
        });
      } catch (error) {
        if (!active) return;

        setPatientError(
          error?.response
            ? errorText(error)
            : (error.message || 'Unable to open prescription.')
        );
      } finally {
        if (active) setPatientLoading(false);
      }
    }

    openPrescriptionNotification();

    return () => {
      active = false;
    };
  }, [location.search, location.key]);


  useEffect(() => {
    let active = true;

    async function load() {
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const response = await getDispensingHistory({
          page,
          per_page: PAGE_SIZE
        });

        const result = pageData(response.data);

        if (!active) return;

        setRecords(result.rows);
        setTotalRecords(result.total);
        setLastPage(result.pages);

        if (page > result.pages) {
          setPage(result.pages);
        }
      } catch (error) {
        if (active) {
          setHistoryError(errorText(error));
          setRecords([]);
        }
      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [page, reload]);

  // HITECH_FULL_MEDICINE_CATALOG_V1
  // Fetch every paginated inventory record, including zero stock.
  useEffect(() => {
    let active = true;

    async function loadEntireCatalog() {
      setMedicineLoading(true);
      setMedicineError('');

      try {
        const firstResponse = await getMedicines({
          page: 1,
          per_page: 100
        });

        const first = pageData(firstResponse.data);

        if (!active) return;

        const catalog = new Map();

        first.rows.forEach((medicine) => {
          catalog.set(String(medicine.id), medicine);
        });

        setMedicines([...catalog.values()]);
        setMedicinePage(1);
        setMedicinePages(first.pages);

        // Load remaining pages in small concurrent batches.
        // There is no arbitrary 100-medicine catalog limit.
        const batchSize = 4;

        for (
          let startPage = 2;
          startPage <= first.pages;
          startPage += batchSize
        ) {
          const count = Math.min(
            batchSize,
            first.pages - startPage + 1
          );

          const pages = Array.from(
            { length: count },
            (_, index) => startPage + index
          );

          const responses = await Promise.all(
            pages.map((page) =>
              getMedicines({
                page,
                per_page: 100
              })
            )
          );

          if (!active) return;

          responses.forEach((response) => {
            const result = pageData(response.data);

            result.rows.forEach((medicine) => {
              catalog.set(
                String(medicine.id),
                medicine
              );
            });
          });

          setMedicines([...catalog.values()]);
          setMedicinePage(
            pages[pages.length - 1]
          );
        }
      } catch (error) {
        if (active) {
          setMedicineError(errorText(error));
        }
      } finally {
        if (active) {
          setMedicineLoading(false);
        }
      }
    }

    loadEntireCatalog();

    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    if (patient || !listOpen || patientSearch.trim().length === 1) {
      setMatches([]);
      setPatientLoading(false);
      return;
    }

    let active = true;

    const timer = setTimeout(async () => {
      setPatientLoading(true);
      setPatientError('');

      try {
        const response = await searchDispensingPatients(
          patientSearch.trim()
        );

        const result = pageData(response.data);

        if (active) {
          setMatches(result.rows);
        }
      } catch (error) {
        if (active) {
          setPatientError(errorText(error));
          setMatches([]);
        }
      } finally {
        if (active) {
          setPatientLoading(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [patientSearch, patient, listOpen]);

  useEffect(() => {
    if (!patient?.id) {
      setPrescriptions([]);
      return;
    }

    let active = true;

    async function load() {
      setPrescriptionLoading(true);
      setPrescriptionError('');

      try {
        const response = await getPatientPrescriptions(
          patient.id
        );

        if (active) {
          setPrescriptions(
            Array.isArray(response.data?.data)
              ? response.data.data
              : []
          );
        }
      } catch (error) {
        if (active) {
          setPrescriptionError(errorText(error));
          setPrescriptions([]);
        }
      } finally {
        if (active) {
          setPrescriptionLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [patient?.id]);

  const lines = useMemo(
    () => cart.map((line) => ({
      ...line,
      medicine:
        medicines.find(
          (item) =>
            String(item.id) === line.medicine_id
        ) || line.medicine
    })),
    [cart, medicines]
  );

  const visibleMedicines = useMemo(
    () => medicines.filter((medicine) => {
      const stock = Number(medicine.quantity || 0);

      if (stockFilter === 'in' && stock <= 0) return false;
      if (
        stockFilter === 'low' &&
        !(stock > 0 && stock < 10)
      ) return false;
      if (stockFilter === 'out' && stock > 0) return false;

      return (
        `${medicine.name || ''} ` +
        `${medicine.brand || ''} ` +
        `${medicine.manufacturer || ''} ` +
        `${medicine.batch_number || ''}`
      )
        .toLowerCase()
        .includes(medicineSearch.trim().toLowerCase());
    }),
    [medicines, medicineSearch, stockFilter]
  );

  const units = lines.reduce(
    (sum, item) =>
      sum +
      (validQty(item.quantity)
        ? Number(item.quantity)
        : 0),
    0
  );

  const grandTotal = lines.reduce(
    (sum, item) =>
      sum +
      (validQty(item.quantity)
        ? Number(item.quantity) *
          Number(item.unit_price || 0)
        : 0),
    0
  );

  const invalid = lines.some(
    (item) =>
      !validQty(item.quantity) ||
      !validUnitPrice(item.unit_price) ||
      !item.medicine ||
      expired(item.medicine) ||
      Number(item.quantity) >
        Number(item.medicine.quantity || 0)
  );

  const canSubmit = Boolean(
    patient?.id &&
    lines.length &&
    !invalid &&
    !saving &&
    !editingMedicineId &&
    !medicineDetailsSaving &&
    !medicineLoading
  );

  const pagePatients = new Set(
    records.map(
      (row) => row.patient?.id || row.patient_id
    ).filter(Boolean)
  ).size;

  const pageUnits = records.reduce(
    (sum, row) =>
      sum + Number(row.quantity_dispensed || 0),
    0
  );

  const pageTotal = records.reduce(
    (sum, row) =>
      sum + Number(row.total_price || 0),
    0
  );

  async function submitDispensingCancellation(event) {
    event.preventDefault();
    if (!cancelTarget || cancelSaving || cancelReason.trim().length < 10 || !stockReturnConfirmed) return;
    setCancelError('');
    setCancelSaving(true);
    try {
      const result = await cancelDispensing(cancelTarget.id, {
        reason: cancelReason.trim(),
        stock_return_confirmed: true
      });
      setCancelTarget(null);
      setCancelReason('');
      setStockReturnConfirmed(false);
      setSuccess(result.data?.message || 'Dispensing cancelled.');
      setReload((value) => value + 1);
    } catch (error) {
      setCancelError(errorText(error));
    } finally {
      setCancelSaving(false);
    }
  }

  function choosePatient(person) {
    setPatient(person);
    setPatientSearch(patientName(person));
    setListOpen(false);
    setPrescriptions([]);
    if (patient?.id && String(patient.id) !== String(person.id)) {
      setCart([]);
    }
    setSubmitError('');
    setSuccess('');
    setNote('');
  }

  function addMedicine(medicine, prescription = null) {
    setSubmitError('');
    setNote('');

    if (!medicine?.id) {
      setSubmitError(
        'Medicine is not linked to inventory.'
      );
      return;
    }

    const current =
      medicines.find(
        (item) =>
          String(item.id) === String(medicine.id)
      ) || medicine;

    if (
      expired(current) ||
      Number(current.quantity || 0) < 1
    ) {
      setSubmitError(
        `${current.name} is expired or out of stock.`
      );
      return;
    }

    const id = String(current.id);

    if (
      cart.some(
        (item) => item.medicine_id === id
      )
    ) {
      if (prescription?.id) {
        setCart((items) =>
          items.map((item) =>
            item.medicine_id === id
              ? {
                  ...item,
                  prescription_id: String(
                    prescription.id
                  )
                }
              : item
          )
        );
      }

      setNote(
        `${current.name} is already selected. Its quantity can be edited below.`
      );

      return;
    }

    if (cart.length >= 50) {
      setSubmitError(
        'Maximum 50 medicines per bill.'
      );
      return;
    }

    setCart((items) => [
      ...items,
      {
        medicine_id: id,
        medicine: current,
        quantity: '1',
        unit_price: String(current.sale_price ?? 0),
        prescription_id: prescription?.id
          ? String(prescription.id)
          : null
      }
    ]);
  }

  function changeQuantity(medicineId, delta) {
    setCart((current) => current.map((item) => {
      if (item.medicine_id !== medicineId) return item;
      const available = Math.max(1, Number(item.medicine?.quantity || 1));
      const oldQuantity = Number(item.quantity);
      const safeQuantity = Number.isSafeInteger(oldQuantity) ? oldQuantity : 1;
      return {
        ...item,
        quantity: String(
          Math.max(1, Math.min(available, safeQuantity + delta))
        )
      };
    }));
  }

  function addPrescription(rx) {
    const medicine =
      medicines.find(
        (item) =>
          String(item.id) === String(rx.medicine_id)
      ) || rx.medicine;

    if (!rx.medicine_id || !medicine) {
      setSubmitError(
        'Prescription has no linked inventory medicine.'
      );
      return;
    }

    addMedicine(medicine, rx);
  }

  async function loadMoreMedicines() {
    if (
      medicineLoading ||
      medicinePage >= medicinePages
    ) {
      return;
    }

    setMedicineLoading(true);

    try {
      const response = await getMedicines({
        page: medicinePage + 1,
        per_page: 100
      });

      const result = pageData(response.data);

      setMedicines((current) => {
        const map = new Map(
          current.map(
            (item) => [String(item.id), item]
          )
        );

        result.rows.forEach((item) =>
          map.set(String(item.id), item)
        );

        return [...map.values()];
      });

      setMedicinePage((current) => current + 1);
      setMedicinePages(result.pages);
    } catch (error) {
      setMedicineError(errorText(error));
    } finally {
      setMedicineLoading(false);
    }
  }

  async function confirm(event) {
    event.preventDefault();

    setSubmitError('');
    setSuccess('');
    if (!patient?.id) {
      setSubmitError('Select an existing patient from the search results before generating a bill. Your selected medicines will be kept.');
      setListOpen(true);
      document.getElementById('hd-patient')?.focus();
      return;
    }



    if (!canSubmit) {
      setSubmitError(
        'Select a patient and check the quantity and stock of every medicine.'
      );
      return;
    }

    setSaving(true);

    try {
      const response = await createPharmacyInvoice({
        patient_id: Number(patient.id),
        items: lines.map((line) => ({
          medicine_id: Number(line.medicine_id),
          quantity_dispensed: Number(line.quantity),
          unit_price: Number(line.unit_price),
          prescription_id: line.prescription_id
            ? Number(line.prescription_id)
            : null
        }))
      });

      if (!response.data?.invoice?.id) {
        throw new Error(
          'The server did not return a pharmacy bill.'
        );
      }

      setBill(response.data.invoice);

      setSuccess(
        `Pharmacy bill ${response.data.invoice.invoice_number} created. Payment is due.`
      );

      setCart([]);
      setNote('');
      setPage(1);
      setReload((current) => current + 1);
    } catch (error) {
      setSubmitError(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  async function openBill(id) {
    setBillError('');
    setBillLoading(id);

    try {
      const response = await getPharmacyBill(id);
      setBill(response.data.invoice);
    } catch (error) {
      setBillError(errorText(error));
    } finally {
      setBillLoading(null);
    }
  }

  return (
    <div className="hd-page">
      <div className="hd-breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <ChevronRight size={14} />
        <strong>Dispensing</strong>
      </div>

      <PendingDoctorPrescriptions refreshKey={reload} />

      <div className="hd-hero">
        <div className="hd-hero-copy">
          <div className="hd-hero-tag">
            <ShieldCheck size={15} />
            Pharmacy & Patient Care
          </div>

          <h1>Medicine Dispensing</h1>

          <p>
            Dispense multiple medicines, create one
            pharmacy bill and record the payment separately.
          </p>

          <div className="hd-hero-buttons">
            <a
              className="hd-btn hd-btn-primary"
              href="#hd-dispense-form"
            >
              <Plus size={17} />
              New Dispensing
            </a>

            <Link
              className="hd-btn hd-btn-light"
              to="/pharmacy/walk-in"
            >
              <ShoppingCart size={17}/>
              Walk-in / Counter Sale
            </Link>

            <Link
              className="hd-btn hd-btn-light"
              to="/medicines"
            >
              <Pill size={17} />
              Medicine Inventory
            </Link>
          </div>
        </div>

        <div className="hd-hero-art" aria-hidden="true">
          <div className="hd-orbit hd-orbit-one" />
          <div className="hd-orbit hd-orbit-two" />
          <div className="hd-art-main">
            <PackageCheck
              size={80}
              strokeWidth={1.5}
            />
          </div>
          <span className="hd-art-pill">
            <Pill size={25} />
          </span>
          <span className="hd-art-shield">
            <ShieldCheck size={25} />
          </span>
          <span className="hd-art-caption">
            Right medicine. Right patient. Every time.
          </span>
        </div>
      </div>

      <div className="hd-kpis">
        <Kpi
          icon={ClipboardList}
          tone="blue"
          title="Dispensing Records"
          value={num(totalRecords)}
          caption="Saved medicine records"
        />
        <Kpi
          icon={Users}
          tone="green"
          title="Patients on This Page"
          value={num(pagePatients)}
          caption="Distinct patients in visible records"
        />
        <Kpi
          icon={Package}
          tone="violet"
          title="Units on This Page"
          value={num(pageUnits)}
          caption="Visible dispensing records"
        />
        <Kpi
          icon={Wallet}
          tone="orange"
          title="Value on This Page"
          value={`PKR ${money(pageTotal)}`}
          caption="Not necessarily cash received"
        />
      </div>

      {success && (
        <div
          className="hd-notice hd-notice-success"
          role="status"
        >
          <CheckCircle2 size={18} />
          {success}

          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setSuccess('')}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="hd-layout">
        <section
          className="hd-panel hd-form-panel"
          id="hd-dispense-form"
        >
          <div className="hd-panel-heading">
            <div>
              <h2>
                <span className="hd-heading-icon">
                  <Pill size={19} />
                </span>
                Dispense Medicines
              </h2>

              <p>
                Select multiple medicines for one patient.
                One invoice will be generated.
              </p>
            </div>

            <span className="hd-tag">
              <ShieldCheck size={14} />
              Atomic transaction
            </span>
          </div>

          <form id="hd-dispensing-form" onSubmit={confirm}>
            <div className="hd-field hd-patient-field">
              <label htmlFor="hd-patient">
                Patient <b>*</b>
              </label>

              <div className="hd-input-with-icon">
                <Search size={17} />

                <input
                  id="hd-patient"
                  autoComplete="off"
                  value={patientSearch}
                  placeholder="Search patient name, ID or phone"
                  onFocus={() => setListOpen(true)}
                  onChange={(event) => {
                    setPatientSearch(event.target.value);
                    if (patient?.id) setCart([]);
                    setPatient(null);
                    setPrescriptions([]);
                    setListOpen(true);
                    setSubmitError('');
                  }}
                />
              </div>

              {listOpen && !patient && (
                <div className="hd-patient-options">
                  {patientLoading && (
                    <p className="hd-empty-small">
                      Searching...
                    </p>
                  )}

                  {patientError && (
                    <p
                      className="hd-empty-small"
                      role="alert"
                    >
                      {patientError}
                    </p>
                  )}

                  {!patientLoading &&
                    patientSearch.trim().length === 1 && (
                      <p className="hd-empty-small">
                        Type at least 2 characters.
                      </p>
                    )}

                  {patientSearch.trim().length === 0 && !patientLoading && (
                    <p className="hd-empty-small">
                      Recent registered patients. Search by name, phone, or hospital patient number.
                    </p>
                  )}

                  {matches.map((person) => (
                    <button
                      className="hd-patient-option"
                      key={person.id}
                      type="button"
                      onClick={() => choosePatient(person)}
                    >
                      <span className="hd-avatar">
                        <UserRound size={17} />
                      </span>

                      <span>
                        <strong>
                          {patientName(person)}
                        </strong>
                        <small>
                          {person.patient_id || `ID ${person.id}`}{person.phone ? ` | ${person.phone}` : ""}
                        </small>
                      </span>
                    </button>
                  ))}

                  {!patientLoading &&
                    patientSearch.trim().length !== 1 &&
                    !matches.length &&
                    !patientError && (
                      <p className="hd-empty-small">
                        No patients found.
                      </p>
                    )}

                  <button
                    type="button"
                    className="hd-hide-options"
                    onClick={() => setListOpen(false)}
                  >
                    Close list
                  </button>
                </div>
              )}

              {patient && (
                <div className="hd-selected-patient">
                  <span className="hd-avatar">
                    <UserRound size={19} />
                  </span>
                  <span>
                    <strong>
                      {patientName(patient)}
                    </strong>
                    <small>
                      {patient.patient_id ||
                        `Patient #${patient.id}`}
                    </small>
                  </span>
                  <CheckCircle2 size={18} />
                </div>
              )}
            </div>

            {patient && (
              <div className="hd-prescription-section">
                {notificationTarget &&
                  Number(patient?.id) === notificationTarget.patientId && (
                    <p className="hd-empty-small" role="status">
                      Opened from pharmacy notification:
                      prescription #{notificationTarget.prescriptionId}.
                      Verify the prescribed medicine before dispensing.
                    </p>
                  )}
                <div className="hd-section-title">
                  <h3>Doctor's Prescribed Medicines</h3>
                  <span>Add to the list below</span>
                </div>

                {prescriptionLoading && (
                  <p className="hd-empty-small">
                    Loading prescriptions...
                  </p>
                )}

                {prescriptionError && (
                  <div className="hd-notice hd-notice-error">
                    {prescriptionError}
                  </div>
                )}

                {!prescriptionLoading &&
                  !prescriptionError &&
                  !prescriptions.length && (
                    <p className="hd-batch-hint">
                      No doctor-linked prescription for this patient. Eligible walk-in/OTC medicines can still be selected from inventory.
                    </p>
                  )}

                <div className="hd-prescription-list">
                  {prescriptions.map((rx) => {
                    const linked =
                      medicines.find(
                        (med) =>
                          String(med.id) ===
                          String(rx.medicine_id)
                      ) || rx.medicine;

                    const selected = cart.some(
                      (line) =>
                        line.medicine_id ===
                        String(rx.medicine_id)
                    );

                    return (
                      <div
                        className="hd-prescription-row"
                        key={rx.id}
                      >
                        <span className="hd-list-icon">
                          <Pill size={19} />
                        </span>

                        <div className="hd-prescription-copy">
                          <strong>
                            {linked?.name ||
                              rx.medicine_name ||
                              `Rx #${rx.id}`}
                          </strong>

                          <small>
                            Rx #{rx.id}
                            {' · '}
                            {rx.dosage || 'Dosage —'}
                            {' · '}
                            {rx.frequency || 'Frequency —'}
                            {' · '}
                            {rx.duration || 'Duration —'}
                          </small>

                          {rx.instructions && (
                            <small>
                              {rx.instructions}
                            </small>
                          )}
                        </div>

                        <button
                          className="hd-add-medicine"
                          type="button"
                          aria-label={`Add prescription ${rx.id}`}
                          disabled={
                            !rx.medicine_id ||
                            !linked ||
                            expired(linked) ||
                            Number(
                              linked.quantity || 0
                            ) <= 0 ||
                            saving
                          }
                          onClick={() =>
                            addMedicine(linked, rx)
                          }
                        >
                          {selected ? (
                            <CheckCircle2 size={18} />
                          ) : (
                            <Plus size={18} />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="hd-section-title">
              <h3>Medicines to Dispense</h3>
              <span>{lines.length} selected</span>
            </div>

            {!lines.length && (
              <div className="hd-no-medicine">
                <Pill size={28} />
                <strong>
                  No medicines selected
                </strong>
                <span>
                  Add medicines using the + buttons
                  on the right or from prescriptions.
                </span>
              </div>
            )}

            <div className="hd-batch-cart">
              {lines.map((line, index) => {
                const medicine = line.medicine;
                const available = Number(
                  medicine?.quantity || 0
                );

                const lineTotal = validQty(line.quantity)
                  ? Number(line.quantity) *
                    Number(line.unit_price || 0)
                  : 0;

                return (
                  <div
                    className="hd-selected-medicine hd-batch-line"
                    key={line.medicine_id}
                  >
                    <div className="hd-selected-medicine-top">
                      <div className="hd-selected-medicine-name">
                        <span className="hd-medicine-symbol">
                          <Pill size={22} />
                        </span>

                        <div>
                          <strong>
                            {index + 1}.{' '}
                            {medicine?.name || 'Medicine'}
                          </strong>

                          <small>
                            {medicine?.brand ||
                              medicine?.category ||
                              'Medicine'}

                            {line.prescription_id
                              ? ` · Rx #${line.prescription_id}`
                              : ' · Manual'}
                          </small>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="hd-icon-button"
                        disabled={saving}
                        aria-label="Remove medicine"
                        onClick={() =>
                          setCart((current) =>
                            current.filter(
                              (item) =>
                                item.medicine_id !==
                                line.medicine_id
                            )
                          )
                        }
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="hd-medicine-stats">
                      <span>
                        Available
                        <b>
                          {num(available)}{' '}
                          {medicine?.unit || 'units'}
                        </b>
                      </span>

                      <DispensingMedicineSettings
                        medicine={medicine}
                        editing={editingMedicineId === line.medicine_id}
                        disabled={saving || medicineDetailsSaving || (editingMedicineId !== null && editingMedicineId !== line.medicine_id)}
                        busy={medicineDetailsSaving && editingMedicineId === line.medicine_id}
                        onEdit={() => setEditingMedicineId(line.medicine_id)}
                        onCancel={() => setEditingMedicineId(null)}
                        onSavingChange={setMedicineDetailsSaving}
                        onSaved={(updated) => {
                          setMedicines((previous) => previous.map((item) =>
                            String(item.id) === String(updated.id) ? updated : item
                          ));
                          setCart((previous) => previous.map((item) =>
                            item.medicine_id === line.medicine_id
                              ? { ...item, medicine: updated, unit_price: String(updated.sale_price ?? 0) }
                              : item
                          ));
                          setEditingMedicineId(null);
                          setSubmitError('');
                          setNote(patient?.id
                            ? 'Medicine price and expiry saved. You can now confirm and generate the bill.'
                            : 'Medicine price and expiry saved. Select a patient above before generating the bill.');
                        }}
                      />
                    </div>

                    <div className="hd-qty-row">
                      <div className="hd-field">
                        <label
                          htmlFor={`hd-qty-${line.medicine_id}`}
                        >
                          Quantity <b>*</b>
                        </label>

<div className="hd-quantity-stepper">
  <button
    type="button"
    aria-label={`Decrease quantity of ${medicine?.name || 'medicine'}`}
    disabled={saving || !validQty(line.quantity) || Number(line.quantity) <= 1}
    onClick={() => changeQuantity(line.medicine_id, -1)}
  >
    <Minus size={16} />
  </button>
                        <input
                          type="number"
                          min="1"
                          max={available}
                          step="1"
                          required
                          disabled={saving}
                          id={`hd-qty-${line.medicine_id}`}
                          value={line.quantity}
                          onChange={(event) =>
                            setCart((current) =>
                              current.map((item) =>
                                item.medicine_id ===
                                line.medicine_id
                                  ? {
                                      ...item,
                                      quantity:
                                        event.target.value
                                    }
                                  : item
                              )
                            )
                          }
                        />
  <button
    type="button"
    aria-label={`Increase quantity of ${medicine?.name || 'medicine'}`}
    disabled={saving || !validQty(line.quantity) || Number(line.quantity) >= available}
    onClick={() => changeQuantity(line.medicine_id, 1)}
  >
    <Plus size={16} />
  </button>
</div>
                      </div>

                      <div className="hd-qty-total">
                        <span>Line Total</span>
                        <strong>
                          PKR {money(lineTotal)}
                        </strong>
                      </div>
                    </div>

                    {!validQty(line.quantity) && (
                      <p className="hd-inline-error">
                        Enter a positive whole quantity.
                      </p>
                    )}

                    {validQty(line.quantity) &&
                      Number(line.quantity) >
                        available && (
                        <p className="hd-inline-error">
                          Insufficient stock:
                          {' '}{num(available)} available.
                        </p>
                      )}

                    {expired(medicine) && (
                      <p className="hd-inline-error">
                        Medicine has expired.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {note && (
              <p className="hd-batch-hint" role="status">
                {note}
              </p>
            )}

            {!patient?.id && lines.length > 0 && (
              <p className="hd-batch-hint" role="status">
                Choose a patient above to enable billing. Your selected medicines will stay in the list.
              </p>
            )}

            {submitError && (
              <div
                className="hd-notice hd-notice-error"
                role="alert"
              >
                <AlertCircle size={18} />
                {submitError}
              </div>
            )}

            <div className="hd-form-footer">
              <button
                type="button"
                className="hd-btn hd-btn-outline"
                disabled={saving || !cart.length}
                onClick={() => {
                  setCart([]);
                  setNote('');
                  setSubmitError('');
                }}
              >
                <Trash2 size={16} />
                Clear
              </button>

              <button
                type="submit"
                className="hd-btn hd-btn-primary"
                disabled={saving || medicineDetailsSaving || editingMedicineId !== null || medicineLoading || !lines.length}
              >
                {saving ? (
                  <Loader2
                    size={17}
                    className="hd-spin"
                  />
                ) : (
                  <ReceiptText size={17} />
                )}

                {saving
                  ? 'Creating Bill...'
                  : `Confirm & Generate Bill (${lines.length})`}
              </button>
            </div>
          </form>
        </section>

        <aside className="hd-aside">
          <section className="hd-panel hd-search-panel">
            <div className="hd-panel-heading">
              <div>
                <h2>
                  <span className="hd-heading-icon">
                    <Search size={18} />
                  </span>
                  Search Medicines
                </h2>
                <p>
                  Add multiple medicines to one bill
                </p>
              </div>
            </div>

            <div className="hd-input-with-icon hd-medicine-search">
              <Search size={17} />

              <input
                aria-label="Search medicines"
                placeholder="Name, brand, batch..."
                value={medicineSearch}
                onChange={(event) =>
                  setMedicineSearch(event.target.value)
                }
              />

              {medicineSearch && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() =>
                    setMedicineSearch('')
                  }
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div
              className="hd-filter-tabs"
              role="group"
              aria-label="Stock filter"
            >
              {[
                ['all', 'All'],
                ['in', 'In Stock'],
                ['low', 'Low Stock'],
                ['out', 'Out of Stock']
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={
                    stockFilter === value
                      ? 'hd-current'
                      : ''
                  }
                  onClick={() =>
                    setStockFilter(value)
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {medicineError && (
              <div className="hd-notice hd-notice-error">
                {medicineError}
              </div>
            )}

            <div
              role="status"
              style={{
                margin: '8px 0',
                fontSize: 12,
                color: '#526780'
              }}
            >
              {medicineLoading
                ? `Loading full catalog: ${num(medicines.length)} medicines loaded...`
                : `Catalog loaded: ${num(medicines.length)} medicines`}
              {medicineSearch && (
                <span>
                  {' | '}
                  {num(visibleMedicines.length)} matching results
                </span>
              )}
            </div>
            <div className="hd-medicine-list">
              {medicineLoading &&
                !medicines.length && (
                  <div className="hd-placeholder">
                    Loading medicines...
                  </div>
                )}

              {!medicineLoading &&
                !visibleMedicines.length && (
                  <div className="hd-placeholder">
                    No medicines found.
                  </div>
                )}

              {visibleMedicines.map((medicine) => {
                const unavailable =
                  Number(medicine.quantity || 0) <= 0 ||
                  expired(medicine);

                const added = cart.some(
                  (item) =>
                    item.medicine_id ===
                    String(medicine.id)
                );

                return (
                  <div
                    key={medicine.id}
                    className={`hd-medicine-item${
                      added
                        ? ' hd-item-selected'
                        : ''
                    }`}
                  >
                    <span className="hd-list-icon">
                      <Pill size={21} />
                    </span>

                    <div className="hd-list-medicine-copy">
                      <strong>
                        <HighlightCatalogName
                          value={medicine.name}
                          search={medicineSearch}
                        />
                      </strong>
                      <small>
                        {medicine.brand ||
                          medicine.category ||
                          'Medicine'}
                      </small>
                    </div>

                    <div className="hd-list-stock">
                      <span>
                        Stock: {num(medicine.quantity)}
                      </span>
                      <small>
                        PKR {money(medicine.sale_price)}
                      </small>
                    </div>

                    <button
                      type="button"
                      className="hd-add-medicine"
                      disabled={unavailable || saving}
                      aria-label={`Add ${medicine.name}`}
                      onClick={() =>
                        addMedicine(medicine)
                      }
                    >
                      {added ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <Plus size={18} />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {medicinePage < medicinePages && medicineError && (
              <button
                type="button"
                className="hd-load-more hd-full"
                disabled={medicineLoading}
                onClick={loadMoreMedicines}
              >
                Load more medicines
              </button>
            )}
          </section>

          <section className="hd-panel hd-summary-panel">
            <div className="hd-panel-heading">
              <div>
                <h2>
                  <span className="hd-heading-icon">
                    <ShoppingCart size={18} />
                  </span>
                  Dispensing Summary
                </h2>
              </div>
            </div>

            <div className="hd-summary-numbers">
              <div>
                <small>
                  Medicines Selected
                </small>
                <strong>
                  {num(lines.length)}
                </strong>
              </div>

              <div>
                <small>
                  Total Quantity
                </small>
                <strong>
                  {num(units)}
                </strong>
              </div>
            </div>

            <div className="hd-summary-total">
              <span>
                Amount to Bill
              </span>
              <strong>
                PKR {money(grandTotal)}
              </strong>
            </div>

            <div className="hd-summary-note">
              <ShieldCheck size={17} />
              <span>
                Bill remains unpaid until actual payment
                is recorded. Stock and invoice save together.
              </span>
            </div>
          </section>
        </aside>
      </div>

      <section className="hd-panel hd-history-panel">
        <div className="hd-panel-heading">
          <div>
            <h2>
              <span className="hd-heading-icon">
                <CalendarDays size={18} />
              </span>
              Recent Dispensings
            </h2>

            <p>
              Saved medicine records.
              Open linked pharmacy bills to print
              or record payment.
            </p>
          </div>

          <button
            className="hd-btn hd-btn-outline hd-refresh"
            type="button"
            disabled={historyLoading}
            onClick={() =>
              setReload((current) => current + 1)
            }
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {historyError && (
          <div
            className="hd-notice hd-notice-error"
            role="alert"
          >
            {historyError}
          </div>
        )}

        {billError && (
          <div
            className="hd-notice hd-notice-error"
            role="alert"
          >
            {billError}
          </div>
        )}

        <div className="hd-table-scroll">
          <table className="hd-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date & Time</th>
                <th>Patient</th>
                <th>Medicine</th>
                <th>Qty</th>
                <th>Total (PKR)</th>
                <th>Dispensed By</th>
                <th>Bill</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {historyLoading && (
                <tr>
                  <td
                    colSpan={9}
                    className="hd-table-empty"
                  >
                    Loading history...
                  </td>
                </tr>
              )}

              {!historyLoading &&
                !records.length &&
                !historyError && (
                  <tr>
                    <td
                      colSpan={9}
                      className="hd-table-empty"
                    >
                      No records yet.
                    </td>
                  </tr>
                )}

              {!historyLoading &&
                records.map((record, index) => (
                  <tr key={record.id}>
                    <td>
                      {(page - 1) *
                        PAGE_SIZE +
                        index +
                        1}
                    </td>

                    <td>
                      {dateText(record.created_at)}
                    </td>

                    <td>
                      <strong>
                        {record.patient?.full_name ||
                          record.patient?.name ||
                          `Patient #${record.patient_id || '—'}`}
                      </strong>
                    </td>

                    <td>
                      {record.medicine?.name ||
                        `Medicine #${record.medicine_id || '—'}`}
                    </td>

                    <td>
                      {num(record.quantity_dispensed)}
                    </td>

                    <td>
                      {money(record.total_price)}
                    </td>

                    <td>
                      {record.dispensedBy?.name ||
                        record.dispensed_by?.name ||
                        'Not provided'}
                    </td>

                    <td>
                      {record.invoice_id ? (
                        <button
                          type="button"
                          className="hd-btn hd-btn-outline"
                          disabled={
                            billLoading ===
                            record.invoice_id
                          }
                          onClick={() =>
                            openBill(record.invoice_id)
                          }
                        >
                          <ReceiptText size={14} />

                          View Bill
                        </button>
                      ) : (
                        <span
                          title="No linked pharmacy invoice for this historical record"
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td>
                      {record.can_cancel ? (
                        <button
                          type="button"
                          className="hd-btn hd-btn-outline hd-cancel-dispensing"
                          onClick={() => {
                            setCancelTarget(record);
                            setCancelError('');
                            setCancelReason('');
                            setStockReturnConfirmed(false);
                          }}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      ) : <span aria-label="Deletion restricted">—</span>}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="hd-table-footer">
          <span>
            Showing{' '}
            {totalRecords
              ? (page - 1) * PAGE_SIZE + 1
              : 0}
            {'–'}
            {Math.min(
              page * PAGE_SIZE,
              totalRecords
            )}
            {' '}of {num(totalRecords)}
          </span>

          <div className="hd-pages">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || historyLoading}
              onClick={() =>
                setPage((current) =>
                  Math.max(1, current - 1)
                )
              }
            >
              <ChevronLeft size={18} />
            </button>

            <span>Page</span>

            <select
              aria-label="History page"
              value={Math.min(page, lastPage)}
              onChange={(event) =>
                setPage(
                  Number(event.target.value)
                )
              }
            >
              {Array.from(
                { length: lastPage },
                (_, index) => (
                  <option
                    key={index + 1}
                    value={index + 1}
                  >
                    {index + 1}
                  </option>
                )
              )}
            </select>

            <span>/ {lastPage}</span>

            <button
              type="button"
              aria-label="Next page"
              disabled={
                page >= lastPage ||
                historyLoading
              }
              onClick={() =>
                setPage((current) =>
                  Math.min(lastPage, current + 1)
                )
              }
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {cancelTarget && (
        <div className="hd-cancel-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !cancelSaving) setCancelTarget(null);
        }}>
          <form className="hd-cancel-dialog" role="dialog" aria-modal="true"
            aria-labelledby="hd-cancel-title" onSubmit={submitDispensingCancellation}>
            <h2 id="hd-cancel-title"><Trash2 size={20} /> Cancel Dispensing</h2>
            <p>
              Record #{cancelTarget.id}. {cancelTarget.invoice_id
                ? 'Entire linked unpaid bill will be cancelled.'
                : 'This record will be cancelled.'}
            </p>
            <label htmlFor="hd-cancel-reason">Reason *</label>
            <textarea id="hd-cancel-reason" rows={2} maxLength={500} required minLength={10}
              value={cancelReason} onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Enter reason (at least 10 characters)" />
            <label className="hd-cancel-check">
              <input type="checkbox" checked={stockReturnConfirmed}
                onChange={(event) => setStockReturnConfirmed(event.target.checked)} />
              <span>Medicines not handed over or physically returned; stock verified.</span>
            </label>
            {cancelError && <div className="hd-notice hd-notice-error" role="alert">{cancelError}</div>}
            <div className="hd-cancel-actions">
              <button type="button" className="hd-btn hd-btn-outline" disabled={cancelSaving}
                onClick={() => setCancelTarget(null)}>Back</button>
              <button type="submit" className="hd-btn hd-cancel-confirm"
                disabled={cancelSaving || cancelReason.trim().length < 10 || !stockReturnConfirmed}>
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}

      {bill && (
        <PharmacyBill
          invoice={bill}
          onChange={(updated) => {
            setBill(updated);
            setReload((current) => current + 1);
          }}
          onClose={() => setBill(null)}
        />
      )}
    </div>
  );
}
