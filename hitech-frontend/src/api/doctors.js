import axiosClient from './axiosClient.js'
import { singleFlightRead } from './singleFlightRead.js'

export function getDoctors() {
  return singleFlightRead('doctors:list', () => axiosClient.get('/doctors'))
}

export function createDoctor(data) {
  return axiosClient.post('/doctors', data)
}

export function updateDoctor(id, data) {
  return axiosClient.put(`/doctors/${id}`, data)
}

// HITECH_DOCTOR_PHOTO_V1
export function getDoctorPhoto(id) {
  return axiosClient.get(`/doctors/${id}/photo`, { responseType: 'blob' })
}

// HITECH_PHOTO_PENCIL_CANVAS_V3: authenticated image bytes through JSON.
export function getDoctorPhotoData(id) {
  return singleFlightRead(`doctors:photo-data:${encodeURIComponent(id)}`, () =>
    axiosClient.get(`/doctors/${id}/photo`, {
      params: { format: 'data' },
      headers: { Accept: 'application/json' }
    })
  )
}

export function uploadDoctorPhoto(id, photo) {
  const formData = new FormData()
  formData.append('photo', photo)
  return axiosClient.post(`/doctors/${id}/photo`, formData)
}

export function removeDoctorPhoto(id) {
  return axiosClient.delete(`/doctors/${id}/photo`)
}

export function suspendDoctor(id) {
  return axiosClient.delete(`/doctors/${id}`)
}