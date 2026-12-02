// HITECH_SITE_SAFETY_STEP14 - Sitewide resilience and native validation UX
import SiteSafetyShell from './components/siteSafety/SiteSafetyShell.jsx'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import 'bootstrap/dist/css/bootstrap.min.css'
import './theme.css'
import './ui/hitech-global-clay.css'
import './ui/hitech-page-identity.js'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SiteSafetyShell><SiteWideDialogs /><App /></SiteSafetyShell>
  </React.StrictMode>
)

import './hitech-invoice-style-buttons.css'

import './hitech-invoice-style-buttons.css'
import SiteWideDialogs from './components/siteDialogs/SiteWideDialogs.jsx' // HITECH_STEP31_SITE_DIALOGS

