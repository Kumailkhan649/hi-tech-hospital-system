
import axios from 'axios'

const configuredBaseURL = import.meta.env.VITE_API_BASE_URL?.trim()

const baseURL =
  configuredBaseURL ||
  (import.meta.env.PROD
    ? '/api'
    : 'http://127.0.0.1:8000/api')

const axiosClient = axios.create({
  baseURL
})

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')

if (token && config.url !== '/auth/login') {
    config.headers.Authorization = `Bearer ${token}`
  }

return config
})

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      error.config?.url !== '/auth/login'
    ) {
      const token = localStorage.getItem('token')
      const sentAuthorization = error.config?.headers?.Authorization

if (token && sentAuthorization === `Bearer ${token}`) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        window.location.replace('/login')
      }
    }

return Promise.reject(error)
  }
)

export default axiosClient
