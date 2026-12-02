
import axiosClient from './axiosClient.js';
import { singleFlightRead } from './singleFlightRead.js';

export const BRANDING_UPDATED_EVENT = 'hospital-branding-updated';

export const DEFAULT_BRANDING = {
  hospital_name: 'Hi Tech Diagnostic Centre',
  logo_url: '/logo.png',
  address: '',
  phone: '',
  email: '',
  website: '',
  currency: 'PKR',
  receipt_footer_text: ''
};

export async function getHospitalBranding() {
  const response = await singleFlightRead('hospital:branding', () => axiosClient.get('/hospital-branding'));

const data = response.data?.data || {};

return {
    ...DEFAULT_BRANDING,
    ...data,
    logo_url: data.logo_url || DEFAULT_BRANDING.logo_url
  };
}

export function notifyHospitalBrandingUpdated() {
  window.dispatchEvent(
    new Event(BRANDING_UPDATED_EVENT)
  );
}
