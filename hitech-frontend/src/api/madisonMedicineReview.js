import axiosClient from './axiosClient.js';

export function getMadisonMedicineReview(params = {}) {
  return axiosClient.get('/madison-medicines/review', { params });
}

export function updateMadisonMedicineReview(id, data) {
  return axiosClient.patch(`/madison-medicines/review/${id}`, data);
}

export function deleteMadisonMedicineReview(id) {
  return axiosClient.delete(`/madison-medicines/review/${id}`);
}