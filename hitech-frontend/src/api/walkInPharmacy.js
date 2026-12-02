import axiosClient from './axiosClient.js';

// HITECH_STEP32_SAFE_WALKIN_SALES_V1
export const createWalkInPharmacyBill = (payload) =>
  axiosClient.post('/dispensing/walk-in-bills', payload);

export const updateMedicineOtcStatus = (medicineId, isOtc) =>
  axiosClient.put(`/medicines/${medicineId}/otc`, {
    is_otc: isOtc,
    review_confirmed: true
  });
