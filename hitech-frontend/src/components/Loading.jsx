export default function Loading({ text = 'Loading...' }) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted py-3">
      <div className="spinner-border spinner-border-sm text-brand-navy" role="status"></div>
      <span>{text}</span>
    </div>
  )
}