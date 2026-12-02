import axiosClient from './axiosClient.js'

export function getDepartments() {
  return axiosClient.get('/departments')
}

export function createDepartment(data) {
  return axiosClient.post('/departments', data)
}

export function updateDepartment(id, data) {
  return axiosClient.put(`/departments/${id}`, data)
}

export function deactivateDepartment(id) {
  return axiosClient.delete(`/departments/${id}`)
}