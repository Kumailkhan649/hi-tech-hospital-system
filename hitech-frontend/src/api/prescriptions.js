// HITECH_STEP30_REGISTERED_PHARMACY_PATIENTS_V1

import axiosClient from './axiosClient.js';

export function getPrescriptions(consultationId) {
  return axiosClient.get(
    `/consultations/${consultationId}/prescriptions`
  );
}

export function createPrescription(consultationId, data) {
  return axiosClient.post(
    `/consultations/${consultationId}/prescriptions`,
    data
  );
}

export function updatePrescription(id, data) {
  return axiosClient.put(`/prescriptions/${id}`, data);
}

export function deletePrescription(id) {
  return axiosClient.delete(`/prescriptions/${id}`);
}

export function searchDispensingPatients(search) {
  return axiosClient.get('/dispensing/registered-patients', {
    params: { search }
  });
}

export function getPatientPrescriptions(patientId) {
  return axiosClient.get(
    `/dispensing/patients/${patientId}/prescriptions`
  );
}
