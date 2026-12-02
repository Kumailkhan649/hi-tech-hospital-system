import { Link } from 'react-router-dom'

export default function Breadcrumb({ current }) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted small mb-2">
      <Link to="/dashboard" className="text-muted text-decoration-none">Dashboard</Link>
      <span>›</span>
      <span className="text-brand-navy fw-semibold">{current}</span>
    </div>
  )
}