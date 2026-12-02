import { useEffect, useState } from 'react'

import { useNavigate, useParams } from 'react-router-dom'

import {
  FileText,
  HeartPulse,
  History,
  ShieldAlert,
  Upload,
  Plus
} from 'lucide-react'


import {
  getPatient,
  getPatientAllergies,
  getPatientDocuments,
  getPatientMedicalHistories,
  getPatientVitals,

  createPatientMedicalHistory,
  createPatientAllergy,
  createPatientVital,
  uploadPatientDocument,

} from '../api/patients.js'


import { getAppointments } from '../api/appointments.js'

import { getInvoices } from '../api/invoices.js'

import { useAuth } from '../context/AuthContext.jsx'

import FormModal from '../components/PatientProfileFormModal.jsx'


const tabs = [

  {
    key: 'overview',
    label: 'Overview',
  },

  {
    key: 'appointments',
    label: 'Appointments',
  },

  {
    key: 'medical',
    label: 'Medical History',
  },

  {
    key: 'allergies',
    label: 'Allergies',
  },

  {
    key: 'vitals',
    label: 'Vitals',
  },

  {
    key: 'documents',
    label: 'Documents',
  },

  {
    key: 'invoices',
    label: 'Invoices',
  },

]


export default function PatientProfile() {

  const { id } = useParams()

  const navigate = useNavigate()

  const { user } = useAuth()


  const [patient, setPatient] = useState(null)

  const [appointments, setAppointments] = useState([])

  const [invoices, setInvoices] = useState([])

  const [histories, setHistories] = useState([])

  const [allergies, setAllergies] = useState([])

  const [vitals, setVitals] = useState([])

  const [documents, setDocuments] = useState([])


  const [activeTab, setActiveTab] = useState('overview')

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')


    
                                                                             
                  
                                                                             
    

  const canSeeMedical = [

    'super-admin',
    'admin',
    'manager',
    'doctor',

  ].includes(user?.role)


    
                                                                             
                        
                                                                             
    

  const [showMedicalModal, setShowMedicalModal] =
    useState(false)


  const [medicalForm, setMedicalForm] = useState({

    condition_name: '',
    description: '',
    diagnosed_date: '',
    status: 'active',

  })


    
                                                                             
                
                                                                             
    

  const [showAllergyModal, setShowAllergyModal] =
    useState(false)


  const [allergyForm, setAllergyForm] = useState({

    allergy_name: '',
    reaction: '',
    severity: 'low',
    notes: '',

  })


    
                                                                             
              
                                                                             
    

  const [showVitalModal, setShowVitalModal] =
    useState(false)


  const [vitalForm, setVitalForm] = useState({

    temperature: '',
    blood_pressure: '',
    heart_rate: '',
    weight: '',
    height: '',
    oxygen_level: '',

  })


    
                                                                             
                 
                                                                             
    

  const [showDocumentModal, setShowDocumentModal] =
    useState(false)


  const [documentForm, setDocumentForm] = useState({

    title: '',
    file: null,

  })


    
                                                                             
                     
                                                                             
    

  useEffect(() => {

    loadData()

  }, [id, canSeeMedical])


  async function loadData() {

    try {

      setLoading(true)

      setError('')


      const requests = [

        getPatient(id),

        getAppointments(),

        getInvoices({
          patient_id: id,
        }),

      ]


      if (canSeeMedical) {

        requests.push(

          getPatientMedicalHistories(id),

          getPatientAllergies(id),

          getPatientVitals(id),

          getPatientDocuments(id),

        )

      }


      const result =
        await Promise.all(requests)


        
                                                                                 
               
                                                                                 
        

      setPatient(

        result[0].data.data ||

        result[0].data.patient ||

        result[0].data

      )


        
                                                                                 
                    
                                                                                 
        

      const appointmentData =
        result[1].data.data || []


      setAppointments(

        appointmentData.filter(

          (item) =>
            item.patient?.id === Number(id)

        )

      )


        
                                                                                 
                
                                                                                 
        

      setInvoices(

        result[2].data.data || []

      )


        
                                                                                 
                    
                                                                                 
        

      if (canSeeMedical) {

          
                                   
                     
          

        setHistories(

          result[3].data || []

        )


          
                                     
                                            
          

        setAllergies(

          result[4].data.data ||
          result[4].data ||
          []

        )


        setVitals(

          result[5].data.data ||
          result[5].data ||
          []

        )


        setDocuments(

          result[6].data.data ||
          result[6].data ||
          []

        )

      }


    } catch (err) {

      console.error(
        'Patient profile loading error:',
        err
      )


      setError(

        err.response?.data?.message ||

        'Could not load patient profile.'

      )

    } finally {

      setLoading(false)

    }

  }


    
                                                                             
                  
                                                                             
    

  function formatDate(date) {

    if (!date) {

      return '-'

    }


    const parsedDate =
      new Date(date)


    if (
      Number.isNaN(
        parsedDate.getTime()
      )
    ) {

      return date

    }


    return parsedDate.toLocaleDateString()

  }


    
                                                                             
                   
                                                                             
    

  function handleMedicalChange(e) {

    setMedicalForm({

      ...medicalForm,

      [e.target.name]:
        e.target.value,

    })

  }


  function openMedicalModal() {

    setMedicalForm({

      condition_name: '',
      description: '',
      diagnosed_date: '',
      status: 'active',

    })

    setShowMedicalModal(true)

  }


  async function handleMedicalSubmit(e) {

    e.preventDefault()

    try {

      setError('')


      await createPatientMedicalHistory(

        id,

        medicalForm

      )


      setShowMedicalModal(false)


      setMedicalForm({

        condition_name: '',
        description: '',
        diagnosed_date: '',
        status: 'active',

      })


      await loadData()

      setActiveTab('medical')


    } catch (err) {

      console.error(
        'Medical history save error:',
        err
      )


      setError(

        err.response?.data?.message ||

        'Could not save medical history.'

      )

    }

  }


    
                                                                             
           
                                                                             
    

  function handleAllergyChange(e) {

    setAllergyForm({

      ...allergyForm,

      [e.target.name]:
        e.target.value,

    })

  }


  function openAllergyModal() {

    setAllergyForm({

      allergy_name: '',
      reaction: '',
      severity: 'low',
      notes: '',

    })

    setShowAllergyModal(true)

  }


  async function handleAllergySubmit(e) {

    e.preventDefault()

    try {

      setError('')


      await createPatientAllergy(

        id,

        allergyForm

      )


      setShowAllergyModal(false)


      setAllergyForm({

        allergy_name: '',
        reaction: '',
        severity: 'low',
        notes: '',

      })


      await loadData()

      setActiveTab('allergies')


    } catch (err) {

      console.error(
        'Allergy save error:',
        err
      )


      setError(

        err.response?.data?.message ||

        'Could not save allergy.'

      )

    }

  }


    
                                                                             
          
                                                                             
    

  function handleVitalChange(e) {

    setVitalForm({

      ...vitalForm,

      [e.target.name]:
        e.target.value,

    })

  }


  function openVitalModal() {

    setVitalForm({

      temperature: '',
      blood_pressure: '',
      heart_rate: '',
      weight: '',
      height: '',
      oxygen_level: '',

    })

    setShowVitalModal(true)

  }


  async function handleVitalSubmit(e) {

    e.preventDefault()

    try {

      setError('')


      await createPatientVital(

        id,

        vitalForm

      )


      setShowVitalModal(false)


      setVitalForm({

        temperature: '',
        blood_pressure: '',
        heart_rate: '',
        weight: '',
        height: '',
        oxygen_level: '',

      })


      await loadData()

      setActiveTab('vitals')


    } catch (err) {

      console.error(
        'Vital save error:',
        err
      )


      setError(

        err.response?.data?.message ||

        'Could not save vital record.'

      )

    }

  }


    
                                                                             
             
                                                                             
    

  function handleDocumentChange(e) {

    setDocumentForm({

      ...documentForm,

      file:
        e.target.files?.[0] || null,

    })

  }


  function handleDocumentTitleChange(e) {

    setDocumentForm({

      ...documentForm,

      title:
        e.target.value,

    })

  }


  function openDocumentModal() {

    setDocumentForm({

      title: '',
      file: null,

    })

    setShowDocumentModal(true)

  }


  async function handleDocumentSubmit(e) {

    e.preventDefault()


    try {

      setError('')


      if (!documentForm.file) {

        setError(
          'Please select a document file.'
        )

        return

      }


        
                                                                                 
                              
                                                                                 
        

      const allowedTypes = [

        'application/pdf',
        'image/jpeg',
        'image/png',

      ]


      if (
        !allowedTypes.includes(
          documentForm.file.type
        )
      ) {

        setError(
          'Only PDF, JPG, JPEG and PNG files are allowed.'
        )

        return

      }


      if (
        documentForm.file.size >
        5 * 1024 * 1024
      ) {

        setError(
          'File size must not exceed 5 MB.'
        )

        return

      }


      const formData =
        new FormData()


      formData.append(
        'title',
        documentForm.title
      )


      formData.append(
        'file',
        documentForm.file
      )


      await uploadPatientDocument(

        id,

        formData

      )


      setShowDocumentModal(false)


      setDocumentForm({

        title: '',
        file: null,

      })


      await loadData()

      setActiveTab('documents')


    } catch (err) {

      console.error(
        'Document upload error:',
        err
      )


      setError(

        err.response?.data?.message ||

        'Could not upload document.'

      )

    }

  }


    
                                                                             
           
                                                                             
    

  if (loading) {

    return (

      <div className="text-muted">

        Loading patient profile...

      </div>

    )

  }


    
                                                                             
         
                                                                             
    

  if (error && !patient) {

    return (

      <div className="alert alert-danger">

        {error}

      </div>

    )

  }


    
                                                                             
              
                                                                             
    

  if (!patient) {

    return null

  }


  return (

    <div>


      {                                                           }
      {          }
      {                                                           }

      <button

        className="btn btn-outline-secondary btn-sm mb-3"

        onClick={() =>
          navigate('/patients')
        }

      >

        Back

      </button>


      {                                                           }
      {                    }
      {                                                           }

      <div className="bg-white border rounded-3 p-4 mb-4">


        <div className="d-flex justify-content-between align-items-center">


          <div>

            <h2 className="text-brand-navy fs-4 mb-1">

              {patient.full_name}

            </h2>


            <div className="text-muted">

              {patient.patient_id}

            </div>

          </div>


          <span className="badge bg-primary text-capitalize">

            {patient.gender || '-'}

          </span>


        </div>


        <div className="row mt-4 g-3">


          {           }

          <div className="col-md-3">

            <small className="text-muted">

              Phone

            </small>


            <div>

              {patient.phone || '-'}

            </div>

          </div>


          {                 }

          <div className="col-md-3">

            <small className="text-muted">

              Blood Group

            </small>


            <div>

              {patient.blood_group || '-'}

            </div>

          </div>


          {         }

          <div className="col-md-3">

            <small className="text-muted">

              Date Of Birth

            </small>


            <div>

              {
                formatDate(
                  patient.date_of_birth
                )
              }

            </div>

          </div>


          {               }

          <div className="col-md-3">

            <small className="text-muted">

              Emergency Contact

            </small>


            <div>

              {
                patient.emergency_contact?.phone
                || '-'
              }

            </div>

          </div>


        </div>


      </div>


      {                                                           }
      {          }
      {                                                           }

      <div className="bg-white border rounded-3">


        <div className="d-flex border-bottom overflow-auto">


          {tabs.map((tab) => (

            <button

              key={tab.key}

              className={`
                btn px-4 py-3
                ${
                  activeTab === tab.key
                    ? 'text-primary fw-bold border-bottom border-primary'
                    : 'text-muted'
                }
              `}

              onClick={() =>
                setActiveTab(tab.key)
              }

            >

              {tab.label}

            </button>

          ))}


        </div>


        <div className="p-4">


          {                                                       }
          {                  }
          {                                                       }

          {error && (

            <div className="alert alert-danger">

              {error}

            </div>

          )}


          {                                                       }
          {              }
          {                                                       }

          {activeTab === 'overview' && (

            <div>


              <h5>

                Patient Information

              </h5>


              <p>

                {
                  patient.address
                  || 'No address added'
                }

              </p>


              <hr />


              <h6>

                Medical Notes

              </h6>


              <p>

                {
                  patient.medical_history
                  || 'No medical history'
                }

              </p>


            </div>

          )}


          {                                                       }
          {                  }
          {                                                       }

          {activeTab === 'appointments' && (

            <div>

              {

                appointments.length === 0

                  ?

                  <p className="text-muted">

                    No appointments

                  </p>

                  :

                  appointments.map((item) => (

                    <div

                      key={item.id}

                      className="border rounded p-3 mb-2"

                    >

                      <strong>

                        {
                          item.doctor?.user?.name
                          || 'Doctor'
                        }

                      </strong>


                      <div>

                        {item.appointment_date}

                      </div>


                      <span className="badge bg-secondary">

                        {item.status}

                      </span>


                    </div>

                  ))

              }


            </div>

          )}


          {                                                       }
          {                     }
          {                                                       }

          {activeTab === 'medical' && (

            <div>


              <div className="d-flex justify-content-between align-items-center mb-3">


                <div className="d-flex align-items-center gap-2">

                  <History size={20} />

                  <h5 className="mb-0">

                    Medical History

                  </h5>

                </div>


                <button

                  type="button"

                  className="btn btn-primary btn-sm d-flex align-items-center gap-1"

                  onClick={openMedicalModal}

                >

                  <Plus size={16} />

                  Add Medical History

                </button>


              </div>


              {

                histories.length === 0

                  ?

                  <p className="text-muted">

                    No medical history available.

                  </p>

                  :

                  histories.map((item) => (

                    <div

                      key={item.id}

                      className="border rounded p-3 mb-2"

                    >

                      <div className="d-flex justify-content-between align-items-start">


                        <div>


                          <h6 className="mb-1">

                            {
                              item.condition_name
                              || 'Medical Condition'
                            }

                          </h6>


                          {

                            item.description && (

                              <p className="mb-1">

                                {item.description}

                              </p>

                            )

                          }


                          {

                            item.diagnosed_date && (

                              <small className="text-muted">

                                Diagnosed:{' '}

                                {
                                  formatDate(
                                    item.diagnosed_date
                                  )
                                }

                              </small>

                            )

                          }


                        </div>


                        {

                          item.status && (

                            <span

                              className={
                                item.status === 'active'
                                  ? 'badge bg-danger'
                                  : 'badge bg-secondary'
                              }

                            >

                              {item.status}

                            </span>

                          )

                        }


                      </div>


                    </div>

                  ))

              }


              {                           }

              {showMedicalModal && (

                <FormModal

                  title="Add Medical History"

                  onClose={() =>
                    setShowMedicalModal(false)
                  }

                  onSubmit={
                    handleMedicalSubmit
                  }

                >

                  <div className="row g-3">


                    <div className="col-12">

                      <label className="form-label">

                        Condition Name

                      </label>


                      <input

                        type="text"

                        className="form-control"

                        name="condition_name"

                        value={
                          medicalForm.condition_name
                        }

                        onChange={
                          handleMedicalChange
                        }

                        placeholder="e.g. Diabetes"

                        required

                      />

                    </div>


                    <div className="col-12">

                      <label className="form-label">

                        Description

                      </label>


                      <textarea

                        className="form-control"

                        name="description"

                        rows="3"

                        value={
                          medicalForm.description
                        }

                        onChange={
                          handleMedicalChange
                        }

                        placeholder="Describe the condition..."

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Diagnosed Date

                      </label>


                      <input

                        type="date"

                        className="form-control"

                        name="diagnosed_date"

                        value={
                          medicalForm.diagnosed_date
                        }

                        onChange={
                          handleMedicalChange
                        }

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Status

                      </label>


                      <select

                        className="form-select"

                        name="status"

                        value={
                          medicalForm.status
                        }

                        onChange={
                          handleMedicalChange
                        }

                      >

                        <option value="active">

                          Active

                        </option>


                        <option value="resolved">

                          Resolved

                        </option>

                      </select>

                    </div>


                  </div>

                </FormModal>

              )}


            </div>

          )}


          {                                                       }
          {               }
          {                                                       }

          {activeTab === 'allergies' && (

            <div>


              <div className="d-flex justify-content-between align-items-center mb-3">


                <div className="d-flex align-items-center gap-2">

                  <ShieldAlert size={20} />

                  <h5 className="mb-0">

                    Allergies

                  </h5>

                </div>


                <button

                  type="button"

                  className="btn btn-primary btn-sm d-flex align-items-center gap-1"

                  onClick={openAllergyModal}

                >

                  <Plus size={16} />

                  Add Allergy

                </button>


              </div>


              {

                allergies.length === 0

                  ?

                  <p className="text-muted">

                    No allergies recorded.

                  </p>

                  :

                  allergies.map((item) => (

                    <div

                      key={item.id}

                      className="border rounded p-3 mb-2"

                    >

                      <div className="d-flex justify-content-between">


                        <div>

                          <h6 className="mb-1">

                            {
                              item.allergy_name
                              || 'Allergy'
                            }

                          </h6>


                          {

                            item.reaction && (

                              <div>

                                <strong>
                                  Reaction:
                                </strong>{' '}

                                {item.reaction}

                              </div>

                            )

                          }


                          {

                            item.notes && (

                              <div className="text-muted mt-1">

                                {item.notes}

                              </div>

                            )

                          }

                        </div>


                        {

                          item.severity && (

                            <span

                              className={
                                item.severity === 'high'
                                  ? 'badge bg-danger'
                                  : item.severity === 'medium'
                                    ? 'badge bg-warning text-dark'
                                    : 'badge bg-secondary'
                              }

                            >

                              {item.severity}

                            </span>

                          )

                        }


                      </div>


                    </div>

                  ))

              }


              {                   }

              {showAllergyModal && (

                <FormModal

                  title="Add Allergy"

                  onClose={() =>
                    setShowAllergyModal(false)
                  }

                  onSubmit={
                    handleAllergySubmit
                  }

                >

                  <div className="row g-3">


                    <div className="col-12">

                      <label className="form-label">

                        Allergy Name

                      </label>


                      <input

                        type="text"

                        className="form-control"

                        name="allergy_name"

                        value={
                          allergyForm.allergy_name
                        }

                        onChange={
                          handleAllergyChange
                        }

                        placeholder="e.g. Penicillin"

                        required

                      />

                    </div>


                    <div className="col-12">

                      <label className="form-label">

                        Reaction

                      </label>


                      <input

                        type="text"

                        className="form-control"

                        name="reaction"

                        value={
                          allergyForm.reaction
                        }

                        onChange={
                          handleAllergyChange
                        }

                        placeholder="e.g. Skin rash"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Severity

                      </label>


                      <select

                        className="form-select"

                        name="severity"

                        value={
                          allergyForm.severity
                        }

                        onChange={
                          handleAllergyChange
                        }

                      >

                        <option value="low">

                          Low

                        </option>


                        <option value="medium">

                          Medium

                        </option>


                        <option value="high">

                          High

                        </option>

                      </select>

                    </div>


                    <div className="col-12">

                      <label className="form-label">

                        Notes

                      </label>


                      <textarea

                        className="form-control"

                        name="notes"

                        rows="3"

                        value={
                          allergyForm.notes
                        }

                        onChange={
                          handleAllergyChange
                        }

                        placeholder="Additional notes..."

                      />

                    </div>


                  </div>

                </FormModal>

              )}


            </div>

          )}


          {                                                       }
          {            }
          {                                                       }

          {activeTab === 'vitals' && (

            <div>


              <div className="d-flex justify-content-between align-items-center mb-3">


                <div className="d-flex align-items-center gap-2">

                  <HeartPulse size={20} />

                  <h5 className="mb-0">

                    Vitals

                  </h5>

                </div>


                <button

                  type="button"

                  className="btn btn-primary btn-sm d-flex align-items-center gap-1"

                  onClick={openVitalModal}

                >

                  <Plus size={16} />

                  Record Vitals

                </button>


              </div>


              {

                vitals.length === 0

                  ?

                  <p className="text-muted">

                    No vital records available.

                  </p>

                  :

                  vitals.map((item) => (

                    <div

                      key={item.id}

                      className="border rounded p-3 mb-2"

                    >

                      <div className="row g-3">


                        <div className="col-md-4">

                          <small className="text-muted">

                            Blood Pressure

                          </small>


                          <div>

                            {
                              item.blood_pressure
                              || '-'
                            }

                          </div>

                        </div>


                        <div className="col-md-4">

                          <small className="text-muted">

                            Temperature

                          </small>


                          <div>

                            {
                              item.temperature
                              || '-'
                            }

                            {
                              item.temperature
                                ? ' Â°C'
                                : ''
                            }

                          </div>

                        </div>


                        <div className="col-md-4">

                          <small className="text-muted">

                            Heart Rate

                          </small>


                          <div>

                            {
                              item.heart_rate
                              || '-'
                            }

                            {
                              item.heart_rate
                                ? ' bpm'
                                : ''
                            }

                          </div>

                        </div>


                        <div className="col-md-4">

                          <small className="text-muted">

                            Weight

                          </small>


                          <div>

                            {
                              item.weight
                              || '-'
                            }

                            {
                              item.weight
                                ? ' kg'
                                : ''
                            }

                          </div>

                        </div>


                        <div className="col-md-4">

                          <small className="text-muted">

                            Height

                          </small>


                          <div>

                            {
                              item.height
                              || '-'
                            }

                            {
                              item.height
                                ? ' cm'
                                : ''
                            }

                          </div>

                        </div>


                        <div className="col-md-4">

                          <small className="text-muted">

                            Oxygen Level

                          </small>


                          <div>

                            {
                              item.oxygen_level
                              || '-'
                            }

                            {
                              item.oxygen_level !== null &&
                              item.oxygen_level !== undefined &&
                              item.oxygen_level !== ''
                                ? '%'
                                : ''
                            }

                          </div>

                        </div>


                      </div>


                    </div>

                  ))

              }


              {                  }

              {showVitalModal && (

                <FormModal

                  title="Record Patient Vitals"

                  onClose={() =>
                    setShowVitalModal(false)
                  }

                  onSubmit={
                    handleVitalSubmit
                  }

                >

                  <div className="row g-3">


                    <div className="col-md-6">

                      <label className="form-label">

                        Temperature (Â°C)

                      </label>


                      <input

                        type="number"

                        step="0.1"

                        className="form-control"

                        name="temperature"

                        value={
                          vitalForm.temperature
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 36.8"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Blood Pressure

                      </label>


                      <input

                        type="text"

                        className="form-control"

                        name="blood_pressure"

                        value={
                          vitalForm.blood_pressure
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 120/80"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Heart Rate (bpm)

                      </label>


                      <input

                        type="number"

                        className="form-control"

                        name="heart_rate"

                        value={
                          vitalForm.heart_rate
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 72"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Weight (kg)

                      </label>


                      <input

                        type="number"

                        step="0.1"

                        className="form-control"

                        name="weight"

                        value={
                          vitalForm.weight
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 70"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Height (cm)

                      </label>


                      <input

                        type="number"

                        step="0.1"

                        className="form-control"

                        name="height"

                        value={
                          vitalForm.height
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 175"

                      />

                    </div>


                    <div className="col-md-6">

                      <label className="form-label">

                        Oxygen Level (%)

                      </label>


                      <input

                        type="number"

                        min="0"

                        max="100"

                        className="form-control"

                        name="oxygen_level"

                        value={
                          vitalForm.oxygen_level
                        }

                        onChange={
                          handleVitalChange
                        }

                        placeholder="e.g. 98"

                      />

                    </div>


                  </div>

                </FormModal>

              )}


            </div>

          )}


          {                                                       }
          {               }
          {                                                       }

          {activeTab === 'documents' && (

            <div>


              <div className="d-flex justify-content-between align-items-center mb-3">


                <div className="d-flex align-items-center gap-2">

                  <Upload size={20} />

                  <h5 className="mb-0">

                    Documents

                  </h5>

                </div>


                <button

                  type="button"

                  className="btn btn-primary btn-sm d-flex align-items-center gap-1"

                  onClick={openDocumentModal}

                >

                  <Plus size={16} />

                  Upload Document

                </button>


              </div>


              {

                documents.length === 0

                  ?

                  <p className="text-muted">

                    No documents available.

                  </p>

                  :

                  documents.map((item) => (

                    <div

                      key={item.id}

                      className="border rounded p-3 mb-2"

                    >

                      <div className="d-flex align-items-center gap-3">


                        <FileText size={20} />


                        <div>

                          <strong>

                            {
                              item.title
                              || item.file_name
                              || 'Document'
                            }

                          </strong>


                          <div className="text-muted small">

                            {
                              item.file_name
                              || '-'
                            }

                          </div>


                          {

                            item.file_type && (

                              <div className="text-muted small">

                                {item.file_type}

                              </div>

                            )

                          }

                        </div>


                      </div>


                    </div>

                  ))

              }


              {                    }

              {showDocumentModal && (

                <FormModal

                  title="Upload Patient Document"

                  onClose={() =>
                    setShowDocumentModal(false)
                  }

                  onSubmit={
                    handleDocumentSubmit
                  }

                >

                  <div className="row g-3">


                    <div className="col-12">

                      <label className="form-label">

                        Document Title

                      </label>


                      <input

                        type="text"

                        className="form-control"

                        name="title"

                        value={
                          documentForm.title
                        }

                        onChange={
                          handleDocumentTitleChange
                        }

                        placeholder="e.g. Previous Blood Test"

                        required

                      />

                    </div>


                    <div className="col-12">

                      <label className="form-label">

                        Select File

                      </label>


                      <input

                        type="file"

                        className="form-control"

                        accept=".pdf,.jpg,.jpeg,.png"

                        onChange={
                          handleDocumentChange
                        }

                        required

                      />


                      <div className="form-text">

                        Allowed: PDF, JPG, JPEG, PNG.
                        Maximum size: 5 MB.

                      </div>

                    </div>


                  </div>

                </FormModal>

              )}


            </div>

          )}


          {                                                       }
          {              }
          {                                                       }

          {activeTab === 'invoices' && (

            <table className="table">


              <thead>

                <tr>

                  <th>

                    Invoice

                  </th>


                  <th>

                    Amount

                  </th>


                  <th>

                    Status

                  </th>

                </tr>

              </thead>


              <tbody>

                {

                  invoices.length === 0

                    ?

                    (

                      <tr>

                        <td
                          colSpan="3"
                          className="text-muted"
                        >

                          No invoices

                        </td>

                      </tr>

                    )

                    :

                    invoices.map((item) => (

                      <tr key={item.id}>

                        <td>

                          {item.invoice_number}

                        </td>


                        <td>

                          {item.total_amount}

                        </td>


                        <td>

                          {item.status}

                        </td>

                      </tr>

                    ))

                }

              </tbody>


            </table>

          )}


        </div>


      </div>


    </div>

  )

}