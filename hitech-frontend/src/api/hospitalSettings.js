import axiosClient from './axiosClient.js'

export function getHospitalSettings() {
  return axiosClient.get('/hospital-settings')
}

export function updateHospitalSettings(data) {
  return axiosClient.put('/hospital-settings', data)
}

export function uploadHospitalLogo(file) {
  const data = new FormData();
  data.append('logo', file);

return axiosClient.post('/hospital-settings/logo', data);
}
