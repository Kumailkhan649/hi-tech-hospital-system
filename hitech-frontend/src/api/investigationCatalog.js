import axiosClient from './axiosClient.js';

export function getInvestigationCatalog(params = {}) {
  return axiosClient.get('/investigation-catalog', { params });
}