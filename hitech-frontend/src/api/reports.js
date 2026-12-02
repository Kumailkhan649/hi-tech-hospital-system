import axiosClient from './axiosClient.js'

export function getDashboardReport(params = {}) {
  return axiosClient.get('/reports/dashboard', { params })
}

export function getPatientsReport() {
  return axiosClient.get('/reports/patients')
}

export function getAppointmentsReport() {
  return axiosClient.get('/reports/appointments')
}

export function getRevenueReport() {
  return axiosClient.get('/reports/revenue')
}

export function getPharmacyReport() {
  return axiosClient.get('/reports/pharmacy')
}

export function getLaboratoryReport() {
  return axiosClient.get('/reports/laboratory')
}

export function getRadiologyReport() {
  return axiosClient.get('/reports/radiology')
}