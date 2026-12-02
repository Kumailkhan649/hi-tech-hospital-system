
import axiosClient from './axiosClient.js';

export async function getPublicHospitalBranding() {
  const response = await axiosClient.get(
    '/public-hospital-branding'
  );

return response.data?.data || {};
}
