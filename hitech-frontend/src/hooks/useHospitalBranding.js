
import { useEffect, useState } from 'react';

import {
  BRANDING_UPDATED_EVENT,
  DEFAULT_BRANDING,
  getHospitalBranding
} from '../api/hospitalBranding.js';

export default function useHospitalBranding() {
  const [branding, setBranding] = useState(DEFAULT_BRANDING);

useEffect(() => {
    let active = true;

async function loadBranding() {
      try {
        const next = await getHospitalBranding();

if (active) {
          setBranding(next);
        }
      } catch (error) {

console.error(
          'Could not load hospital branding:',
          error
        );
      }
    }

loadBranding();

window.addEventListener(
      BRANDING_UPDATED_EVENT,
      loadBranding
    );

return () => {
      active = false;

window.removeEventListener(
        BRANDING_UPDATED_EVENT,
        loadBranding
      );
    };
  }, []);

return branding;
}
