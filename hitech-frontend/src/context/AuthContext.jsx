
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import axiosClient from '../api/axiosClient.js'
import { singleFlightRead } from '../api/singleFlightRead.js'

const AuthContext = createContext(null)

function normalizeUser(userData) {
  const role = userData.role
  const roleData = role && typeof role === 'object' ? role : null

  return {
    ...userData,
    role: roleData ? roleData.slug : role,
    permissions: roleData?.permissions || userData.permissions || []
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [sessionStatus, setSessionStatus] = useState('checking')
  const verificationId = useRef(0)

  const verifySession = useCallback(async () => {
    const requestId = ++verificationId.current
    const token = localStorage.getItem('token')

    if (!token) {
      localStorage.removeItem('user')
      setUser(null)
      setSessionStatus('unauthenticated')
      return
    }

    setSessionStatus('checking')

    try {
      const response = await singleFlightRead('auth:me', () => axiosClient.get('/auth/me'))

      if (requestId !== verificationId.current) return

      if (!response.data?.user) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setUser(null)
        setSessionStatus('unauthenticated')
        return
      }

      const normalizedUser = normalizeUser(response.data.user)

      localStorage.setItem('user', JSON.stringify(normalizedUser))
      setUser(normalizedUser)
      setSessionStatus('authenticated')
    } catch (error) {
      if (requestId !== verificationId.current) return

      const status = error.response?.status

      if (status === 401 || status === 403) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setUser(null)
        setSessionStatus('unauthenticated')
      } else {
        setUser(null)
        setSessionStatus('unavailable')
      }
    }
  }, [])

  useEffect(() => {
    void verifySession()

    return () => {
      verificationId.current += 1
    }
  }, [verifySession])

  function login(userData, token) {
    verificationId.current += 1

    const normalizedUser = normalizeUser(userData)

    localStorage.setItem('user', JSON.stringify(normalizedUser))
    localStorage.setItem('token', token)

    setUser(normalizedUser)
    setSessionStatus('authenticated')
  }

  function logout() {
    verificationId.current += 1

    localStorage.removeItem('user')
    localStorage.removeItem('token')

    setUser(null)
    setSessionStatus('unauthenticated')
  }

  return (
    <AuthContext.Provider
      value={{ user, login, logout, sessionStatus, verifySession }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
