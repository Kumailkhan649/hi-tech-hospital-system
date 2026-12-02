import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

// HITECH_PRIVATE_VIEWER_STEP8: redirect ONLY the restricted viewer role.
// Normal Admin, Super Admin, Doctor, Cashier and other roles are unaffected.
export default function PrivateViewerNavigationGuard() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const rawRole = user?.role
  const roleSlug = typeof rawRole === 'object' ? rawRole?.slug : rawRole
  if (roleSlug !== 'private_patient_viewer') return null
  if (pathname === '/login' || pathname.startsWith('/private-viewer')) return null
  return <Navigate to="/private-viewer" replace />
}