import axiosClient from './axiosClient.js'

export function getPatients(params = {}) {
  return axiosClient.get('/patients', { params })
}

export function getPatient(id) {
  return axiosClient.get(`/patients/${id}`)
}

export function createPatient(data) {
  return axiosClient.post('/patients', data)
}

export function updatePatient(id, data) {
  return axiosClient.put(`/patients/${id}`, data)
}

export function deletePatient(id) {
  return axiosClient.delete(`/patients/${id}`)
}

export function getPatientAllergies(id) {
  return axiosClient.get(`/patients/${id}/allergies`)
}

export function createPatientAllergy(patientId, data) {
  return axiosClient.post(
    `/patients/${patientId}/allergies`,
    data
  )
}

export function updatePatientAllergy(
  patientId,
  allergyId,
  data
) {
  return axiosClient.put(
    `/patients/${patientId}/allergies/${allergyId}`,
    data
  )
}

export function deletePatientAllergy(
  patientId,
  allergyId
) {
  return axiosClient.delete(
    `/patients/${patientId}/allergies/${allergyId}`
  )
}

export function getPatientVitals(id) {
  return axiosClient.get(`/patients/${id}/vitals`)
}

export function createPatientVital(patientId, data) {
  return axiosClient.post(
    `/patients/${patientId}/vitals`,
    data
  )
}

export function updatePatientVital(
  patientId,
  vitalId,
  data
) {
  return axiosClient.put(
    `/patients/${patientId}/vitals/${vitalId}`,
    data
  )
}

export function deletePatientVital(
  patientId,
  vitalId
) {
  return axiosClient.delete(
    `/patients/${patientId}/vitals/${vitalId}`
  )
}

export function getPatientMedicalHistories(id) {
  return axiosClient.get(
    `/patients/${id}/medical-histories`
  )
}

export function createPatientMedicalHistory(
  patientId,
  data
) {
  return axiosClient.post(
    `/patients/${patientId}/medical-histories`,
    data
  )
}

export function updatePatientMedicalHistory(
  patientId,
  historyId,
  data
) {
  return axiosClient.put(
    `/patients/${patientId}/medical-histories/${historyId}`,
    data
  )
}

export function deletePatientMedicalHistory(
  patientId,
  historyId
) {
  return axiosClient.delete(
    `/patients/${patientId}/medical-histories/${historyId}`
  )
}

export function getPatientDocuments(id) {
  return axiosClient.get(
    `/patients/${id}/documents`
  )
}

export function uploadPatientDocument(
  patientId,
  formData
) {
  return axiosClient.post(
    `/patients/${patientId}/documents`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    }
  )
}

export function updatePatientDocument(
  patientId,
  documentId,
  formData
) {
  return axiosClient.post(
    `/patients/${patientId}/documents/${documentId}`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    }
  )
}

export function deletePatientDocument(
  patientId,
  documentId
) {
  return axiosClient.delete(
    `/patients/${patientId}/documents/${documentId}`
  )
}