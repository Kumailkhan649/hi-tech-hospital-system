import axiosClient from './axiosClient.js'

export function loginRequest(email, password) {
  return axiosClient.post('/auth/login', { email, password })
}

export function logoutRequest() {
  return axiosClient.post('/auth/logout')
}