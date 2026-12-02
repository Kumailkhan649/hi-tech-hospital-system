
import axiosClient from './axiosClient.js';

export const getPhysiotherapyPlans = (params = {}) =>
  axiosClient.get('/physiotherapy-plans', { params });

export const createPhysiotherapyPlan = (data) =>
  axiosClient.post('/physiotherapy-plans', data);

export const updatePhysiotherapyPlan = (id, data) =>
  axiosClient.put(`/physiotherapy-plans/${id}`, data);

export const createSession = (id, data) =>
  axiosClient.post(`/physiotherapy-plans/${id}/sessions`, data);

export const updatePhysioSession = (id, data) =>
  axiosClient.put(`/physiotherapy-sessions/${id}`, data);

export const getPhysioDashboard = (params = {}) =>
  axiosClient.get('/physiotherapy/dashboard', { params });

export const getPhysioDetail = (id) =>
  axiosClient.get(`/physiotherapy/dashboard/plans/${id}`);

export const searchPhysioPatients = (search) =>
  axiosClient.get('/physiotherapy/dashboard/patients', {
    params: { search }
  });

export const getPhysioTherapists = () =>
  axiosClient.get('/physiotherapy/dashboard/therapists');
