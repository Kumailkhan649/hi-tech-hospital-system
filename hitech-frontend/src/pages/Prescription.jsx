import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import axiosClient from '../api/axiosClient.js'
import { createPrescription, getPrescriptions } from '../api/prescriptions.js'

const emptyForm = {
  medicine_id: '',
  medicine_name: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
}

export default function Prescription() {
  const { consultationId } = useParams()
  const navigate = useNavigate()

  const [prescriptions, setPrescriptions] = useState([])
  const [medicines, setMedicines] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(false)
  const [loadingMedicines, setLoadingMedicines] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadData()
    loadMedicines()
  }, [consultationId])

  async function loadData() {
    try {
      setError('')

      const response = await getPrescriptions(consultationId)

      const data =
        response.data?.data ??
        response.data?.prescriptions ??
        response.data ??
        []

      setPrescriptions(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error(error)

      setError(
        error.response?.data?.message ||
        'Could not load prescriptions.'
      )
    }
  }

  async function loadMedicines() {
    try {
      setLoadingMedicines(true)

      const response = await axiosClient.get('/medicines', {
        params: {
          per_page: 100,
        },
      })

      const data = response.data?.data ?? []

      setMedicines(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error(error)

      setError(
        error.response?.data?.message ||
        'Could not load medicines.'
      )
    } finally {
      setLoadingMedicines(false)
    }
  }

  function handleChange(e) {
    const { name, value } = e.target

    if (name === 'medicine_id') {
      const selectedMedicine = medicines.find(
        medicine => String(medicine.id) === String(value)
      )

      setForm(prev => ({
        ...prev,
        medicine_id: value,
        medicine_name: selectedMedicine?.name || '',
      }))

      return
    }

    setForm(prev => ({
      ...prev,
      [name]: value,
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()

    if (!form.medicine_id) {
      setError('Please select a medicine.')
      return
    }

    try {
      setLoading(true)
      setError('')

      await createPrescription(
        consultationId,
        form
      )

      setForm(emptyForm)

      await loadData()
    } catch (error) {
      console.error(error)

      setError(
        error.response?.data?.message ||
        'Prescription save failed.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between mb-4">
        <div>
          <h1 className="fs-3 fw-bold text-brand-navy">
            Prescription
          </h1>

          <p className="text-muted">
            Patient medicines
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary d-flex align-items-center gap-2"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="card border-0 shadow-sm p-4"
      >
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label">
              Medicine
            </label>

            <select
              className="form-select"
              name="medicine_id"
              value={form.medicine_id}
              onChange={handleChange}
              required
              disabled={loadingMedicines || loading}
            >
              <option value="">
                {loadingMedicines
                  ? 'Loading medicines...'
                  : 'Select medicine'}
              </option>

              {medicines.map(medicine => (
                <option
                  key={medicine.id}
                  value={medicine.id}
                >
                  {medicine.name}
                  {medicine.quantity !== undefined
                    ? ` — Stock: ${medicine.quantity}`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label">
              Dosage
            </label>

            <input
              className="form-control"
              name="dosage"
              value={form.dosage}
              onChange={handleChange}
              placeholder="e.g. 500mg"
              disabled={loading}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label">
              Frequency
            </label>

            <input
              className="form-control"
              name="frequency"
              placeholder="1-0-1"
              value={form.frequency}
              onChange={handleChange}
              disabled={loading}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label">
              Duration
            </label>

            <input
              className="form-control"
              name="duration"
              placeholder="5 days"
              value={form.duration}
              onChange={handleChange}
              disabled={loading}
            />
          </div>

          <div className="col-12">
            <label className="form-label">
              Instructions
            </label>

            <textarea
              className="form-control"
              rows="4"
              name="instructions"
              value={form.instructions}
              onChange={handleChange}
              placeholder="Instructions for the patient..."
              disabled={loading}
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary mt-4 d-flex align-items-center gap-2"
          disabled={loading || loadingMedicines}
        >
          <Save size={16} />

          {loading
            ? 'Saving...'
            : 'Save Prescription'}
        </button>
      </form>

      <div className="card mt-4 border-0 shadow-sm">
        <div className="card-body">
          <h5>
            Medicines
          </h5>

          {prescriptions.length === 0 ? (
            <p className="text-muted">
              No prescriptions added.
            </p>
          ) : (
            prescriptions.map(item => (
              <div
                key={item.id}
                className="border rounded p-3 mt-2"
              >
                <strong>
                  {item.medicine?.name || item.medicine_name}
                </strong>

                <div className="mt-1">
                  {item.dosage && (
                    <span>
                      {item.dosage}
                    </span>
                  )}

                  {item.frequency && (
                    <span>
                      {' - '}
                      {item.frequency}
                    </span>
                  )}

                  {item.duration && (
                    <span>
                      {' - '}
                      {item.duration}
                    </span>
                  )}
                </div>

                {item.instructions && (
                  <div className="text-muted mt-2">
                    {item.instructions}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}