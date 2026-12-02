import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, ArrowRight } from 'lucide-react'

import { getAppointments } from '../api/appointments.js'
import './dashboard-appointments.css'

const statusLabels = {
  waiting: 'Waiting',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default function DashboardAppointments({ date }) {
  const [appointments, setAppointments] = useState([])
  const [total, setTotal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true

    async function loadAppointments() {
      setLoading(true)
      setError('')
      setAppointments([])
      setTotal(null)

      try {
        const response = await getAppointments({
          date,
          page: 1,
        })

        const rows = response.data?.data

        if (!Array.isArray(rows)) {
          throw new Error('Unexpected appointments response.')
        }

        if (active) {
          setAppointments(rows.slice(0, 5))
          setTotal(
            response.data?.meta?.total ??
            response.data?.total ??
            null
          )
        }
      } catch (err) {
        if (active) {
          console.error('Dashboard appointments error:', err)
          setError('Unable to load appointments.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    if (date) {
      loadAppointments()
    } else {
      setLoading(false)
      setError('Appointment date is unavailable.')
    }

    return () => {
      active = false
    }
  }, [date, retry])

  return (
    <section
      className="ht-appointments-panel"
      aria-labelledby="dashboard-appointments-title"
      aria-busy={loading}
    >
      <div className="ht-panel-heading">
        <h2 id="dashboard-appointments-title">
          <CalendarCheck size={21} aria-hidden="true" />
          Today’s Appointments
        </h2>

        <Link className="ht-dashboard-view-all" to="/appointments">
          View All
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <p className="ht-panel-description">
        {date}
        {!loading && !error && total !== null
          ? ` · ${total} appointment${Number(total) === 1 ? '' : 's'}`
          : ''}
      </p>

      {loading ? (
        <div className="ht-appointments-state" role="status">
          <span
            className="spinner-border spinner-border-sm"
            aria-hidden="true"
          />
          Loading appointments...
        </div>
      ) : error ? (
        <div className="ht-appointments-state" role="alert">
          <span>{error}</span>

          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="ht-appointments-empty">
          <CalendarCheck size={32} aria-hidden="true" />
          <strong>No appointments today</strong>
          <span>Today’s bookings will appear here.</span>
        </div>
      ) : (
        <>
          <div
            className="ht-appointments-table-scroll"
            tabIndex={0}
            aria-label="Today's appointments table"
          >
            <table className="ht-appointments-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Patient Name</th>
                  <th scope="col">Time</th>
                  <th scope="col">Doctor</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>

              <tbody>
                {appointments.map((appointment, index) => {
                  const status = appointment.status
                  const knownStatus = Object.prototype.hasOwnProperty.call(
                    statusLabels,
                    status
                  )

                  return (
                    <tr key={appointment.id}>
                      <td>{index + 1}</td>

                      <td className="ht-appointment-patient">
                        {appointment.patient?.full_name || '—'}
                      </td>

                      <td className="ht-appointment-time">
                        {appointment.appointment_time || '—'}
                      </td>

                      <td>{appointment.doctor?.name || '—'}</td>

                      <td>
                        <span
                          className={
                            'ht-appointment-status ' +
                            `ht-appointment-status--${
                              knownStatus ? status : 'unknown'
                            }`
                          }
                        >
                          {knownStatus
                            ? statusLabels[status]
                            : status || 'Unknown'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {Number(total) > appointments.length && (
            <p className="ht-panel-footnote">
              Showing the first {appointments.length} appointments
              by appointment time. View All opens the appointments page.
            </p>
          )}
        </>
      )}
    </section>
  )
}