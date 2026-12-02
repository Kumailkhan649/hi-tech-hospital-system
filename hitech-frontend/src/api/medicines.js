
import axiosClient from './axiosClient.js';

export function getMedicines(params = {}) {
  return axiosClient.get('/medicines', { params });
}

export function createMedicine(data) {
  return axiosClient.post('/medicines', data);
}

export function updateMedicine(id, data) {
  return axiosClient.put(`/medicines/${id}`, data);
}

export function deleteMedicine(id) {
  return axiosClient.delete(`/medicines/${id}`);
}

export function receiveMedicineStock(id, quantity) {
  return axiosClient.post(`/medicines/${id}/receive-stock`, { quantity });
}

export function getMedicineStockHistory(id, params = {}) {
  return axiosClient.get(`/medicines/${id}/stock-history`, { params });
}

// HITECH_DISPENSING_SAVED_SETTINGS_V2: inventory update, not a bill write.
export function saveDispensingMedicineSettings(id, data) {
  return axiosClient.patch(`/medicines/${id}/dispensing-settings`, data);
}
