// HITECH_PRIVATE_VIEWER_FINAL_UNIFIED — same public hospital-branding endpoint as the hospital system.
// The restricted viewer never calls /hospital-branding (Admin-only).
import { useCallback, useEffect, useState } from 'react'
import axiosClient from '../api/axiosClient.js'

const DEFAULT_NAME = 'Hi Tech Diagnostic Centre'
const DEFAULT_TAGLINE = 'Care Today, Healthier Tomorrow.'

function unwrap(payload) {
  const root = payload?.data ?? payload ?? {}
  return root?.data ?? root
}
function getObjectValues(root) {
  return [root?.branding, root?.hospital, root?.settings, root?.hospital_branding, root]
    .filter(part => part && typeof part === 'object' && !Array.isArray(part))
}
function firstString(items, keys) {
  for (const item of items) {
    for (const key of keys) {
      if (typeof item?.[key] === 'string' && item[key].trim()) return item[key].trim()
    }
  }
  return null
}
function safeImageUrl(input) {
  if (!input || typeof input !== 'string') return null
  const path = input.trim().replace(/\\/g, '/')
  if (!path || /^(javascript|data|blob|file):/i.test(path) || path.startsWith('//')) return null
  if (/^https?:\/\//i.test(path)) return path
  if (path.includes('..')) return null
  try {
    const apiBase = axiosClient?.defaults?.baseURL || '/api'
    const absolute = new URL(apiBase, window.location.origin)
    const rootPath = absolute.pathname.replace(/\/api\/?$/, '/')
    const rawPath = path.replace(/^\/+/, '').replace(/^public\//i, 'storage/')
    return new URL(rootPath.replace(/\/$/, '') + '/' + rawPath, absolute.origin).href
  } catch { return null }
}

export function ViewerBrand() {
  const [brand, setBrand] = useState({ name: DEFAULT_NAME, tagline: DEFAULT_TAGLINE, logo: null })
  const [failedLogo, setFailedLogo] = useState(false)
  const reload = useCallback(async () => {
    try {
      const response = await axiosClient.get('/public-hospital-branding', {
        params: { _viewer_brand_refresh: Date.now() },
      })
      const root = unwrap(response?.data ?? response)
      const objects = getObjectValues(root)
      const name = firstString(objects, ['hospital_name', 'name', 'hospitalName', 'title']) || DEFAULT_NAME
      const tagline = firstString(objects, ['tagline', 'slogan', 'hospital_tagline', 'subtitle']) || DEFAULT_TAGLINE
      const logo = safeImageUrl(firstString(objects, [
        'logo_url', 'hospital_logo_url', 'public_logo_url', 'logoUrl', 'logo_path', 'hospital_logo', 'logo', 'brand_logo'
      ]))
      setBrand({ name, tagline, logo })
      setFailedLogo(false)
    } catch {
      // Keep the previous valid branding when temporarily offline.
    }
  }, [])
  useEffect(() => {
    reload()
    window.addEventListener('focus', reload)
    const interval = window.setInterval(reload, 120_000)
    return () => { window.removeEventListener('focus', reload); window.clearInterval(interval) }
  }, [reload])
  return <div className="ppv-brand ppv-brand-full" aria-label="HiTech hospital branding">
    <div className="ppv-brand-top">
      {brand.logo && !failedLogo ? <img className="ppv-brand-logo" src={brand.logo} alt={`${brand.name} logo`}
        onError={() => setFailedLogo(true)} /> :
        <span className="ppv-brand-logo ppv-brand-monogram" aria-hidden="true">Hi</span>}
      <div className="ppv-brand-title">{brand.name}</div>
    </div>
    <div className="ppv-brand-tagline">{brand.tagline}</div>
    <small>PRIVATE PATIENT VIEWER</small>
  </div>
}
