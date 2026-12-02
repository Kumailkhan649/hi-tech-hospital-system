import axiosClient from './axiosClient.js'
import { singleFlightRead } from './singleFlightRead.js'


export function getAppointments(params = {}) {
  // In-flight only: pagination, date, search and status remain part of the key.
  const key = `appointments:list:${JSON.stringify(params)}`
  return singleFlightRead(key, () => axiosClient.get('/appointments', { params }))
}


export function getAppointment(id) {

  return axiosClient.get(
    `/appointments/${id}`
  )

}


export function createAppointment(data) {

  return axiosClient.post(
    '/appointments',
    data
  )

}


export function updateAppointment(id, data) {

  return axiosClient.put(
    `/appointments/${id}`,
    data
  )

}


export function deleteAppointment(id) {

  return axiosClient.delete(
    `/appointments/${id}`
  )

}


export function createConsultation(appointmentId, data) {

  return axiosClient.post(
    `/appointments/${appointmentId}/consultation`,
    data
  )

}