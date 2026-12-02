const colorMap = {
  blue: { bg: '#EFF4FF', fg: '#2563EB' },
  green: { bg: '#ECFDF3', fg: '#16A34A' },
  red: { bg: '#FEF2F2', fg: '#DC2626' },
  purple: { bg: '#F5F3FF', fg: '#7C3AED' },
  orange: { bg: '#FFF7ED', fg: '#EA580C' },
}

export default function StatCard({ icon: Icon, label, value, color = 'blue' }) {
  const c = colorMap[color] || colorMap.blue
  return (
    <div className="bg-white border rounded-3 p-3 d-flex align-items-center gap-3 h-100">
      <div
        className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
        style={{ width: 44, height: 44, background: c.bg, color: c.fg }}
      >
        <Icon size={20} />
      </div>
      <div>
        <p className="text-muted small mb-0">{label}</p>
        <p className="fs-4 fw-bold text-brand-navy mb-0">{value}</p>
      </div>
    </div>
  )
}