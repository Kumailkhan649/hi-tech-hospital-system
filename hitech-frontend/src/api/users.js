import axiosClient from './axiosClient.js'

export function getUsersByRole(role) {
  return axiosClient.get('/users', { params: { role } })
}

export function getUsers(params = {}) {
  return axiosClient.get('/users', { params })
}

export function updateUser(id, data) {
  return axiosClient.put(`/users/${id}`, data)
}