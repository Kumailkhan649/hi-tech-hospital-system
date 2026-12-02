import axiosClient from './axiosClient.js'

export function createConsultation(appointmentId, data) {
  return axiosClient.post(`/appointments/${appointmentId}/consultation`, data)
}

export function getConsultation(id) {
  return axiosClient.get(`/consultations/${id}`)
}

export function updateConsultation(id, data) {
  return axiosClient.put(`/consultations/${id}`, data)
}