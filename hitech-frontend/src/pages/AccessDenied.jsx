import { Link } from 'react-router-dom'

export default function AccessDenied() {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center vh-100 text-center px-3">
      <h1 className="text-brand-navy fs-2 mb-2">Access Denied</h1>
      <p className="text-muted mb-4">You don't have permission to view this page.</p>
      <Link to="/dashboard" className="btn btn-primary">Back to Dashboard</Link>
    </div>
  )
}