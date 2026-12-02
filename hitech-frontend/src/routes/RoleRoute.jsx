import { useAuth } from '../context/AuthContext.jsx'
import AccessDenied from '../pages/AccessDenied.jsx'

function normalizeRole(role) {

if (!role) return null

const roleSlug =
    typeof role === 'object'
      ? role.slug
      : role

if (roleSlug === 'super-admin') {
    return 'admin'
  }

return roleSlug
}

export default function RoleRoute({ allowedRoles = [], children }) {

const { user } = useAuth()

const userRole = normalizeRole(user?.role)

const hasAccess = allowedRoles.includes(userRole)

return hasAccess
    ? children
    : <AccessDenied />
}