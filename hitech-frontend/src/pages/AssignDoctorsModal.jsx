import { useState, useEffect } from 'react'
import { getUsersByRole, updateUser } from '../api/users.js'
import { requestSiteAlert } from '../components/siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


export default function AssignDoctorsModal({ department, onClose }) {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState(null)

  useEffect(() => {
    loadDoctors()
  }, [])

  async function loadDoctors() {
    setLoading(true)
    setError('')
    try {
      const res = await getUsersByRole('doctor')
      setDoctors(res.data)
    } catch (err) {
      setError('Could not load doctors.')
    } finally {
      setLoading(false)
    }
  }

  async function toggleAssign(doctorUser, assign) {
    setSavingId(doctorUser.id)
    try {
      await updateUser(doctorUser.id, { department_id: assign ? department.id : null })
      loadDoctors()
    } catch (err) {
      requestSiteAlert('Could not update doctor department.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title text-brand-navy">Assign Doctors — {department.name}</h5>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            {loading && <p className="text-muted">Loading doctors...</p>}
            {error && <div className="alert alert-danger">{error}</div>}
            {!loading && !error && (
              <div className="list-group">
                {doctors.map((d) => {
                  const isAssigned = d.department_id === department.id
                  return (
                    <div key={d.id} className="list-group-item d-flex justify-content-between align-items-center">
                      <div>
                        <div className="fw-semibold">{d.name}</div>
                        <div className="text-muted small">{d.email}</div>
                      </div>
                      <button
                        className={`btn btn-sm ${isAssigned ? 'btn-outline-danger' : 'btn-outline-primary'}`}
                        disabled={savingId === d.id}
                        onClick={() => toggleAssign(d, !isAssigned)}
                      >
                        {isAssigned ? 'Remove' : 'Assign'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}