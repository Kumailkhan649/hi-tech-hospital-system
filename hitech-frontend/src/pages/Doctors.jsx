import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';

import {
  ArrowRight,
  BadgeCheck,
  BriefcaseMedical,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Grid2X2,
  List,
  Mail,
  MoreHorizontal,
  ImagePlus,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';

import FormModal from '../components/FormModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import DoctorScheduleModal from '../components/DoctorScheduleModal.jsx';

import {
  getDoctors,
  createDoctor,
  updateDoctor,
  getDoctorPhoto,
  getDoctorPhotoData,
  uploadDoctorPhoto,
  removeDoctorPhoto,
  suspendDoctor,
} from '../api/doctors.js';

import { getDoctorSchedules } from '../api/doctorSchedules.js';
import { getAppointments } from '../api/appointments.js';

import './doctors-step12.css';

                                           
            
                                           

const EMPTY_DOCTOR = {
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
  phone: '',
  qualification: '',
  specialization: '',
  license_number: '',
  experience_years: '',
  consultation_fee: '',
  biography: '',
};

const EDIT_KEYS = [
  'qualification',
  'specialization',
  'license_number',
  'experience_years',
  'consultation_fee',
  'biography',
];

const DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const PAGE_SIZE = 8;

                                           
          
                                           

function apiMessage(error) {
  const errors = error?.response?.data?.errors;

  return (
    (errors &&
      Object.values(errors)
        .flat()
        .filter(Boolean)
        .join(' · ')) ||
    error?.response?.data?.message ||
    error?.message ||
    'The request failed.'
  );
}

function doctorName(doctor) {
  return (
    doctor?.user?.name ||
    `Doctor #${doctor?.id ?? '—'}`
  );
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function money(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return 'Not set';
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return 'Not set';
  }

  return `PKR ${amount.toLocaleString('en-PK', {
    maximumFractionDigits: 2,
  })}`;
}

function dateToday() {
  const fields = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const part = (type) =>
    fields.find((item) => item.type === type)?.value || '';

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function displayDate(date) {
  if (!date) return '';

  const [year, month, day] = date
    .split('-')
    .map(Number);

  return new Date(
    year,
    month - 1,
    day
  ).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function imageUrl(doctor) {
  const path = doctor?.user?.profile_picture;

  return (
    typeof path === 'string' &&
    /^(https?:\/\/|\/)/i.test(path)
  )
    ? path
    : '';
}

                                           
                
                                           

// HITECH_DOCTOR_PHOTO_V1: protected blob URLs for privately stored portraits.
// HITECH_PHOTO_PENCIL_CANVAS_V3: Draw authorized portrait on canvas (no blob:/data: image URL).
function DoctorAvatar({ doctor, large = false }) {
  const canvasRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const path = doctor?.user?.profile_picture || '';
  const doctorId = doctor?.id;
  const managed = typeof path === 'string' &&
    /^doctor-photos\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(path);
  const legacy = !managed ? imageUrl(doctor) : '';

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setFailed(false);
    const canvas = canvasRef.current;
    if (!managed || !doctorId || !canvas) {
      return () => { active = false; };
    }

    async function renderPortrait() {
      let bitmap = null;
      try {
        // JSON is reliable even if a proxy or server corrupts binary image responses.
        const response = await getDoctorPhotoData(doctorId);
        const source = response?.data?.data_url;
        if (typeof source !== 'string' ||
            !/^data:image\/(jpeg|png|webp);base64,/i.test(source)) {
          throw new Error('Authenticated photo response is invalid.');
        }
        const cut = source.indexOf(',');
        const mime = source.slice(5, cut).replace(';base64', '');
        const bytes = atob(source.slice(cut + 1));
        const binary = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i += 1) binary[i] = bytes.charCodeAt(i);
        bitmap = await createImageBitmap(new Blob([binary], { type: mime }));
        if (!active) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Canvas unavailable.');
        const w = canvas.width, h = canvas.height;
        const crop = Math.min(bitmap.width, bitmap.height);
        const sx = (bitmap.width - crop) / 2, sy = (bitmap.height - crop) / 2;
        ctx.fillStyle = '#f1f7ff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bitmap, sx, sy, crop, crop, 0, 0, w, h);
        if (active) setLoaded(true);
      } catch (err) {
        if (active) {
          console.error('Doctor avatar photo loading failed:', err);
          setFailed(true);
        }
      } finally {
        bitmap?.close?.();
      }
    }
    renderPortrait();
    return () => { active = false; };
  }, [doctorId, managed, path]);

  return (
    <div className={`htd-avatar ${large ? 'htd-avatar-large' : ''}`}>
      {managed ? (
        <>
          <canvas ref={canvasRef} width="192" height="192"
            role="img" aria-label={`Photo of ${doctorName(doctor)}`} />
          {!loaded && <span className="htd-avatar-initials" aria-hidden="true" />}
        </>
      ) : legacy ? (
        <img src={legacy} alt={doctorName(doctor)}
          onError={(event) => { event.currentTarget.style.display = 'none'; }} />
      ) : (
        <span aria-hidden="true">{initials(doctorName(doctor))}</span>
      )}
    </div>
  );
}


function DoctorPhotoFilePreview({ file }) {
  const previewRef = useRef(null);
  useEffect(() => {
    let live = true;
    let bitmap;
    async function render() {
      try {
        bitmap = await createImageBitmap(file);
        if (!live || !previewRef.current) return;
        const ctx = previewRef.current.getContext('2d');
        if (!ctx) return;
        const side = Math.min(bitmap.width, bitmap.height);
        ctx.drawImage(bitmap, (bitmap.width - side) / 2,
          (bitmap.height - side) / 2, side, side, 0, 0, 240, 240);
      } catch (error) {
        console.error('Photo preview failed:', error);
      } finally {
        bitmap?.close?.();
      }
    }
    render();
    return () => { live = false; };
  }, [file]);
  return <canvas ref={previewRef} width="240" height="240"
    role="img" aria-label="Selected doctor profile photo preview" />;
}

function SchedulePreview({
  doctorId,
  version,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;

    setLoading(true);
    setFailed(false);

    getDoctorSchedules(doctorId)
      .then((response) => {
        if (!live) return;

        setItems(
          Array.isArray(response?.data?.schedules)
            ? response.data.schedules
            : []
        );
      })
      .catch(() => {
        if (live) setFailed(true);
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [doctorId, version]);

  const active = items
    .filter((item) => item.is_active !== false)
    .sort(
      (a, b) =>
        DAYS.indexOf(a.day) -
        DAYS.indexOf(b.day)
    );

  const first = active[0];

  const detail = loading
    ? 'Loading working hours…'
    : failed
      ? 'Working hours unavailable'
      : !first
        ? 'Working hours not set'
        : `${
            String(first.day)
              .slice(0, 3)
              .replace(/^./, (s) => s.toUpperCase())
          } · ${
            String(first.start_time).slice(0, 5)
          }–${
            String(first.end_time).slice(0, 5)
          }`;

  return (
    <div
      className="htd-schedule-preview"
      title="First saved active schedule day"
    >
      <Clock3 size={15} />

      <span>{detail}</span>

      {active.length > 1 && (
        <small>
          +{active.length - 1} days
        </small>
      )}
    </div>
  );
}

                                           
              
                                           

// Normalize arbitrary portrait dimensions into a small square JPEG.
async function makeDoctorPhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (!side || !Number.isFinite(side)) throw new Error('Invalid image dimensions.');
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 640, 640);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2,
      side, side, 0, 0, 640, 640);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error('Unable to process the image.');
    return new File([blob], 'doctor-profile.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

function DoctorCard({
  doctor,
  mode,
  version,
  canManage,
  onView,
  onEdit,
  onSchedule,
  onSuspend,
  canEditPhoto,
  onChoosePhoto,
  photoBusy,
}) {
  const reduced = useReducedMotion();
  const active =
    doctor?.user?.status === 'active';

  const suspended =
    doctor?.user?.status === 'suspended';

  return (
    <motion.article
      className={`htd-doctor-card ${
        mode === 'list'
          ? 'htd-list-card'
          : ''
      }`}
      whileHover={
        reduced
          ? undefined
          : { y: -3 }
      }
      transition={{
        duration: 0.16,
      }}
    >
      <div className="htd-card-top">
        <div className="htd-avatar-edit-wrap">
          <DoctorAvatar doctor={doctor} />
          {canEditPhoto && (
            <button type="button" className="htd-avatar-pencil"
              aria-label={`Edit photo for ${doctorName(doctor)}`}
              title="Edit profile photo"
              disabled={photoBusy}
              onClick={() => onChoosePhoto(doctor)}>
              <Pencil size={13} />
            </button>
          )}
        </div>

        <span
          className={`htd-status ${
            active ? 'is-active' : suspended ? 'is-suspended' : 'is-other'
          }`}
        >
          {active ? 'Active' : suspended ? 'Suspended' : doctor?.user?.status || 'Unknown'}
        </span>
      </div>

      <div className="htd-card-main">
        <h3>
          {doctorName(doctor)}
        </h3>

        <p className="htd-specialization">
          {doctor.specialization ||
            'Specialization not set'}
        </p>

        <p className="htd-qualification">
          {doctor.qualification ||
            'Qualification not added'}
        </p>

        <div className="htd-meta-row">
          <span>
            <BriefcaseMedical size={14} />

            {doctor.experience_years != null &&
            doctor.experience_years !== ''
              ? `${doctor.experience_years} years experience`
              : 'Experience not set'}
          </span>

          <span>
            <BadgeCheck size={14} />
            {money(doctor.consultation_fee)}
          </span>
        </div>

        <SchedulePreview
          doctorId={doctor.id}
          version={version}
        />
      </div>

      <div className="htd-card-actions">
        <button
          type="button"
          className="htd-soft-button"
          onClick={() => onView(doctor)}
        >
          <Eye size={15} />
          View Profile
        </button>

        <button
          type="button"
          className="htd-blue-button"
          onClick={() => onSchedule(doctor)}
        >
          <CalendarClock size={15} />
          Schedule
        </button>
      </div>

      {canManage && (
        <div className="htd-card-manage">
          <button
            type="button"
            title="Edit doctor profile"
            onClick={() => onEdit(doctor)}
          >
            <Pencil size={15} />
            Edit
          </button>

          {!suspended && (
            <button
              type="button"
              className="htd-suspend-link"
              onClick={() =>
                onSuspend(doctor)
              }
            >
              <Trash2 size={15} />
              Suspend
            </button>
          )}
        </div>
      )}
    </motion.article>
  );
}

                                           
                            
                                           

function ProfileModal({
  doctor,
  canManage,
  onClose,
  onEdit,
  onSchedule,
}) {
  useEffect(() => {
    const escape = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener(
      'keydown',
      escape
    );

    return () =>
      document.removeEventListener(
        'keydown',
        escape
      );
  }, [onClose]);

  return createPortal(
    <div
      className="htd-profile-overlay"
      onMouseDown={(event) => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="htd-profile-title"
        className="htd-profile-dialog"
      >
        <header className="htd-profile-head">
          <DoctorAvatar
            doctor={doctor}
            large
          />

          <div>
            <h2 id="htd-profile-title">
              {doctorName(doctor)}
            </h2>

            <p>
              {doctor.specialization ||
                'Specialization not set'}
            </p>
          </div>

          <button
            type="button"
            className="htd-icon-button"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        <div className="htd-profile-body">
          <div>
            <Stethoscope size={17} />
            <span>Qualification</span>
            <strong>
              {doctor.qualification ||
                'Not provided'}
            </strong>
          </div>

          <div>
            <BriefcaseMedical size={17} />
            <span>Experience</span>
            <strong>
              {doctor.experience_years == null
                ? 'Not provided'
                : `${doctor.experience_years} years`}
            </strong>
          </div>

          <div>
            <BadgeCheck size={17} />
            <span>Consultation fee</span>
            <strong>
              {money(doctor.consultation_fee)}
            </strong>
          </div>

          <div>
            <ShieldCheck size={17} />
            <span>License</span>
            <strong>
              {doctor.license_number ||
                'Not provided'}
            </strong>
          </div>

          <div>
            <Mail size={17} />
            <span>Email</span>
            <strong>
              {doctor.user?.email ||
                'Not provided'}
            </strong>
          </div>

          <div>
            <Phone size={17} />
            <span>Phone</span>
            <strong>
              {doctor.user?.phone ||
                'Not provided'}
            </strong>
          </div>

          <div className="htd-profile-wide">
            <Stethoscope size={17} />
            <span>Biography</span>
            <strong>
              {doctor.biography ||
                'No biography added yet.'}
            </strong>
          </div>
        </div>

        <footer className="htd-profile-footer">
          {canManage && (
            <button
              type="button"
              className="htd-soft-button"
              onClick={() => {
                onClose();
                onEdit(doctor);
              }}
            >
              <Pencil size={16} />
              Edit Profile
            </button>
          )}

          <button
            type="button"
            className="htd-blue-button"
            onClick={() => {
              onClose();
              onSchedule(doctor);
            }}
          >
            <CalendarClock size={16} />
            Manage Schedule
          </button>
        </footer>
      </section>
    </div>,
    document.body
  );
}

                                           
                                   
                                           

function DoctorFormFields({
  form,
  onChange,
  editing,
}) {
  const field = (name) => ({
    name,
    value: form[name] ?? '',
    onChange,
  });

  return (
    <div className="htd-form-grid">
      {!editing && (
        <>
          <label>
            Full Name *

            <input
              className="form-control"
              required
              maxLength={255}
              {...field('name')}
            />
          </label>

          <label>
            Email *

            <input
              className="form-control"
              type="email"
              required
              {...field('email')}
            />
          </label>

          <label>
            Password *

            <input
              className="form-control"
              type="password"
              minLength={8}
              required
              {...field('password')}
            />
          </label>

          <label>
            Confirm Password *

            <input
              className="form-control"
              type="password"
              minLength={8}
              required
              {...field(
                'password_confirmation'
              )}
            />
          </label>

          <label>
            Phone

            <input
              className="form-control"
              maxLength={20}
              {...field('phone')}
            />
          </label>
        </>
      )}

      <label>
        Qualification

        <input
          className="form-control"
          {...field('qualification')}
          placeholder="e.g. MBBS"
        />
      </label>

      <label>
        Specialization

        <input
          className="form-control"
          {...field('specialization')}
          placeholder="e.g. Cardiologist"
        />
      </label>

      <label>
        License Number

        <input
          className="form-control"
          {...field('license_number')}
        />
      </label>

      <label>
        Experience (Years)

        <input
          className="form-control"
          min="0"
          step="1"
          type="number"
          {...field('experience_years')}
        />
      </label>

      <label>
        Consultation Fee (PKR)

        <input
          className="form-control"
          min="0"
          step="0.01"
          type="number"
          {...field('consultation_fee')}
        />
      </label>

      <label className="htd-form-wide">
        Biography

        <textarea
          className="form-control"
          rows="3"
          {...field('biography')}
          placeholder="Professional background and clinical expertise"
        />
      </label>
    </div>
  );
}

                                           
                    
                                           

export default function Doctors() {
  const { user } = useAuth();

  const role =
    typeof user?.role === 'object'
      ? user.role?.slug
      : user?.role;

const canCreate =
  role === 'super-admin' ||
  role === 'admin';

const canManage =
  role === 'super-admin' ||
  role === 'admin' ||
  role === 'manager';

  const reduced = useReducedMotion();

  // HITECH_DOCTOR_PHOTO_V1: source doctor photo editor.
  const photoInputRef = useRef(null);
  const [photoTarget, setPhotoTarget] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoRemovalTarget, setPhotoRemovalTarget] = useState(null);

  const [doctors, setDoctors] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState('');

  const [notice, setNotice] =
    useState('');

  const [reloadCount, setReloadCount] =
    useState(0);

  const [scheduleVersion, setScheduleVersion] =
    useState(0);

               

  const [search, setSearch] =
    useState('');

  const [specialty, setSpecialty] =
    useState('');

  const [status, setStatus] =
    useState('');

  const [sort, setSort] =
    useState('name');

  const [view, setView] =
    useState('grid');

  const [page, setPage] =
    useState(1);

              

  const [addOpen, setAddOpen] =
    useState(false);

  const [addForm, setAddForm] =
    useState(EMPTY_DOCTOR);

  const [editing, setEditing] =
    useState(null);

  const [editForm, setEditForm] =
    useState({});

  const [saveError, setSaveError] =
    useState('');

  const [saving, setSaving] =
    useState(false);

  const [suspending, setSuspending] =
    useState(null);

  const [suspendBusy, setSuspendBusy] =
    useState(false);

  const [scheduling, setScheduling] =
    useState(null);

  const [profile, setProfile] =
    useState(null);

                        

  const [todayAppointments, setTodayAppointments] =
    useState([]);

  const [todayTotal, setTodayTotal] =
    useState(null);

  const [todayError, setTodayError] =
    useState('');

  const [todayLoading, setTodayLoading] =
    useState(true);

  const today = useMemo(
    dateToday,
    []
  );

  const reload = useCallback(
    () =>
      setReloadCount(
        (number) => number + 1
      ),
    []
  );

                                          
                  
                                          

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError('');

    getDoctors()
      .then((response) => {
        if (!live) return;

        setDoctors(
          Array.isArray(
            response?.data?.doctors
          )
            ? response.data.doctors
            : []
        );
      })
      .catch((err) => {
        if (live) {
          setError(apiMessage(err));
        }
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [reloadCount]);

                                          
                              
                                          

  useEffect(() => {
    let live = true;

    setTodayLoading(true);
    setTodayError('');

    getAppointments({
      page: 1,
      date: today,
    })
      .then((response) => {
        if (!live) return;

        setTodayAppointments(
          Array.isArray(
            response?.data?.data
          )
            ? response.data.data
            : []
        );

        setTodayTotal(
          response?.data?.meta?.total ??
            null
        );
      })
      .catch((err) => {
        if (live) {
          setTodayError(
            apiMessage(err)
          );
        }
      })
      .finally(() => {
        if (live) {
          setTodayLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [today, reloadCount]);

                                          
                    
                                          

  const specialties = useMemo(() => {
    return [
      ...new Set(
        doctors
          .map(
            (doctor) =>
              String(
                doctor.specialization || ''
              ).trim()
          )
          .filter(Boolean)
      ),
    ].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [doctors]);

                                          
                    
                                          

  const stats = useMemo(
    () => [
      {
        label: 'Total Doctors',
        value: doctors.length,
        icon: Users,
        tone: 'blue',
      },
      {
        label: 'Active Doctors',
        value: doctors.filter(
          (doctor) =>
            doctor.user?.status === 'active'
        ).length,
        icon: CheckCircle2,
        tone: 'green',
      },
      {
        label: 'Suspended',
        value: doctors.filter(
          (doctor) =>
            doctor.user?.status ===
            'suspended'
        ).length,
        icon: ShieldCheck,
        tone: 'orange',
      },
      {
        label: 'Specializations',
        value: specialties.length,
        icon: Stethoscope,
        tone: 'purple',
      },
    ],
    [doctors, specialties]
  );

                                          
                          
                                          

  const filtered = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    const results = doctors.filter(
      (doctor) => {
        const text = [
          doctorName(doctor),
          doctor.specialization,
          doctor.qualification,
          doctor.user?.email,
          doctor.user?.phone,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return (
          (!query ||
            text.includes(query)) &&
          (!specialty ||
            String(
              doctor.specialization || ''
            ).trim() === specialty) &&
          (!status ||
            doctor.user?.status === status)
        );
      }
    );

    results.sort((a, b) => {
      if (sort === 'fee-asc') {
        return (
          Number(a.consultation_fee || 0) -
          Number(b.consultation_fee || 0)
        );
      }

      if (sort === 'fee-desc') {
        return (
          Number(b.consultation_fee || 0) -
          Number(a.consultation_fee || 0)
        );
      }

      if (sort === 'experience') {
        return (
          Number(b.experience_years || 0) -
          Number(a.experience_years || 0)
        );
      }

      return doctorName(a).localeCompare(
        doctorName(b)
      );
    });

    return results;
  }, [
    doctors,
    search,
    specialty,
    status,
    sort,
  ]);

  const pageCount = Math.max(
    1,
    Math.ceil(
      filtered.length / PAGE_SIZE
    )
  );

  const shown = filtered.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const specialtyCounts = useMemo(
    () =>
      specialties
        .map((name) => ({
          name,
          count: doctors.filter(
            (doctor) =>
              String(
                doctor.specialization || ''
              ).trim() === name
          ).length,
        }))
        .sort(
          (a, b) =>
            b.count - a.count ||
            a.name.localeCompare(b.name)
        ),
    [doctors, specialties]
  );

  function resetFilters() {
    setSearch('');
    setSpecialty('');
    setStatus('');
    setSort('name');
    setPage(1);
  }

                                          
                
                                          

  function chooseDoctorPhoto(doctor) {
    setPhotoTarget(doctor);
    setPhotoFile(null);
    setPhotoError('');
    setPhotoPreview('');
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  function onDoctorPhotoFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setPhotoError('Original photo must be 25 MB or smaller. Any aspect ratio is supported.');
      return;
    }
    setPhotoError('');
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.onerror = () => setPhotoError('Unable to preview this photo.');
    reader.readAsDataURL(file);
  }

  function refreshDoctorPhoto(updated) {
    if (!updated?.id) return;
    setDoctors((list) => list.map((row) => row.id === updated.id ? updated : row));
    setProfile((old) => old?.id === updated.id ? updated : old);
    reload();
  }

  async function submitDoctorPhoto(event) {
    event.preventDefault();
    if (!photoTarget || !photoFile || photoBusy) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const normalized = await makeDoctorPhoto(photoFile);
      const result = await uploadDoctorPhoto(photoTarget.id, normalized);
      refreshDoctorPhoto(result.data?.doctor);
      setNotice('Doctor profile photo updated successfully.');
      setPhotoTarget(null);
      setPhotoFile(null);
      setPhotoPreview('');
    } catch (err) {
      setPhotoError(apiMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function confirmRemoveDoctorPhoto() {
    if (!photoRemovalTarget || photoBusy) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const result = await removeDoctorPhoto(photoRemovalTarget.id);
      refreshDoctorPhoto(result.data?.doctor);
      setNotice('Doctor profile photo removed.');
      setPhotoRemovalTarget(null);
      setPhotoTarget(null);
      setPhotoFile(null);
      setPhotoPreview('');
    } catch (err) {
      setPhotoError(apiMessage(err));
      setError(apiMessage(err));
      setPhotoRemovalTarget(null);
    } finally {
      setPhotoBusy(false);
    }
  }

  function openEdit(doctor) {
    if (!canManage) return;

    setEditing(doctor);
    setSaveError('');

    setEditForm(
      Object.fromEntries(
        EDIT_KEYS.map((key) => [
          key,
          doctor[key] ?? '',
        ])
      )
    );
  }

  function changeAdd(event) {
    setAddForm((previous) => ({
      ...previous,
      [event.target.name]:
        event.target.value,
    }));
  }

  function changeEdit(event) {
    setEditForm((previous) => ({
      ...previous,
      [event.target.name]:
        event.target.value,
    }));
  }

                                          
                  
                                          

  async function submitAdd(event) {
    event.preventDefault();

    if (!canCreate || saving) return;

    setSaveError('');

    if (
      addForm.password !==
      addForm.password_confirmation
    ) {
      setSaveError(
        'Password and confirmation must match.'
      );

      return;
    }

    setSaving(true);

    try {
      await createDoctor(addForm);

      setAddOpen(false);
      setAddForm(EMPTY_DOCTOR);

      setNotice(
        'Doctor added successfully.'
      );

      reload();
    } catch (err) {
      setSaveError(apiMessage(err));
    } finally {
      setSaving(false);
    }
  }

                                          
                  
                                          

  async function submitEdit(event) {
    event.preventDefault();

    if (
      !canManage ||
      !editing ||
      saving
    ) {
      return;
    }

    setSaveError('');
    setSaving(true);

    try {
      await updateDoctor(
        editing.id,
        {
          ...editForm,

          experience_years:
            editForm.experience_years === ''
              ? null
              : Number(
                  editForm.experience_years
                ),

          consultation_fee:
            editForm.consultation_fee === ''
              ? null
              : Number(
                  editForm.consultation_fee
                ),
        }
      );

      setEditing(null);

      setNotice(
        'Doctor profile updated.'
      );

      reload();
    } catch (err) {
      setSaveError(
        apiMessage(err)
      );
    } finally {
      setSaving(false);
    }
  }

                                          
                   
                                          

  async function confirmSuspend() {
    if (
      !canManage ||
      !suspending ||
      suspendBusy
    ) {
      return;
    }

    setSuspendBusy(true);

    try {
      await suspendDoctor(
        suspending.id
      );

      setSuspending(null);

      setNotice(
        'Doctor account suspended.'
      );

      reload();
    } catch (err) {
      setError(apiMessage(err));
      setSuspending(null);
    } finally {
      setSuspendBusy(false);
    }
  }

                                          
        
                                          

  return (
    <div className="htd-page">

      {          }

      <section className="htd-hero">
        <nav className="htd-breadcrumb">
          <Link to="/dashboard">
            Dashboard
          </Link>

          <ChevronRight size={15} />

          <strong>Doctors</strong>
        </nav>

        <div className="htd-hero-content">
          <div>
            <h1>Doctors</h1>

            <p>
              Manage doctor profiles,
              specialties, schedules
              and availability.
            </p>
          </div>




          {canCreate && (
            <button
              className="htd-blue-button htd-add-top"
              type="button"
              onClick={() => {
                setSaveError('');
                setAddOpen(true);
              }}
            >
              <Plus size={17} />
              Add Doctor
            </button>
          )}
        </div>
      </section>

      {                }

      <section
        className="htd-stats"
        aria-label="Real doctor statistics"
      >
        {stats.map(
          ({
            label,
            value,
            icon: Icon,
            tone,
          }) => (
            <motion.article
              key={label}
              className={`htd-stat htd-tone-${tone}`}
              whileHover={
                reduced
                  ? undefined
                  : { y: -3 }
              }
            >
              <span className="htd-stat-icon">
                <Icon size={24} />
              </span>

              <div>
                <small>{label}</small>

                <strong>
                  {loading ? '—' : value}
                </strong>

                <span className="htd-stat-caption">
                  Current doctor records
                </span>
              </div>

              <span
                className="htd-stat-bars"
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
              </span>
            </motion.article>
          )
        )}
      </section>

      {                      }

      <div className="htd-toolbar">
        <label className="htd-search">
          <Search size={17} />

          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(
                event.target.value
              );

              setPage(1);
            }}
            placeholder="Search doctors, specialties or email..."
            aria-label="Search doctors"
          />
        </label>

        <select
          aria-label="Specialization"
          value={specialty}
          onChange={(event) => {
            setSpecialty(
              event.target.value
            );

            setPage(1);
          }}
        >
          <option value="">
            All Specializations
          </option>

          {specialties.map((item) => (
            <option
              key={item}
              value={item}
            >
              {item}
            </option>
          ))}
        </select>

        <select
          aria-label="Doctor status"
          value={status}
          onChange={(event) => {
            setStatus(
              event.target.value
            );

            setPage(1);
          }}
        >
          <option value="">
            All Statuses
          </option>

          <option value="active">
            Active
          </option>

          <option value="suspended">
            Suspended
          </option>
        </select>

        <select
          aria-label="Sort doctors"
          value={sort}
          onChange={(event) => {
            setSort(
              event.target.value
            );

            setPage(1);
          }}
        >
          <option value="name">
            Name A–Z
          </option>

          <option value="experience">
            Experience
          </option>

          <option value="fee-asc">
            Fee: Low to High
          </option>

          <option value="fee-desc">
            Fee: High to Low
          </option>
        </select>

        <button
          type="button"
          className="htd-reset"
          onClick={resetFilters}
        >
          <SlidersHorizontal size={15} />
          Reset
        </button>

        <div className="htd-view-switch">
          <button
            type="button"
            title="Grid View"
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            className={
              view === 'grid'
                ? 'active'
                : ''
            }
            onClick={() =>
              setView('grid')
            }
          >
            <Grid2X2 size={17} />
          </button>

          <button
            type="button"
            title="List View"
            aria-label="List view"
            aria-pressed={view === 'list'}
            className={
              view === 'list'
                ? 'active'
                : ''
            }
            onClick={() =>
              setView('list')
            }
          >
            <List size={17} />
          </button>
        </div>
      </div>

      {              }

      {notice && (
        <div
          className="htd-notice"
          role="status"
        >
          <CheckCircle2 size={17} />

          {notice}

          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() =>
              setNotice('')
            }
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div
          className="htd-error"
          role="alert"
        >
          {error}

          <button
            type="button"
            onClick={reload}
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {                  }

      <div className="htd-main-grid">
        <div className="htd-results">
          <div className="htd-results-caption">
            <strong>
              {loading
                ? 'Loading doctors…'
                : `${filtered.length} doctors`}
            </strong>

            <button
              type="button"
              onClick={reload}
              disabled={loading}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="htd-blank">
              Loading doctor records…
            </div>
          ) : !filtered.length ? (
            <div className="htd-blank">
              No matching doctors found.
              Try resetting the filters.
            </div>
          ) : (
            <div
              className={`htd-doctor-grid ${
                view === 'list'
                  ? 'is-list'
                  : ''
              }`}
            >
              {shown.map((doctor) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  mode={view}
                  canManage={canManage}
                  canEditPhoto={canManage || (role === 'doctor' && Number(user?.id) === Number(doctor.user_id))}
                  onChoosePhoto={chooseDoctorPhoto}
                  photoBusy={photoBusy}
                  version={scheduleVersion}
                  onView={setProfile}
                  onEdit={openEdit}
                  onSchedule={setScheduling}
                  onSuspend={setSuspending}
                />
              ))}
            </div>
          )}

          {                }

          {!loading &&
            filtered.length > PAGE_SIZE && (
              <div className="htd-pagination">
                <span>
                  Showing{' '}
                  {(page - 1) * PAGE_SIZE + 1}
                  –
                  {Math.min(
                    page * PAGE_SIZE,
                    filtered.length
                  )}{' '}
                  of {filtered.length}
                </span>

                <div>
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() =>
                      setPage((p) =>
                        Math.max(
                          1,
                          p - 1
                        )
                      )
                    }
                  >
                    <ChevronLeft size={17} />
                  </button>

                  <span>
                    Page {page} / {pageCount}
                  </span>

                  <button
                    type="button"
                    disabled={
                      page >= pageCount
                    }
                    onClick={() =>
                      setPage((p) =>
                        Math.min(
                          pageCount,
                          p + 1
                        )
                      )
                    }
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
        </div>

        {                   }

        <aside className="htd-aside">

          {                     }

          <section className="htd-side-card">
            <div className="htd-side-head">
              <h2>
                Doctors by Specialty
              </h2>

              <button
                type="button"
                onClick={() => {
                  setSpecialty('');
                  setPage(1);
                }}
              >
                View All
              </button>
            </div>

            {loading ? (
              <p className="htd-side-empty">
                Loading…
              </p>
            ) : specialtyCounts.length ? (
              specialtyCounts
                .slice(0, 8)
                .map((item, index) => (
                  <button
                    className="htd-specialty-row"
                    type="button"
                    key={item.name}
                    onClick={() => {
                      setSpecialty(
                        item.name
                      );

                      setPage(1);
                    }}
                  >
                    <span
                      className={`htd-specialty-icon tone-${
                        index % 4
                      }`}
                    >
                      <Stethoscope size={14} />
                    </span>

                    <span>
                      {item.name}
                    </span>

                    <strong>
                      {item.count}
                    </strong>
                  </button>
                ))
            ) : (
              <p className="htd-side-empty">
                Specializations have
                not been added yet.
              </p>
            )}
          </section>

          {                        }

          <section className="htd-side-card">
            <div className="htd-side-head">
              <div>
                <h2>
                  Today's Appointments
                </h2>

                <small>
                  {displayDate(today)}
                </small>
              </div>

              <Link to="/appointments">
                View All
                <ArrowRight size={14} />
              </Link>
            </div>

            {todayLoading ? (
              <p className="htd-side-empty">
                Loading today's bookings…
              </p>
            ) : todayError ? (
              <p className="htd-side-empty">
                {todayError}
              </p>
            ) : todayAppointments.length ? (
              <div className="htd-today-list">
                {todayAppointments
                  .slice(0, 6)
                  .map((item) => (
                    <div
                      className="htd-today-item"
                      key={item.id}
                    >
                      <span className="htd-today-time">
                        {item.appointment_time ||
                          '—'}
                      </span>

                      <span className="htd-today-dot" />

                      <div>
                        <strong>
                          {item.doctor?.name ||
                            'Doctor not assigned'}
                        </strong>

                        <small>
                          {item.patient?.full_name ||
                            `Appointment #${item.id}`}

                          {' · '}

                          {item.status?.replace(
                            '_',
                            ' '
                          ) || '—'}
                        </small>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="htd-side-empty">
                No appointments booked
                for today.
              </p>
            )}

            {todayTotal != null &&
              todayTotal >
                todayAppointments.length && (
                <p className="htd-side-foot">
                  Showing the first{' '}
                  {todayAppointments.length}{' '}
                  of {todayTotal} bookings.{' '}

                  <Link to="/appointments">
                    View all
                  </Link>
                </p>
              )}
          </section>
        </aside>
      </div>

      {                      }

      {addOpen && (
        <FormModal
          title="Add Doctor"
          onClose={() =>
            !saving &&
            setAddOpen(false)
          }
          onSubmit={submitAdd}
          submitDisabled={saving}
          submitLabel={
            saving
              ? 'Creating…'
              : 'Create Doctor'
          }
        >
          {saveError && (
            <div
              className="alert alert-danger py-2 small"
              role="alert"
            >
              {saveError}
            </div>
          )}

          <DoctorFormFields
            form={addForm}
            onChange={changeAdd}
            editing={false}
          />
        </FormModal>
      )}

      {                       }

      {/* HITECH_DOCTOR_PHOTO_V1 */}
      <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp"
        className="htd-hidden-photo-input" aria-label="Choose doctor profile photo"
        onChange={onDoctorPhotoFileChange} />

      {photoTarget && (
        <FormModal
          title={`Profile Photo â€” ${doctorName(photoTarget)}`}
          onClose={() => { if (!photoBusy) { setPhotoTarget(null); setPhotoError(''); } }}
          onSubmit={submitDoctorPhoto}
          submitDisabled={!photoFile || photoBusy}
          submitLabel={photoBusy ? 'Saving Photoâ€¦' : 'Save Photo'}
        >
          <div className="htd-photo-editor">
            <div className="htd-photo-preview">
              {photoFile ? <DoctorPhotoFilePreview file={photoFile} />
                : <DoctorAvatar doctor={photoTarget} large />}
            </div>
            <p>Photo automatically fits the round doctor avatar without stretching.</p>
            <button className="htd-soft-button" type="button" disabled={photoBusy}
              onClick={() => photoInputRef.current?.click()}>
              <ImagePlus size={16}/> Choose from Gallery
            </button>
            {!!photoTarget?.user?.profile_picture && (
              <button type="button" className="htd-photo-delete-button"
                disabled={photoBusy}
                onClick={() => setPhotoRemovalTarget(photoTarget)}>
                <Trash2 size={16}/> Remove Photo
              </button>
            )}
            {photoError && <p role="alert" className="htd-photo-error">{photoError}</p>}
          </div>
        </FormModal>
      )}

      {photoRemovalTarget && (
        <ConfirmModal
          title="Remove Doctor Photo"
          message={`Remove the profile photo for ${doctorName(photoRemovalTarget)}? Doctor details will be preserved.`}
          onCancel={() => { if (!photoBusy) setPhotoRemovalTarget(null); }}
          onConfirm={confirmRemoveDoctorPhoto}
        />
      )}

      {editing && (
        <FormModal
          title={`Edit — ${doctorName(
            editing
          )}`}
          onClose={() =>
            !saving &&
            setEditing(null)
          }
          onSubmit={submitEdit}
          submitDisabled={saving}
          submitLabel={
            saving
              ? 'Saving…'
              : 'Save Changes'
          }
        >
          {saveError && (
            <div
              className="alert alert-danger py-2 small"
              role="alert"
            >
              {saveError}
            </div>
          )}

          <DoctorFormFields
            form={editForm}
            onChange={changeEdit}
            editing
          />
        </FormModal>
      )}

      {                          }

      {suspending && (
        <ConfirmModal
          title="Suspend Doctor"
          message={`Suspend ${doctorName(
            suspending
          )}? This disables the account; it does NOT delete the doctor. The existing API has no unsuspend action.`}
          onCancel={() =>
            !suspendBusy &&
            setSuspending(null)
          }
          onConfirm={confirmSuspend}
        />
      )}

      {                                     }

      {scheduling && (
        <DoctorScheduleModal
          doctor={scheduling}
          onClose={() => {
            setScheduling(null);

            setScheduleVersion(
              (value) => value + 1
            );
          }}
        />
      )}

      {                    }

      {profile && (
        <ProfileModal
          doctor={profile}
          canManage={canManage}
          onClose={() =>
            setProfile(null)
          }
          onEdit={openEdit}
          onSchedule={setScheduling}
        />
      )}
    </div>
  );
}