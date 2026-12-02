import axiosClient from './axiosClient.js'
import { singleFlightRead } from './singleFlightRead.js'

export function getDoctorSchedules(doctorId) {
  return singleFlightRead(`doctors:schedules:${encodeURIComponent(doctorId)}`, () =>
    axiosClient.get(`/doctors/${doctorId}/schedules`)
  )
}

export function createDoctorSchedule(doctorId, data) {
  return axiosClient.post(`/doctors/${doctorId}/schedules`, data)
}

export function updateDoctorSchedule(scheduleId, data) {
  return axiosClient.put(`/doctor-schedules/${scheduleId}`, data)
}

export function deleteDoctorSchedule(scheduleId) {
  return axiosClient.delete(`/doctor-schedules/${scheduleId}`)
}