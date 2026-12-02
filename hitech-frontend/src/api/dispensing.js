
import axiosClient from './axiosClient.js';

export function getDispensingHistory(params = {}) {
  return axiosClient.get('/dispensing', { params });
}

export function createDispensing(data) {
  return axiosClient.post('/dispensing', data);
}

export function createBatchDispensing(data) {
  return axiosClient.post('/dispensing/batch', data);
}

export function createPharmacyInvoice(data) {
  return axiosClient.post('/dispensing/bills', data);
}

export function getPharmacyBill(invoiceId) {
  return axiosClient.get(`/dispensing/bills/${invoiceId}`);
}

export function recordPharmacyPayment(invoiceId, data) {
  return axiosClient.post(
    `/dispensing/bills/${invoiceId}/payments`,
    data
  );
}

export function getPharmacyCollection(invoiceId) {
  return axiosClient.get(
    `/dispensing/bills/${invoiceId}/collection`
  );
}

export function confirmPharmacyCollection(invoiceId) {
  return axiosClient.post(
    `/dispensing/bills/${invoiceId}/confirm-collection`,
    { handover_confirmed: true }
  );
}

// STEP60B: Server authorizes Super Admin and validates invoice/stock integrity.
export function cancelDispensing(recordId, payload) {
  return axiosClient.delete(`/dispensing/${recordId}`, { data: payload });
}
