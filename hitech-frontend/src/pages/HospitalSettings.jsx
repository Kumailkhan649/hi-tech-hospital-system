
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  FileText,
  Globe2,
  Hospital,
  Image as ImageIcon,
  Mail,
  MapPin,
  Phone,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  UsersRound
} from 'lucide-react';

import {
  getHospitalSettings,
  updateHospitalSettings,
  uploadHospitalLogo
} from '../api/hospitalSettings.js';

import './hospital-settings-reference.css';
import PrivatePatientManagementPanel from '../components/PrivatePatientManagementPanel.jsx'; // HITECH_PRIVATE_PATIENT_MANAGEMENT_STEP4
import {
  notifyHospitalBrandingUpdated
} from '../api/hospitalBranding.js';
import {
  getHospitalBranding
} from '../api/hospitalBranding.js';
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const DEFAULTS = {
  hospital_name: '',
  address: '',

  city: '',
  province: '',
  country: '',
  postal_code: '',
  website: '',

  phone: '',
  email: '',
  logo: '',
  currency: 'PKR',
  timezone: 'Asia/Karachi',
  receipt_footer_text: ''
};


const FIELD_NAMES = Object.keys(DEFAULTS);

// HITECH_SETTINGS_SEPARATE_PAGES_STEP17
const SETTINGS_PAGES = {
  overview: {
    title: 'Hospital Settings',
    description: 'Choose a settings category to open its dedicated page.'
  },
  general: {
    title: 'General',
    description: 'Manage the hospital profile, identity, address and logo.'
  },
  contact: {
    title: 'Contact Details',
    description: 'Manage the hospital phone and email contact details.'
  },
  billing: {
    title: 'Billing & Receipts',
    description: 'Configure currency and receipt footer preferences.'
  },
  system: {
    title: 'System Preferences',
    description: 'Review current hospital system preferences.'
  },
  'private-patients': {
    title: 'Private Patient Management',
    description: 'Manage access to selected patient visits in a dedicated workspace.'
  }
};

const LEGACY_SETTINGS_HASHES = {
  '#hset-general': 'general',
  '#hset-contact': 'contact',
  '#hset-receipts': 'billing',
  '#hset-system': 'system'
};

function getSettings(payload) {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'settings')) {
    return payload.settings;
  }

  if (payload.data?.settings !== undefined) {
    return payload.data.settings;
  }

  if (payload.data && typeof payload.data === 'object') {
    return payload.data;
  }

  if (FIELD_NAMES.some((key) => key in payload)) {
    return payload;
  }

  return null;
}

function toForm(settings) {
  const normalized = { ...DEFAULTS };

  if (!settings || typeof settings !== 'object') {
    return normalized;
  }

  FIELD_NAMES.forEach((key) => {
    if (settings[key] !== undefined && settings[key] !== null) {
      normalized[key] = String(settings[key]);
    }
  });

  return normalized;
}

function getError(error) {
  const errors = error?.response?.data?.errors;
  const first = errors && Object.values(errors)[0];

  return (
    (Array.isArray(first) ? first[0] : first) ||
    error?.response?.data?.message ||
    error?.message ||
    'The request could not be completed.'
  );
}

function getLogoUrl(value) {
  const text = String(value || '').trim();

  if (!text) return '';

  if (/^https?:\/\//i.test(text)) {
    return text;
  }

  if (text.startsWith('/') && !text.startsWith('//')) {
    return text;
  }

  if (
    /^(storage|images|uploads)\//i.test(text)
  ) {
    return `/${text}`;
  }

  return '';
}

function formatDate(value) {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return date.toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="hset-section-heading">
      <div className="hset-section-title">
        <span className="hset-section-icon">
          <Icon size={20} />
        </span>

        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, children, required }) {
  return (
    <label className="hset-field">
      <span className="hset-label">
        {label}
        {required && <b> *</b>}
      </span>

      {children}

      {hint && <small>{hint}</small>}
    </label>
  );
}

export default function HospitalSettings() {
  const location = useLocation();
  const navigate = useNavigate();
  const requestedSection = location.pathname.split('/')[2] || 'overview';
  const activeSection = Object.prototype.hasOwnProperty.call(SETTINGS_PAGES, requestedSection)
    ? requestedSection
    : 'overview';
  const sectionMeta = SETTINGS_PAGES[activeSection];

  useEffect(() => {
    const legacySection = LEGACY_SETTINGS_HASHES[location.hash];
    if (location.pathname === '/hospital-settings' && legacySection) {
      navigate(`/hospital-settings/${legacySection}`, { replace: true });
    }
  }, [location.hash, location.pathname, navigate]);

  useEffect(() => {
    const main = document.querySelector('.hitech-main');
    if (main && typeof main.scrollTo === 'function') main.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);
  const [form, setForm] = useState({ ...DEFAULTS });
  const [original, setOriginal] = useState({ ...DEFAULTS });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [success, setSuccess] = useState('');
  const [reload, setReload] = useState(0);

  const [hasSavedSettings, setHasSavedSettings] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  const [logoFailed, setLogoFailed] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');


  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setLoadError('');

      try {
        const response = await getHospitalSettings();

        if (!active) return;

        const settings = getSettings(response.data);
        const next = toForm(settings);

        setOriginal(next);
        setForm(next);
        setHasSavedSettings(Boolean(settings));
        setUpdatedAt(settings?.updated_at || null);
        setLogoFailed(false);
        setLogoPreviewUrl(settings?.logo_url || '');
        setLogoError('');
      } catch (error) {
        if (active) {
          setLoadError(getError(error));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [reload]);

  const changed = useMemo(
    () => FIELD_NAMES.some(
      (key) => form[key] !== original[key]
    ),
    [form, original]
  );


  async function guardSettingsNavigation(event) {
    if (!changed) return;
    if (!await requestSiteConfirm('Discard unsaved changes and open another settings page?')) {
      event.preventDefault();
      return;
    }
    setForm({ ...original });
    setSaveError('');
    setSuccess('');
  }

  const completedFields = FIELD_NAMES.filter(
    (key) => String(form[key] || '').trim()
  ).length;


  const logoUrl = logoPreviewUrl || getLogoUrl(form.logo);

  function changeField(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value
    }));

    if (key === 'logo') setLogoFailed(false);

    setSuccess('');
    setSaveError('');
  }

  async function refreshSettings() {
    if (
      changed &&
      !await requestSiteConfirm(
        'Discard your unsaved changes and reload settings?'
      )
    ) {
      return;
    }

    setSuccess('');
    setSaveError('');
    setReload((value) => value + 1);
  }

  async function discardChanges() {
    if (!changed) return;

    if (!await requestSiteConfirm('Discard unsaved changes?')) {
      return;
    }

    setForm({ ...original });
    setLogoFailed(false);
    setSaveError('');
    setSuccess('');
  }

  async function handleLogoUpload(event) {
    const file = event.target.files?.[0];

                                                 
    event.target.value = '';

    if (!file || logoUploading || saving) return;

    setLogoError('');
    setSuccess('');
    setSaveError('');

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    const maximumSize = 20 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      setLogoError(
        'Only PNG, JPG, JPEG and WebP images are supported.'
      );
      return;
    }

    if (file.size > maximumSize) {
      setLogoError(
        'Maximum file size is 20 MB.'
      );
      return;
    }

    setLogoUploading(true);

    try {
      const response = await uploadHospitalLogo(file);

      const savedPath = response.data?.logo;
      const savedUrl = response.data?.logo_url;

      if (!savedPath || !savedUrl) {
        throw new Error(
          'Server did not return the saved logo.'
        );
      }

                                                             
      setForm((current) => ({
        ...current,
        logo: savedPath
      }));

      setOriginal((current) => ({
        ...current,
        logo: savedPath
      }));


      setLogoPreviewUrl(savedUrl);
      setLogoFailed(false);

      notifyHospitalBrandingUpdated();


      setUpdatedAt(response.data.updated_at || null);

      setSuccess(
        'Hospital logo uploaded and saved successfully.'
      );
    } catch (error) {
      setLogoError(getError(error));
    } finally {
      setLogoUploading(false);
    }
  }


  async function saveSettings(event) {
    event.preventDefault();

    if (!changed || saving || logoUploading || loading || loadError) {
      return;
    }

    setSaving(true);
    setSaveError('');
    setSuccess('');

    try {
      const payload = {
        hospital_name: form.hospital_name.trim(),

        address: form.address.trim() || null,
        city: form.city.trim() || null,
        province: form.province.trim() || null,
        country: form.country.trim() || null,
        postal_code: form.postal_code.trim() || null,
        website: form.website.trim() || null,
        phone: form.phone.trim() || null,

        email: form.email.trim() || null,
        logo: form.logo.trim() || null,
        currency: form.currency.trim().toUpperCase(),
        timezone: 'Asia/Karachi',
        receipt_footer_text:
          form.receipt_footer_text.trim() || null
      };

      const response = await updateHospitalSettings(payload);
      const returned = getSettings(response.data);

      const next = returned
        ? toForm(returned)
        : toForm(payload);

      setForm(next);
      setOriginal(next);
      setHasSavedSettings(true);
      setUpdatedAt(returned?.updated_at || null);

      notifyHospitalBrandingUpdated();

      setSuccess('Hospital settings saved successfully.');

    } catch (error) {
      setSaveError(getError(error));
    } finally {
      setSaving(false);
    }
  }

  const logoPreview = (
    <div className="hset-logo-preview">
      {logoUrl && !logoFailed ? (
        <img
          src={logoUrl}
          alt="Hospital logo preview"
          onError={() => setLogoFailed(true)}
        />
      ) : (
        <span className="hset-logo-placeholder">
          <Hospital size={33} />
        </span>
      )}
    </div>
  );

  return (
    <div className="hset-page">
      <div className="hset-breadcrumb">
        <Link to="/dashboard">Dashboard</Link>
        <ChevronRight size={14} />
        {activeSection === 'overview' ? (
          <strong>Hospital Settings</strong>
        ) : (
          <>
            <Link to="/hospital-settings" onClick={guardSettingsNavigation}>Hospital Settings</Link>
            <ChevronRight size={14} />
            <strong>{sectionMeta.title}</strong>
          </>
        )}
      </div>

      <section className="hset-hero">
        <div className="hset-hero-copy">
          <span className="hset-hero-label">
            <Settings2 size={15} />
            Hospital Administration
          </span>

          <h1>{sectionMeta.title}</h1>

          <p>{sectionMeta.description}</p>

          <div className="hset-hero-actions">
            <Link to="/hospital-settings/general" onClick={guardSettingsNavigation} className="hset-primary">
              <Building2 size={17} />
              Hospital Profile
            </Link>

            <Link to="/hospital-settings/billing" onClick={guardSettingsNavigation} className="hset-outline">
              <ReceiptText size={17} />
              Receipt Settings
            </Link>
          </div>
        </div>

        <div className="hset-hero-graphic" aria-hidden="true">
          <div className="hset-building">
            <Building2 size={92} strokeWidth={1.1} />
          </div>

          <span className="hset-hero-quote">
            Better Care
            {'\n'}
            Through Stronger Systems
          </span>

          <span className="hset-hero-shield">
            <ShieldCheck size={24} />
          </span>
        </div>
      </section>

      <nav className="hset-tabs" aria-label="Settings navigation">
        <Link to="/hospital-settings" onClick={guardSettingsNavigation} className={activeSection === 'overview' ? 'is-active' : ''} aria-current={activeSection === 'overview' ? 'page' : undefined}>
          <Hospital size={16} /> Overview
        </Link>
        <Link to="/hospital-settings/general" onClick={guardSettingsNavigation} className={activeSection === 'general' ? 'is-active' : ''} aria-current={activeSection === 'general' ? 'page' : undefined}>
          <Building2 size={16} /> General
        </Link>
        <Link to="/hospital-settings/contact" onClick={guardSettingsNavigation} className={activeSection === 'contact' ? 'is-active' : ''} aria-current={activeSection === 'contact' ? 'page' : undefined}>
          <Phone size={16} /> Contact Details
        </Link>
        <Link to="/hospital-settings/billing" onClick={guardSettingsNavigation} className={activeSection === 'billing' ? 'is-active' : ''} aria-current={activeSection === 'billing' ? 'page' : undefined}>
          <ReceiptText size={16} /> Billing & Receipts
        </Link>
        <Link to="/hospital-settings/system" onClick={guardSettingsNavigation} className={activeSection === 'system' ? 'is-active' : ''} aria-current={activeSection === 'system' ? 'page' : undefined}>
          <Settings2 size={16} /> System Preferences
        </Link>
        <Link to="/hospital-settings/private-patients" onClick={guardSettingsNavigation} className={activeSection === 'private-patients' ? 'is-active' : ''} aria-current={activeSection === 'private-patients' ? 'page' : undefined}>
          <ShieldCheck size={16} /> Private Patients
        </Link>
        <Link to="/departments" onClick={guardSettingsNavigation}>
          <Building2 size={16} /> Departments
        </Link>
        <Link to="/staff" onClick={guardSettingsNavigation}>
          <UsersRound size={16} /> Users & Roles
        </Link>
      </nav>

      {loadError && (
        <div className="hset-notice hset-notice-error" role="alert">
          <AlertCircle size={19} />
          <span>
            Unable to load saved hospital settings: {loadError}
          </span>

          <button type="button" onClick={refreshSettings}>
            Retry
          </button>
        </div>
      )}

      {success && (
        <div className="hset-notice hset-notice-success" role="status">
          <CheckCircle2 size={19} />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess('')}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {saveError && (
        <div className="hset-notice hset-notice-error" role="alert">
          <AlertCircle size={19} />
          <span>{saveError}</span>
        </div>
      )}

      {activeSection === 'overview' ? (
        <div className="hset-page-grid" aria-label="Hospital settings categories">
          <Link className="hset-page-tile" to="/hospital-settings/general">
            <span className="hset-page-tile-icon"><Building2 size={26} /></span>
            <strong>General</strong><small>Hospital name, address, location and logo</small>
            <span className="hset-page-tile-action">Open settings <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/hospital-settings/contact">
            <span className="hset-page-tile-icon"><Phone size={26} /></span>
            <strong>Contact Details</strong><small>Hospital phone number and email</small>
            <span className="hset-page-tile-action">Open settings <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/hospital-settings/billing">
            <span className="hset-page-tile-icon"><ReceiptText size={26} /></span>
            <strong>Billing & Receipts</strong><small>Currency and receipt footer information</small>
            <span className="hset-page-tile-action">Open settings <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/hospital-settings/system">
            <span className="hset-page-tile-icon"><Settings2 size={26} /></span>
            <strong>System Preferences</strong><small>Timezone and operational settings</small>
            <span className="hset-page-tile-action">Open settings <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/hospital-settings/private-patients">
            <span className="hset-page-tile-icon"><ShieldCheck size={26} /></span>
            <strong>Private Patient Management</strong><small>Select and manage restricted patient visits</small>
            <span className="hset-page-tile-action">Open manager <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/departments">
            <span className="hset-page-tile-icon"><Building2 size={26} /></span>
            <strong>Departments</strong><small>Open department management</small>
            <span className="hset-page-tile-action">Open page <ChevronRight size={17} /></span>
          </Link>
          <Link className="hset-page-tile" to="/staff">
            <span className="hset-page-tile-icon"><UsersRound size={26} /></span>
            <strong>Users & Roles</strong><small>Open existing staff and role management</small>
            <span className="hset-page-tile-action">Open page <ChevronRight size={17} /></span>
          </Link>
        </div>
      ) : loading ? (
        <div className="hset-loading">
          <RefreshCw size={21} className="hset-spin" />
          Loading hospital settings...
        </div>
      ) : activeSection === 'private-patients' ? (
        <div className="hset-private-workspace"><PrivatePatientManagementPanel /></div>
      ) : !loadError ? (
        <form onSubmit={saveSettings}>
          <div className="hset-layout">
            <div className="hset-main">
              {activeSection === 'general' && (
              <section
                id="hset-general"
                className="hset-card hset-general"
              >
                <SectionHeading
                  icon={Building2}
                  title="Hospital Information"
                  description="Official identity and hospital branding"
                />

                <div className="hset-fields">
                  <Field label="Hospital Name" required>
                    <input
                      required
                      name="hospital_name"
                      maxLength={255}
                      value={form.hospital_name}
                      placeholder="Enter hospital name"
                      onChange={(event) =>
                        changeField(
                          'hospital_name',
                          event.target.value
                        )
                      }
                    />
                  </Field>

                  <Field label="Hospital Address">
                    <textarea
                      name="address"
                      rows={3}
                      value={form.address}
                      placeholder="Full hospital address"
                      onChange={(event) =>
                        changeField('address', event.target.value)
                      }
                    />
                  </Field>

                  <div className="hset-fields hset-two-cols">
                    <Field label="City">
                      <input
                        name="city"
                        maxLength={255}
                        value={form.city}
                        placeholder="Enter city"
                        onChange={(event) =>
                          changeField('city', event.target.value)
                        }
                      />
                    </Field>

                    <Field label="Province / State">
                      <input
                        name="province"
                        maxLength={255}
                        value={form.province}
                        placeholder="Enter province or state"
                        onChange={(event) =>
                          changeField('province', event.target.value)
                        }
                      />
                    </Field>

                    <Field label="Country">
                      <input
                        name="country"
                        maxLength={255}
                        value={form.country}
                        placeholder="Enter country"
                        onChange={(event) =>
                          changeField('country', event.target.value)
                        }
                      />
                    </Field>

                    <Field label="Postal Code">
                      <input
                        name="postal_code"
                        maxLength={30}
                        value={form.postal_code}
                        placeholder="Postal code"
                        onChange={(event) =>
                          changeField(
                            'postal_code',
                            event.target.value
                          )
                        }
                      />
                    </Field>
                  </div>

                  <Field
                    label="Hospital Website"
                    hint="Use the full website URL, starting with https://"
                  >
                    <input
                      type="url"
                      name="website"
                      maxLength={255}
                      value={form.website}
                      placeholder="https://example.com"
                      onChange={(event) =>
                        changeField('website', event.target.value)
                      }
                    />
                  </Field>


                  <div className="hset-subheading">
                    <ImageIcon size={17} />
                    Hospital Logo
                  </div>

                  <div className="hset-logo-area">
                    {logoPreview}


                    <div className="hset-logo-input">
                      <Field
                        label="Upload Hospital Logo"
                        hint="PNG, JPG, JPEG or WebP · Maximum 20 MB. Selecting a file uploads and saves it immediately."
                      >
                        <input
                          type="file"
                          name="hospital_logo_upload"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          className="hset-file-input"
                          disabled={
                            logoUploading ||
                            saving ||
                            !hasSavedSettings
                          }
                          onChange={handleLogoUpload}
                        />
                      </Field>

                      {!hasSavedSettings && (
                        <p className="hset-field-warning">
                          Save your hospital information first.
                        </p>
                      )}

                      {logoUploading && (
                        <div
                          className="hset-upload-progress"
                          role="status"
                        >
                          <RefreshCw
                            size={16}
                            className="hset-spin"
                          />
                          Uploading hospital logo...
                        </div>
                      )}

                      {logoError && (
                        <p
                          className="hset-upload-error"
                          role="alert"
                        >
                          <AlertCircle size={15} />
                          {logoError}
                        </p>
                      )}

                      {logoFailed && (
                        <p className="hset-field-warning">
                          Logo saved, but preview could not
                          load. Check Laravel's public storage
                          link and APP_URL.
                        </p>
                      )}

                      {form.logo && !logoFailed && (
                        <div className="hset-upload-success">
                          <CheckCircle2 size={16} />
                          Hospital logo configured
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              </section>
              )}

              {activeSection === 'contact' && (
              <section
                id="hset-contact"
                className="hset-card"
              >
                <SectionHeading
                  icon={Phone}
                  title="Contact Information"
                  description="Details used to identify and contact the hospital"
                />

                <div className="hset-fields hset-two-cols">
                  <Field label="Phone Number">
                    <input
                      type="tel"
                      name="phone"
                      maxLength={20}
                      value={form.phone}
                      placeholder="+92 ..."
                      onChange={(event) =>
                        changeField('phone', event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Email Address">
                    <input
                      type="email"
                      name="email"
                      maxLength={255}
                      value={form.email}
                      placeholder="hospital@example.com"
                      onChange={(event) =>
                        changeField('email', event.target.value)
                      }
                    />
                  </Field>
                </div>

                <div className="hset-info-note">
                  <MapPin size={17} />

                  <p>
                    City, province, country, website and postal
                    code can be added in a later database extension.
                    For now, enter the full location in Hospital Address.
                  </p>
                </div>
              </section>
              )}

              {activeSection === 'billing' && (
              <section
                id="hset-receipts"
                className="hset-card"
              >
                <SectionHeading
                  icon={ReceiptText}
                  title="Billing & Receipt Settings"
                  description="Currency details and receipt footer message"
                />

                <div className="hset-fields">
                  <Field
                    label="Currency Code"
                    hint="Changing the code here does not convert historical invoice amounts. Existing financial modules must be integrated separately."
                  >
                    <input
                      name="currency"
                      maxLength={10}
                      value={form.currency}
                      placeholder="PKR"
                      onChange={(event) =>
                        changeField('currency', event.target.value)
                      }
                    />
                  </Field>

                  <Field
                    label="Receipt Footer Text"
                    hint="Saved as hospital settings. Individual print templates need to read this field before it appears on every receipt."
                  >
                    <textarea
                      name="receipt_footer_text"
                      rows={4}
                      value={form.receipt_footer_text}
                      placeholder="Thank you for visiting our hospital."
                      onChange={(event) =>
                        changeField(
                          'receipt_footer_text',
                          event.target.value
                        )
                      }
                    />
                  </Field>
                </div>
              </section>
              )}


              {activeSection === 'system' && (
              <section
                id="hset-system"
                className="hset-card"
              >
                <SectionHeading
                  icon={Settings2}
                  title="System Preferences"
                  description="Stored hospital-level display preferences"
                />

                <div className="hset-fields hset-two-cols">

                  <Field
                    label="Hospital Timezone"
                    hint="Peshawar, Pakistan · UTC+05:00"
                  >
                    <input
                      type="text"
                      name="timezone_display"
                      value="Asia / Peshawar"
                      readOnly
                      aria-label="Hospital Timezone"
                    />
                  </Field>


                  <div className="hset-system-message">
                    <Clock3 size={21} />
                    <div>
                      <strong>Operational Settings</strong>
                      <span>
                        Working hours, appointment duration,
                        SMS and email preferences need
                        backend fields and module integration.
                      </span>
                    </div>
                  </div>
                </div>
              </section>
              )}

            </div>

            <aside className="hset-sidebar">
              <section className="hset-card">
                <SectionHeading
                  icon={Globe2}
                  title="Hospital Branding Preview"
                  description="Preview of the information entered on this page"
                />

                <div className="hset-preview">
                  <div className="hset-preview-top">
                    {logoPreview}

                    <div>
                      <strong>
                        {form.hospital_name.trim() ||
                          'Hospital Name'}
                      </strong>
                      <span>Hospital Information</span>
                    </div>
                  </div>

                  <div className="hset-preview-row">
                    <MapPin size={16} />
                    <span>
                      {form.address.trim() || 'Address not provided'}
                    </span>
                  </div>

                  {(form.city ||
                    form.province ||
                    form.country ||
                    form.postal_code) && (
                    <div className="hset-preview-row">
                      <MapPin size={16} />
                      <span>
                        {[
                          form.city,
                          form.province,
                          form.country,
                          form.postal_code
                        ].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}

                  {form.website && (
                    <div className="hset-preview-row">
                      <Globe2 size={16} />
                      <span>{form.website}</span>
                    </div>
                  )}


                  <div className="hset-preview-row">
                    <Phone size={16} />
                    <span>
                      {form.phone.trim() || 'Phone not provided'}
                    </span>
                  </div>

                  <div className="hset-preview-row">
                    <Mail size={16} />
                    <span>
                      {form.email.trim() || 'Email not provided'}
                    </span>
                  </div>

                  <div className="hset-preview-footer">
                    <span>Receipt message preview</span>

                    <p>
                      {form.receipt_footer_text.trim() ||
                        'No receipt footer text configured.'}
                    </p>
                  </div>
                </div>


              </section>

              <section className="hset-card">
                <SectionHeading
                  icon={ActivityIcon}
                  title="Quick Actions"
                  description="Open existing management modules"
                />

                <div className="hset-quick-actions">
                  <Link to="/departments">
                    <Building2 size={18} />
                    Manage Departments
                    <ChevronRight size={16} />
                  </Link>

                  <Link to="/staff">
                    <UsersRound size={18} />
                    Manage Staff & Roles
                    <ChevronRight size={16} />
                  </Link>

                  <Link to="/invoices">
                    <CreditCard size={18} />
                    View Invoices
                    <ChevronRight size={16} />
                  </Link>

                  <Link to="/medicines">
                    <FileText size={18} />
                    Medicine Inventory
                    <ChevronRight size={16} />
                  </Link>
                </div>
              </section>

              <section className="hset-card">
                <SectionHeading
                  icon={ShieldCheck}
                  title="Configuration Overview"
                  description="Current settings record"
                />

                <div className="hset-config">
                  <div>
                    <span>Fields Completed</span>
                    <strong>{completedFields} / {FIELD_NAMES.length}</strong>
                  </div>

                  <div>
                    <span>Record Status</span>
                    <strong>
                      {hasSavedSettings
                        ? 'Configured'
                        : 'Not saved yet'}
                    </strong>
                  </div>

                  <div>
                    <span>Current Currency</span>
                    <strong>{form.currency || 'Not set'}</strong>
                  </div>

                  <div>
                    <span>Last Updated</span>
                    <strong>{formatDate(updatedAt)}</strong>
                  </div>
                </div>

                <p className="hset-config-help">
                  No live database, backup or license status
                  is claimed here.
                </p>
              </section>
            </aside>
          </div>

          {activeSection !== 'system' && (
          <div className="hset-savebar">
            <div className="hset-save-status">
              {changed ? (
                <>
                  <AlertCircle size={18} />
                  Unsaved changes
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  No pending changes
                </>
              )}
            </div>

            <div className="hset-save-actions">
              <button
                type="button"
                className="hset-outline"
                onClick={refreshSettings}
                disabled={saving}
              >
                <RefreshCw size={16} />
                Reload
              </button>

              <button
                type="button"
                className="hset-outline"
                onClick={discardChanges}
                disabled={saving || !changed}
              >
                <RotateCcw size={16} />
                Discard
              </button>

              <button
                type="submit"
                className="hset-primary"
                disabled={!changed || saving || logoUploading}
              >
                {saving ? (
                  <RefreshCw
                    size={17}
                    className="hset-spin"
                  />
                ) : (
                  <Save size={17} />
                )}

                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
          )}
        </form>
      ) : null}
    </div>
  );
}

function ActivityIcon(props) {
  return <Settings2 {...props} />;
}
