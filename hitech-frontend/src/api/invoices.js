import axiosClient from './axiosClient.js'

export function getInvoices(params = {}) {
  return axiosClient.get('/invoices', { params })
}

export function getInvoice(id) {
  return axiosClient.get(`/invoices/${id}`)
}

export function searchInvoicePatients(params = {}) {
  return axiosClient.get('/invoices/patient-lookup', { params })
}

export function createInvoice(data) {
  return axiosClient.post('/invoices', data)
}

export function updateInvoice(id, data) {
  return axiosClient.put(`/invoices/${id}`, data)
}

export function collectPayment(invoiceId, data) {
  return axiosClient.post(`/invoices/${invoiceId}/payments`, data)
}

export function refundPayment(paymentId, data) {
  return axiosClient.post(`/payments/${paymentId}/refund`, data)
}