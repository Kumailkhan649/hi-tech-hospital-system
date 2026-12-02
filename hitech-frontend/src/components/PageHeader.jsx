export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
      <div>
        <h1 className="fs-3 fw-bold text-brand-navy mb-1">{title}</h1>
        <p className="text-muted mb-0">{subtitle}</p>
      </div>
      {action}
    </div>
  )
}