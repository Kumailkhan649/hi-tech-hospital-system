// HITECH_STEP53_LIVE_INVOICE_LOGO — Invoice Detail header only.
// Reads existing public hospital branding; never updates invoices or payments.
import { useCallback, useEffect, useState } from 'react';
import { getPublicHospitalBranding } from '../api/publicBranding.js';
import axiosClient from '../api/axiosClient.js';

const DEFAULT_LOGO = '/logo.png';
function safeLogoUrl(input) {
  if (typeof input !== 'string') return DEFAULT_LOGO;
  const raw = input.trim();
  if (!raw || /^(?:data|javascript|blob):/i.test(raw)) return DEFAULT_LOGO;
  try {
    const frontendOrigin = window.location.origin;
    const backendBase = new URL(axiosClient.defaults.baseURL || '/api', frontendOrigin);
    const isDefaultAsset = /^\/?(?:logo\.png|favicon\.ico)(?:[?#].*)?$/i.test(raw);
    const url = new URL(raw, isDefaultAsset ? frontendOrigin : backendBase.origin + '/');
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return DEFAULT_LOGO;
    return url.href;
  } catch {
    return DEFAULT_LOGO;
  }
}

export default function InvoiceSettingsLogo({ src: _oldSrc, onError: _oldError, alt: _oldAlt, ...props }) {
  const [logoUrl, setLogoUrl] = useState(null);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [cannotLoad, setCannotLoad] = useState(false);

  const reload = useCallback(async () => {
    try {
      const branding = await getPublicHospitalBranding();
      setLogoUrl(safeLogoUrl(branding?.logo_url || DEFAULT_LOGO));
    } catch {
      setLogoUrl(DEFAULT_LOGO);
    }
    setFallbackUsed(false);
    setCannotLoad(false);
  }, []);

  useEffect(() => {
    reload();
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    window.addEventListener('hospital-branding-updated', reload);
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('hospital-branding-updated', reload);
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload]);

  if (!logoUrl || cannotLoad) return null;
  return (
    <img
      {...props}
      src={logoUrl}
      alt="Hi Tech Diagnostic Centre logo"
      onError={() => {
        if (!fallbackUsed && logoUrl !== DEFAULT_LOGO) {
          setFallbackUsed(true);
          setLogoUrl(DEFAULT_LOGO);
        } else {
          setCannotLoad(true); // Never show the broken-image icon or alt fragment.
        }
      }}
    />
  );
}
