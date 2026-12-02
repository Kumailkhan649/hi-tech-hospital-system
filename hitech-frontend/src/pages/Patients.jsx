
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'framer-motion'

import {
  AlertCircle,
  CalendarCheck,
  ChevronRight,
  Download,
  Eye,
  FileText,
  LayoutGrid,
  List,
  LoaderCircle,
  MapPin,
  Pencil,
  Printer,
  Phone,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  UserRound,
  UserRoundCheck,
  Users,
  X,
} from 'lucide-react'

import Pagination from '../components/Pagination.jsx'
import { printPatientIntake } from '../utils/patientIntakePrint.js'
import { printPatientReceipt } from '../utils/patientReceiptPrint.js'

import {
  getPatients,
  createPatient,
  updatePatient,
  deletePatient,
} from '../api/patients.js'

import { getAppointments } from '../api/appointments.js'

import './patients-step8.css'
import './patients-modal-step8.css'
import './patient-print-choice.css'
import { requestSiteConfirm } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


                                           
                      
                                           

const emptyForm = {
  full_name: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  address: '',
  blood_group: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  medical_history: '',
}

                                           
          
                                           

const BLOOD_GROUP_OPTIONS = [
  'A+', 'A-', 'B+', 'B-',
  'AB+', 'AB-', 'O+', 'O-',
]

function pakistanDate() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const get = (type) =>
    parts.find((part) => part.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}`
}

function getInitials(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  return parts.length
    ? parts
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
    : 'P'
}

function getAge(dateOfBirth) {
  if (!dateOfBirth) return '—'

  const birth = new Date(
    String(dateOfBirth).slice(0, 10) + 'T12:00:00'
  )

  if (Number.isNaN(birth.getTime())) return '—'

  const today = new Date()

  let age = today.getFullYear() - birth.getFullYear()

  if (
    today.getMonth() < birth.getMonth() ||
    (
      today.getMonth() === birth.getMonth() &&
      today.getDate() < birth.getDate()
    )
  ) {
    age--
  }

  return age >= 0 && age <= 120 ? age : '—'
}

function csvCell(value) {
  const original = String(value ?? '')

  const safe = /^[\s]*[=+\-@]/.test(original)
    ? `'${original}`
    : original

  return `"${safe.replace(/"/g, '""')}"`
}

const reveal = {
  hidden: {
    opacity: 0,
    y: 12,
  },
  visible: {
    opacity: 1,
    y: 0,
  },
}

                                           
                            
                                           

function SummaryCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
  index,
  reducedMotion,
}) {
  return (
    <motion.article
      className={`htp-stat htp-stat--${tone}`}
      initial={reducedMotion ? false : 'hidden'}
      animate="visible"
      variants={reveal}
      transition={{
        duration: 0.32,
        delay: reducedMotion ? 0 : index * 0.055,
      }}
      whileHover={
        reducedMotion
          ? undefined
          : {
              y: -5,
              rotateX: 2,
              rotateY: -2,
              scale: 1.012,
            }
      }
      style={{ transformPerspective: 900 }}
    >
      <span className="htp-stat-icon">
        <Icon size={24} strokeWidth={2.2} />
      </span>

      <div className="htp-stat-body">
        <p>{title}</p>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>

      <span
        className="htp-stat-bars"
        aria-hidden="true"
      >
        <i />
        <i />
        <i />
        <i />
      </span>
    </motion.article>
  )
}

                                           
                 
                                           

function PatientAvatar({ patient }) {
  const female =
    String(patient.gender || '').toLowerCase() ===
    'female'

  return (
    <span
      className={`htp-avatar ${
        female
          ? 'htp-avatar--female'
          : 'htp-avatar--default'
      }`}
      aria-hidden="true"
    >
      {getInitials(patient.full_name)}
    </span>
  )
}

                                           
               
                                           

function GenderBadge({ gender }) {
  const normalized =
    String(gender || '').toLowerCase()

  const tone =
    normalized === 'male'
      ? 'htp-gender--male'
      : normalized === 'female'
        ? 'htp-gender--female'
        : 'htp-gender--other'

  return (
    <span className={`htp-gender ${tone}`}>
      {gender
        ? normalized.charAt(0).toUpperCase() +
          normalized.slice(1)
        : '—'}
    </span>
  )
}

                                           
                         
                                           

function PatientActions({
  patient,
  onView,
  onEdit,
  onDelete,
  onPrint,
}) {
  return (
    <div className="htp-actions">
      <button
        type="button"
        className="htp-action htp-action--view"
        aria-label={`View ${patient.full_name}`}
        title="View patient"
        onClick={() => onView(patient)}
      >
        <Eye size={17} />
      </button>

      <button
        type="button"
        className="htp-action htp-action--edit"
        aria-label={`Edit ${patient.full_name}`}
        title="Edit patient"
        onClick={() => onEdit(patient)}
      >
        <Pencil size={16} />
      </button>

      <button
        type="button"
        className="htp-action htp-action--print"
        aria-label={`Print ${patient.full_name} pre-consultation form`}
        title="Print patient intake form"
        onClick={() => onPrint(patient)}
      >
        <Printer size={16} />
      </button>

      <button
        type="button"
        className="htp-action htp-action--delete"
        aria-label={`Delete ${patient.full_name}`}
        title="Delete patient"
        onClick={() => onDelete(patient.id)}
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
}

                                           
                      
                                           

function ModalField({
  label,
  name,
  required = false,
  error,
  children,
  wide = false,
}) {
  return (
    <div
      className={`htp-modal-field${
        wide ? ' htp-modal-field--wide' : ''
      }`}
    >
      <label htmlFor={`htpm-${name}`}>
        {label}
        {required && (
          <span className="htp-modal-required">
            {' '}*
          </span>
        )}
      </label>

      {children}

      {error && (
        <small
          id={`htpm-${name}-error`}
          className="htp-modal-error"
        >
          {error}
        </small>
      )}
    </div>
  )
}

                                           
                              
                                           

function PatientMotionModal({
  open,
  editingPatient,
  form,
  onChange,
  onSubmit,
  onClose,
  saving,
  formError,
  fieldErrors,
}) {
  const reducedMotion = useReducedMotion()

  const panelRef = useRef(null)
  const firstInputRef = useRef(null)

  const onCloseRef = useRef(onClose)
  const savingRef = useRef(saving)

  onCloseRef.current = onClose
  savingRef.current = saving

                                           
                                  
                                           

  useEffect(() => {
    if (!open) return

    const priorFocus = document.activeElement
    const oldOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    const frame = requestAnimationFrame(() => {
      firstInputRef.current?.focus()
    })

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()

        if (!savingRef.current) {
          onCloseRef.current()
        }
      }

      if (
        event.key !== 'Tab' ||
        !panelRef.current
      ) {
        return
      }

      const focusable = [
        ...panelRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
        ),
      ].filter((node) => node.getClientRects().length > 0)

      if (!focusable.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (
        event.shiftKey &&
        (
          document.activeElement === first ||
          !panelRef.current.contains(
            document.activeElement
          )
        )
      ) {
        event.preventDefault()
        last.focus()
      } else if (
        !event.shiftKey &&
        (
          document.activeElement === last ||
          !panelRef.current.contains(
            document.activeElement
          )
        )
      ) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener(
      'keydown',
      onKeyDown
    )

    return () => {
      cancelAnimationFrame(frame)

      document.removeEventListener(
        'keydown',
        onKeyDown
      )

      document.body.style.overflow = oldOverflow

      if (priorFocus?.isConnected) {
        priorFocus.focus()
      }
    }
  }, [open])

                                           
                       
                                           

  const inputProps = (name) => ({
    id: `htpm-${name}`,
    name,
    value: form[name] ?? '',
    onChange,
    disabled: saving,
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name]
      ? `htpm-${name}-error`
      : undefined,
    className: 'htp-modal-input',
  })

  if (typeof document === 'undefined') {
    return null
  }

                                           
                      
                                           

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="patient-motion-backdrop"
          className="htp-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.2,
          }}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              onClose()
            }
          }}
        >
          <motion.section
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="htpm-title"
            aria-describedby="htpm-caption"
            className="htp-modal-panel"
            initial={
              reducedMotion
                ? false
                : {
                    opacity: 0,
                    y: 25,
                    scale: 0.96,
                    rotateX: -4,
                  }
            }
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              rotateX: 0,
            }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    y: 14,
                    scale: 0.98,
                  }
            }
            transition={{
              type: 'spring',
              stiffness: 330,
              damping: 31,
            }}
            style={{
              transformPerspective: 1100,
            }}
          >
            {                  }

            <div className="htp-modal-header">
              <span className="htp-modal-heading-icon">
                <UserPlus size={22} />
              </span>

              <div className="htp-modal-heading-copy">
                <h2 id="htpm-title">
                  {editingPatient
                    ? 'Edit Patient'
                    : 'Add New Patient'}
                </h2>

                <p id="htpm-caption">
                  {editingPatient
                    ? 'Update the existing patient record.'
                    : 'Register a new patient at Hi Tech Diagnostic Centre.'}
                </p>
              </div>

              <button
                type="button"
                className="htp-modal-close"
                onClick={onClose}
                disabled={saving}
                aria-label="Close patient form"
              >
                <X size={21} />
              </button>
            </div>

            {                }

            <form
              onSubmit={onSubmit}
              className="htp-modal-form"
              noValidate
            >
              <div className="htp-modal-scroll">

                {                              }

                {formError && (
                  <div
                    className="htp-modal-alert"
                    role="alert"
                  >
                    <AlertCircle size={18} />
                    <span>{formError}</span>
                  </div>
                )}

                {               }

                <div className="htp-modal-section-title">
                  <UserRound size={18} />
                  <span>Personal Information</span>
                  <small>01</small>
                </div>

                <div className="htp-modal-grid">

                  <ModalField
                    label="Full Name"
                    name="full_name"
                    required
                    error={fieldErrors.full_name}
                  >
                    <input
                      {...inputProps('full_name')}
                      ref={firstInputRef}
                      autoComplete="name"
                      placeholder="Enter patient full name"
                      required
                    />
                  </ModalField>

                  <ModalField
                    label="Phone Number"
                    name="phone"
                    required
                    error={fieldErrors.phone}
                  >
                    <input
                      {...inputProps('phone')}
                      type="tel"
                      autoComplete="tel"
                      placeholder="03XX XXXXXXX"
                      required
                    />
                  </ModalField>

                  <ModalField
                    label="Date of Birth"
                    name="date_of_birth"
                    error={fieldErrors.date_of_birth}
                  >
                    <input
                      {...inputProps('date_of_birth')}
                      type="date"
                    />
                  </ModalField>

                  <ModalField
                    label="Gender"
                    name="gender"
                    error={fieldErrors.gender}
                  >
                    <select {...inputProps('gender')}>
                      <option value="">
                        Select gender
                      </option>
                      <option value="male">
                        Male
                      </option>
                      <option value="female">
                        Female
                      </option>
                      <option value="other">
                        Other
                      </option>
                    </select>
                  </ModalField>

                  <ModalField
                    label="Blood Group"
                    name="blood_group"
                    error={fieldErrors.blood_group}
                  >
                    <input
                      {...inputProps('blood_group')}
                      placeholder="e.g. O+ / A+"
                    />
                  </ModalField>
                </div>

                {               }

                <div className="htp-modal-section-title">
                  <Phone size={18} />
                  <span>Emergency Contact</span>
                  <small>02</small>
                </div>

                <div className="htp-modal-grid">
                  <ModalField
                    label="Contact Name"
                    name="emergency_contact_name"
                    error={
                      fieldErrors.emergency_contact_name
                    }
                  >
                    <input
                      {...inputProps(
                        'emergency_contact_name'
                      )}
                      placeholder="Emergency contact name"
                    />
                  </ModalField>

                  <ModalField
                    label="Contact Phone"
                    name="emergency_contact_phone"
                    error={
                      fieldErrors.emergency_contact_phone
                    }
                  >
                    <input
                      {...inputProps(
                        'emergency_contact_phone'
                      )}
                      type="tel"
                      placeholder="Emergency contact number"
                    />
                  </ModalField>
                </div>

                {               }

                <div className="htp-modal-section-title">
                  <MapPin size={18} />
                  <span>Additional Information</span>
                  <small>03</small>
                </div>

                <div className="htp-modal-grid">
                  <ModalField
                    label="Address"
                    name="address"
                    wide
                    error={fieldErrors.address}
                  >
                    <textarea
                      {...inputProps('address')}
                      rows={2}
                      placeholder="Patient address (optional)"
                    />
                  </ModalField>

                  <ModalField
                    label="Medical History"
                    name="medical_history"
                    wide
                    error={fieldErrors.medical_history}
                  >
                    <textarea
                      {...inputProps('medical_history')}
                      rows={3}
                      placeholder="Relevant medical history (optional)"
                    />
                  </ModalField>
                </div>
              </div>

              {                  }

              <div className="htp-modal-footer">
                <span className="htp-modal-security">
                  <ShieldCheck size={15} />
                  Patient information
                </span>

                <div className="htp-modal-footer-actions">
                  <motion.button
                    type="button"
                    className="htp-modal-cancel"
                    onClick={onClose}
                    disabled={saving}
                    whileTap={
                      reducedMotion
                        ? undefined
                        : { scale: 0.97 }
                    }
                  >
                    Cancel
                  </motion.button>

                  <motion.button
                    type="submit"
                    className="htp-modal-save"
                    disabled={saving}
                    whileHover={
                      reducedMotion || saving
                        ? undefined
                        : { y: -2 }
                    }
                    whileTap={
                      reducedMotion || saving
                        ? undefined
                        : { scale: 0.97 }
                    }
                  >
                    {saving ? (
                      <LoaderCircle
                        size={17}
                        className="htp-modal-spinner"
                      />
                    ) : (
                      <FileText size={17} />
                    )}

                    {saving
                      ? 'Saving...'
                      : editingPatient
                        ? 'Update Patient'
                        : 'Save Patient'}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

                                           
                     
                                           

export default function Patients() {
  const navigate = useNavigate()
  const reducedMotion = useReducedMotion()

             
  const [patients, setPatients] = useState([])
  const [totalPatients, setTotalPatients] =
    useState(null)

  const [todayAppointments, setTodayAppointments] =
    useState(null)

                          
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [refreshKey, setRefreshKey] = useState(0)

            
  const [genderFilter, setGenderFilter] =
    useState('all')

  const [bloodFilter, setBloodFilter] =
    useState('all')

  const [sortBy, setSortBy] =
    useState('default')

  const [viewMode, setViewMode] =
    useState('list')

  const [selectedIds, setSelectedIds] =
    useState([])

                
  const [showModal, setShowModal] =
    useState(false)

  const [editingPatient, setEditingPatient] =
    useState(null)

  // HITECH_STEP45_PATIENT_PRINT_MENU
  const [printMenuPatient, setPrintMenuPatient] = useState(null)

  useEffect(() => {
    if (!printMenuPatient) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setPrintMenuPatient(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [printMenuPatient])

  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const [formError, setFormError] =
    useState('')

  const [fieldErrors, setFieldErrors] =
    useState({})

                                           
                   
                                           

  useEffect(() => {
    let active = true

    const timer = setTimeout(async () => {
      setLoading(true)
      setError('')

      try {
        const response = await getPatients({
          page,
          search,
          ...(bloodFilter !== 'all' ? { blood_group: bloodFilter } : {}),
        })

        if (!active) return

        const payload = response.data || {}

        setPatients(
          Array.isArray(payload.data)
            ? payload.data
            : []
        )

        setLastPage(
          payload.meta?.last_page ??
          payload.last_page ??
          1
        )

        setTotalPatients(
          payload.meta?.total ??
          payload.total ??
          null
        )
      } catch {
        if (active) {
          setError(
            'Could not load patients. Please try again.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }, search ? 400 : 0)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [page, search, bloodFilter, refreshKey])

                                           
                         
                                           

  useEffect(() => {
    let active = true

    getAppointments({
      date: pakistanDate(),
    })
      .then((response) => {
        if (active) {
          setTodayAppointments(
            response.data?.meta?.total ??
            response.data?.total ??
            null
          )
        }
      })
      .catch(() => {
        if (active) {
          setTodayAppointments(null)
        }
      })

    return () => {
      active = false
    }
  }, [])

                                           
                         
                                           


  const visiblePatients = useMemo(() => {
    const result = patients.filter((patient) => {
      const genderMatches =
        genderFilter === 'all' ||
        String(patient.gender || '')
          .toLowerCase() === genderFilter

      const bloodMatches =
        bloodFilter === 'all' ||
        String(patient.blood_group || '')
          .trim()
          .toUpperCase() === bloodFilter

      return genderMatches && bloodMatches
    })

    if (sortBy === 'name_asc') {
      result.sort((a, b) =>
        String(a.full_name || '').localeCompare(
          String(b.full_name || '')
        )
      )
    }

    if (sortBy === 'name_desc') {
      result.sort((a, b) =>
        String(b.full_name || '').localeCompare(
          String(a.full_name || '')
        )
      )
    }

    if (sortBy === 'id_asc') {
      result.sort((a, b) =>
        String(a.patient_id || '').localeCompare(
          String(b.patient_id || '')
        )
      )
    }

    return result
  }, [
    patients,
    genderFilter,
    bloodFilter,
    sortBy,
  ])

  useEffect(() => {
    setSelectedIds([])
  }, [
    page,
    search,
    genderFilter,
    bloodFilter,
  ])

                                           
                  
                                           

  const visibleIds = visiblePatients.map(
    (patient) => String(patient.id)
  )

  const allSelected =
    visibleIds.length > 0 &&
    visibleIds.every((id) =>
      selectedIds.includes(id)
    )

  function toggleSelected(id) {
    const key = String(id)

    setSelectedIds((previous) =>
      previous.includes(key)
        ? previous.filter((x) => x !== key)
        : [...previous, key]
    )
  }

  function toggleAll() {
    setSelectedIds(
      allSelected ? [] : visibleIds
    )
  }

                                           
                  
                                           

  const currentMonth =
    pakistanDate().slice(0, 7)

  const newThisMonthOnPage = patients.filter(
    (patient) =>
      typeof patient.created_at === 'string' &&
      patient.created_at.slice(0, 7) === currentMonth
  ).length

  const summary = [
    {
      title: search
        ? 'Matching Patients'
        : 'Total Patients',
      value: loading
        ? '…'
        : totalPatients ?? '—',
      detail: search
        ? 'Server search results'
        : 'Registered patient records',
      icon: Users,
      tone: 'blue',
    },
    {
      title: 'New This Month',
      value: loading
        ? '…'
        : newThisMonthOnPage,
      detail: 'Registrations on loaded page',
      icon: CalendarCheck,
      tone: 'green',
    },
    {
      title: "Today's Appointments",
      value: todayAppointments ?? '—',
      detail: todayAppointments === null
        ? 'Count unavailable'
        : 'Appointments today · PKT',
      icon: CalendarCheck,
      tone: 'indigo',
    },
    {
      title: 'Patients on This Page',
      value: loading
        ? '…'
        : patients.length,
      detail: `Page ${page} of ${lastPage}`,
      icon: UserRoundCheck,
      tone: 'rose',
    },
  ]

                                           
                   
                                           

  function openAddModal() {
    setEditingPatient(null)
    setForm({ ...emptyForm })
    setFormError('')
    setFieldErrors({})
    setShowModal(true)
  }

                                           
                    
                                           

  function openEditModal(patient) {
    setEditingPatient(patient)

    setForm({
      full_name: patient.full_name || '',
      phone: patient.phone || '',
      date_of_birth:
        patient.date_of_birth?.slice(0, 10) || '',
      gender: patient.gender || '',
      address: patient.address || '',
      blood_group: patient.blood_group || '',

      emergency_contact_name:
        patient.emergency_contact_name ||
        patient.emergency_contact?.name ||
        '',

      emergency_contact_phone:
        patient.emergency_contact_phone ||
        patient.emergency_contact?.phone ||
        '',

      medical_history:
        patient.medical_history || '',
    })

    setFormError('')
    setFieldErrors({})
    setShowModal(true)
  }

                                           
                
                                           

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))

    setFieldErrors((previous) => ({
      ...previous,
      [name]: undefined,
    }))
  }

                                           
                 
                                           

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    const errors = {}

    if (!form.full_name.trim()) {
      errors.full_name =
        'Full name is required.'
    }

    if (!form.phone.trim()) {
      errors.phone =
        'Phone number is required.'
    }

    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      setFormError(
        'Please complete the required fields.'
      )
      return
    }

    setSaving(true)
    setFormError('')
    setFieldErrors({})

    try {
      if (editingPatient) {
        await updatePatient(
          editingPatient.id,
          form
        )
      } else {
        await createPatient(form)
      }

      setShowModal(false)

      setRefreshKey(
        (previous) => previous + 1
      )
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
        'Unable to save patient. Please try again.'
      )

      const apiErrors =
        err.response?.data?.errors || {}

      setFieldErrors(
        Object.fromEntries(
          Object.entries(apiErrors).map(
            ([name, value]) => [
              name,
              Array.isArray(value)
                ? value[0]
                : String(value),
            ]
          )
        )
      )
    } finally {
      setSaving(false)
    }
  }

                                           
                   
                                           

  async function handleDelete(id) {
    if (
      !await requestSiteConfirm(
        'Are you sure you want to delete this patient?'
      )
    ) {
      return
    }

    setError('')

    try {
      await deletePatient(id)

      if (
        patients.length === 1 &&
        page > 1
      ) {
        setPage((previous) => previous - 1)
      } else {
        setRefreshKey(
          (previous) => previous + 1
        )
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to delete patient.'
      )
    }
  }

                                           
                  
                                           

  function resetFilters() {
    setSearch('')
    setGenderFilter('all')
    setBloodFilter('all')
    setSortBy('default')
    setSelectedIds([])
    setPage(1)
  }

                                           
               
                                           

  function exportCSV() {
    const rows =
      selectedIds.length > 0
        ? visiblePatients.filter((patient) =>
            selectedIds.includes(
              String(patient.id)
            )
          )
        : visiblePatients

    if (!rows.length) return

    const headers = [
      'Patient ID',
      'Full Name',
      'Phone',
      'Gender',
      'Age',
      'Blood Group',
    ]

    const lines = [
      headers.map(csvCell).join(','),

      ...rows.map((patient) =>
        [
          patient.patient_id,
          patient.full_name,
          patient.phone,
          patient.gender,
          getAge(patient.date_of_birth),
          patient.blood_group,
        ]
          .map(csvCell)
          .join(',')
      ),
    ]

    const blob = new Blob(
      [
        '\uFEFF',
        lines.join('\r\n'),
      ],
      {
        type: 'text/csv;charset=utf-8;',
      }
    )

    const url =
      URL.createObjectURL(blob)

    const anchor =
      document.createElement('a')

    anchor.href = url

    anchor.download =
      `patients-page-${page}-${pakistanDate()}.csv`

    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()

    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

                                           
                    
                                           

  async function handlePrint(patient) {
    try {
      await printPatientIntake(patient.id)
    } catch (err) {
      setError(err?.message || 'Unable to print patient form.')
    }
  }

  async function handleReceiptPrint(patient) {
    try {
      await printPatientReceipt(patient)
    } catch (err) {
      setError(err?.message || 'Unable to prepare patient receipt.')
    }
  }

  function patientActions(patient) {
    return (
      <PatientActions
        patient={patient}
        onView={(selected) =>
          navigate(`/patients/${selected.id}`)
        }
        onEdit={openEditModal}
        onDelete={handleDelete}
        onPrint={(selected) => setPrintMenuPatient(selected)}
      />
    )
  }

                                           
                  
                                           

  return (
    <div className="htp-page">
      {printMenuPatient && createPortal(
        <div className="htp-print-choice-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPrintMenuPatient(null)
        }}>
          <section className="htp-print-choice-dialog" role="dialog" aria-modal="true" aria-labelledby="htp-print-choice-title">
            <header className="htp-print-choice-header">
              <div>
                <div className="htp-print-choice-eyebrow">HiTech Diagnostic Centre</div>
                <h2 id="htp-print-choice-title">Choose print type</h2>
                <p>{printMenuPatient.full_name || 'Patient'}</p>
              </div>
              <button type="button" className="htp-print-choice-close" aria-label="Close print options" onClick={() => setPrintMenuPatient(null)}><X size={19}/></button>
            </header>
            <div className="htp-print-choice-options">
              <button type="button" className="htp-print-choice-option" onClick={() => {
                const chosen = printMenuPatient
                setPrintMenuPatient(null)
                handleReceiptPrint(chosen)
              }}>
                <span className="htp-print-choice-icon"><Printer size={21}/></span>
                <span><strong>Print Receipt</strong><small>Small consultation bill from an existing saved invoice</small></span>
                <ChevronRight size={18}/>
              </button>
              <button type="button" className="htp-print-choice-option" onClick={() => {
                const chosen = printMenuPatient
                setPrintMenuPatient(null)
                handlePrint(chosen)
              }}>
                <span className="htp-print-choice-icon"><FileText size={21}/></span>
                <span><strong>Print Form</strong><small>Current full-size patient letterhead</small></span>
                <ChevronRight size={18}/>
              </button>
            </div>
            <p className="htp-print-choice-note">Printing a receipt does not create a bill or mark a payment as received.</p>
          </section>
        </div>, document.body
      )}

      {          }

      <motion.section
        className="htp-hero"
        initial={reducedMotion ? false : 'hidden'}
        animate="visible"
        variants={reveal}
        transition={{ duration: 0.35 }}
      >
        <div className="htp-hero-copy">
          <nav
            className="htp-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/dashboard">
              Dashboard
            </Link>

            <ChevronRight size={15} />

            <span aria-current="page">
              Patients
            </span>
          </nav>

          <h1>Patients</h1>

          <p>
            Manage patient records, view history,
            appointments and reports.
          </p>
        </div>

        <div

        >


          <span />
        </div>



        <motion.button
          type="button"
          className="htp-add-button"
          onClick={openAddModal}
          whileHover={
            reducedMotion
              ? undefined
              : { y: -3, scale: 1.025 }
          }
          whileTap={
            reducedMotion
              ? undefined
              : { scale: 0.97 }
          }
        >
          <UserPlus size={18} />
          Add Patient
        </motion.button>
      </motion.section>

      {                }

      <section
        className="htp-stats"
        aria-label="Patient overview"
      >
        {summary.map((stat, index) => (
          <SummaryCard
            key={stat.title}
            {...stat}
            index={index}
            reducedMotion={reducedMotion}
          />
        ))}
      </section>

      {                  }

      <section
        className="htp-filter-panel"
        aria-label="Patient filters"
      >
        <div className="htp-search-field">
          <Search size={19} />

          <input
            type="search"
            placeholder="Search by name, phone or ID..."
            aria-label="Search patients"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </div>

        <div className="htp-filter-select">
          <SlidersHorizontal size={15} />

          <select
            aria-label="Filter patients by gender"
            value={genderFilter}
            onChange={(event) =>
              setGenderFilter(event.target.value)
            }
          >
            <option value="all">
              All Genders
            </option>
            <option value="male">
              Male
            </option>
            <option value="female">
              Female
            </option>
            <option value="other">
              Other
            </option>
          </select>
        </div>

        <div className="htp-filter-select">
          <select
            aria-label="Filter patients by blood group"
            value={bloodFilter}
            onChange={(event) => {
              setBloodFilter(event.target.value)
              setPage(1)
            }}
          >
            <option value="all">
              All Blood Groups
            </option>

            {BLOOD_GROUP_OPTIONS.map((blood) => (
              <option
                key={blood}
                value={blood}
              >
                {blood}
              </option>
            ))}
          </select>
        </div>

        <div className="htp-filter-select">
          <select
            aria-label="Sort patients"
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value)
            }
          >
            <option value="default">
              Default Order
            </option>
            <option value="name_asc">
              Name A–Z
            </option>
            <option value="name_desc">
              Name Z–A
            </option>
            <option value="id_asc">
              Patient ID
            </option>
          </select>
        </div>

        <button
          className="htp-reset-button"
          type="button"
          onClick={resetFilters}
        >
          Reset
        </button>

        <button
          className="htp-search-button"
          type="button"
          onClick={() =>
            setRefreshKey(
              (previous) => previous + 1
            )
          }
        >
          <Search size={16} />
          Search
        </button>
      </section>

      {           }

      {error && (
        <div
          className="alert alert-danger"
          role="alert"
        >
          {error}
        </div>
      )}

      {                           }

      <motion.section
        className="htp-list"
        initial={reducedMotion ? false : 'hidden'}
        animate="visible"
        variants={reveal}
        transition={{
          duration: 0.35,
          delay: 0.1,
        }}
      >
        <div className="htp-list-heading">
          <div>
            <h2>
              <Users size={20} />

              Patients List

              <span className="htp-count">
                {totalPatients ?? '—'}
              </span>
            </h2>

            <p>
              {loading
                ? 'Loading records...'
                : `Showing ${visiblePatients.length} of ${patients.length} records on this page`}
              {' · '}
              {totalPatients ?? '—'} server matches
            </p>
          </div>

          <div className="htp-list-tools">
            <button
              type="button"
              className="htp-export"
              onClick={exportCSV}
              disabled={
                loading ||
                visiblePatients.length === 0
              }
              title="Export selected records or the filtered current page"
            >
              <Download size={17} />
              Export CSV
            </button>

            <div
              className="htp-view-toggle"
              role="group"
              aria-label="Patient list display mode"
            >
              <button
                type="button"
                className={
                  viewMode === 'list'
                    ? 'is-active'
                    : ''
                }
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() =>
                  setViewMode('list')
                }
              >
                <List size={18} />
              </button>

              <button
                type="button"
                className={
                  viewMode === 'grid'
                    ? 'is-active'
                    : ''
                }
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() =>
                  setViewMode('grid')
                }
              >
                <LayoutGrid size={18} />
              </button>
            </div>
          </div>
        </div>

        {                }

        {viewMode === 'list' && (
          <div className="htp-table-scroll">
            <table className="htp-table">
              <thead>
                <tr>
                  <th className="htp-check-column">
                    <input
                      type="checkbox"
                      aria-label="Select all visible patients"
                      checked={allSelected}
                      disabled={
                        loading ||
                        !visiblePatients.length
                      }
                      onChange={toggleAll}
                    />
                  </th>

                  <th>#</th>
                  <th>Patient</th>
                  <th>Patient ID</th>
                  <th>Phone Number</th>
                  <th>Gender</th>
                  <th>Age</th>
                  <th>Blood Group</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="htp-table-state"
                    >
                      Loading patients...
                    </td>
                  </tr>
                ) : visiblePatients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="htp-table-state"
                    >
                      No patients found for these filters.
                    </td>
                  </tr>
                ) : (
                  visiblePatients.map(
                    (patient, index) => (
                      <tr key={patient.id}>
                        <td className="htp-check-column">
                          <input
                            type="checkbox"
                            aria-label={`Select ${patient.full_name}`}
                            checked={selectedIds.includes(
                              String(patient.id)
                            )}
                            onChange={() =>
                              toggleSelected(patient.id)
                            }
                          />
                        </td>

                        <td className="htp-row-number">
                          {index + 1}
                        </td>

                        <td>
                          <div className="htp-person">
                            <PatientAvatar
                              patient={patient}
                            />

                            <button
                              type="button"
                              className="htp-person-name"
                              onClick={() =>
                                navigate(
                                  `/patients/${patient.id}`
                                )
                              }
                            >
                              {patient.full_name || '—'}
                            </button>
                          </div>
                        </td>

                        <td className="htp-id">
                          {patient.patient_id || '—'}
                        </td>

                        <td className="htp-phone">
                          {patient.phone || '—'}
                        </td>

                        <td>
                          <GenderBadge
                            gender={patient.gender}
                          />
                        </td>

                        <td>
                          {getAge(
                            patient.date_of_birth
                          )}
                        </td>

                        <td>
                          {patient.blood_group || '—'}
                        </td>

                        <td>
                          {patientActions(patient)}
                        </td>
                      </tr>
                    )
                  )
                )}
              </tbody>
            </table>
          </div>
        )}

        {               }

        {viewMode === 'grid' && (
          <div className="htp-patient-grid">
            {loading && (
              <p className="htp-empty">
                Loading patients...
              </p>
            )}

            {!loading &&
              visiblePatients.length === 0 && (
                <p className="htp-empty">
                  No patients found for these filters.
                </p>
              )}

            {!loading &&
              visiblePatients.map((patient) => (
                <motion.article
                  className="htp-patient-card"
                  key={patient.id}
                  whileHover={
                    reducedMotion
                      ? undefined
                      : {
                          y: -5,
                          rotateX: 2,
                          rotateY: -1.5,
                        }
                  }
                  style={{
                    transformPerspective: 900,
                  }}
                >
                  <div className="htp-card-top">
                    <PatientAvatar
                      patient={patient}
                    />

                    <GenderBadge
                      gender={patient.gender}
                    />
                  </div>

                  <h3>
                    {patient.full_name || '—'}
                  </h3>

                  <p className="htp-id">
                    {patient.patient_id || '—'}
                  </p>

                  <dl className="htp-card-info">
                    <div>
                      <dt>Phone</dt>
                      <dd>
                        {patient.phone || '—'}
                      </dd>
                    </div>

                    <div>
                      <dt>Age</dt>
                      <dd>
                        {getAge(
                          patient.date_of_birth
                        )}
                      </dd>
                    </div>

                    <div>
                      <dt>Blood Group</dt>
                      <dd>
                        {patient.blood_group || '—'}
                      </dd>
                    </div>
                  </dl>

                  {patientActions(patient)}
                </motion.article>
              ))}
          </div>
        )}

        {                }

        <div className="htp-list-footer">
          <p>
            {selectedIds.length > 0
              ? `${selectedIds.length} selected · export will include selected records`
              : ''}
          </p>

          <Pagination
            currentPage={page}
            lastPage={lastPage}
            onPageChange={setPage}
          />
        </div>
      </motion.section>

      {                               }

      <PatientMotionModal
        open={showModal}
        editingPatient={editingPatient}
        form={form}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onClose={() => {
          if (!saving) {
            setShowModal(false)
          }
        }}
        saving={saving}
        formError={formError}
        fieldErrors={fieldErrors}
      />
    </div>
  )
}
