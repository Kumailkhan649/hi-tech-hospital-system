
import axiosClient from './axiosClient.js';

export function registerStaff(data) {
  return axiosClient.post('/auth/register', data);
}

export function getStaffDirectory(params = {}) {
  return axiosClient.get('/staff/directory', { params });
}

export function createStaffAccount(data) {
  return axiosClient.post('/staff/directory', data);
}

export function updateStaffAccount(id, data) {
  return axiosClient.patch(`/staff/directory/${id}`, data);
}

export function deleteStaffAccount(id) {
  return axiosClient.delete(`/users/${id}`);
}
