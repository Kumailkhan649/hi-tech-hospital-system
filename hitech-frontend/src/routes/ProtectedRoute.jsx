
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute({ children }) {
  const { user, sessionStatus, verifySession } = useAuth()

  if (sessionStatus === 'checking') {
    return (
      <div role="status" aria-live="polite">
        Verifying your session...
      </div>
    )
  }

  if (sessionStatus === 'unavailable') {
    return (
      <div role="alert">
        <p>Unable to verify your session. Check your connection.</p>
        <button type="button" onClick={verifySession}>
          Retry
        </button>
      </div>
    )
  }

  if (sessionStatus !== 'authenticated' || !user) {
    return <Navigate to="/login" replace />
  }

  return children
}
