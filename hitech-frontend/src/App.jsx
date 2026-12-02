import PrivateViewerNavigationGuard from './routes/PrivateViewerNavigationGuard.jsx'

import './daily-report-abstract-hero.css';
import './hitech-nonperson-hero-backgrounds.css';
import './hitech-premium-3d.css';
import './hitech-contrast-and-clay.css';
import './rich-theme-overrides.css';


import { lazy, Suspense } from 'react'
// HITECH_PERF_STEP24_LAZY_ROUTES: route-level splitting; role guards remain in place.
const PrivatePatientViewer = lazy(() => import('./pages/PrivatePatientViewer.jsx'))
const ConsultationHome = lazy(() => import('./pages/ConsultationHome.jsx'))

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'


import { AuthProvider } from './context/AuthContext.jsx'
import ProtectedRoute from './routes/ProtectedRoute.jsx'
import RoleRoute from './routes/RoleRoute.jsx'
import DashboardLayout from './layouts/DashboardLayout.jsx'

                                             
                    
                                             

const Login = lazy(() => import('./pages/Login.jsx'))

const Dashboard = lazy(() =>
  import('./pages/Dashboard.jsx')
)

const Patients = lazy(() =>
  import('./pages/Patients.jsx')
)

const PatientProfile = lazy(() =>
  import('./pages/PatientProfile.jsx')
)

const Appointments = lazy(() =>
  import('./pages/Appointments.jsx')
)

const Consultation = lazy(() =>
  import('./pages/Consultation.jsx')
)

const Prescription = lazy(() =>
  import('./pages/Prescription.jsx')
)

const Doctors = lazy(() =>
  import('./pages/Doctors.jsx')
)

const Departments = lazy(() =>
  import('./pages/Departments.jsx')
)

const Invoices = lazy(() =>
  import('./pages/Invoices.jsx')
)

const InvoiceDetail = lazy(() =>
  import('./pages/InvoiceDetail.jsx')
)

const DailyReport = lazy(() =>
  import('./pages/DailyReport.jsx')
)

const Medicines = lazy(() =>
  import('./pages/Medicines.jsx')
)

const Dispensing = lazy(() =>
  import('./pages/Dispensing.jsx')
)

// HITECH_STEP32_SAFE_WALKIN_SALES_V1
const WalkInPharmacySale = lazy(() => import('./pages/WalkInPharmacySale.jsx'))

const LabRequests = lazy(() =>
  import('./pages/LabRequests.jsx')
)

const RadiologyRequests = lazy(() =>
  import('./pages/RadiologyRequests.jsx')
)

const RadiologyRequestDetail = lazy(() =>
  import('./pages/RadiologyRequestDetail.jsx')
)

const RadiologyReportPrint = lazy(() =>
  import('./pages/RadiologyReportPrint.jsx')
)

const Physiotherapy = lazy(() =>
  import('./pages/Physiotherapy.jsx')
)

const Staff = lazy(() =>
  import('./pages/Staff.jsx')
)

const HospitalSettings = lazy(() =>
  import('./pages/HospitalSettings.jsx')
)

const NotFound = lazy(() =>
  import('./pages/NotFound.jsx')
)

                                             
                        
                                             

function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        padding: '32px',
        textAlign: 'center',
        color: '#496787',
      }}
    >
      <span
        className="spinner-border spinner-border-sm me-2"
        aria-hidden="true"
      />

      Loading page...
    </div>
  )
}

                                             
                   
                                             

function deferredPage(Page) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Page />
    </Suspense>
  )
}

                                             
                         
                                            
                                             

function protectedPage(
  Page,
  roles = null,
  withLayout = true
) {
  const content = deferredPage(Page)

  const roleChecked = roles ? (
    <RoleRoute allowedRoles={roles}>
      {content}
    </RoleRoute>
  ) : (
    content
  )

  return (
    <ProtectedRoute>
      {withLayout ? (
        <DashboardLayout>
          {roleChecked}
        </DashboardLayout>
      ) : (
        roleChecked
      )}
    </ProtectedRoute>
  )
}

                                             
                           
                                             

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        {/* HITECH_PRIVATE_VIEWER_STEP8 */}
        <PrivateViewerNavigationGuard />
        <Routes>
          {/* HITECH_PRIVATE_VIEWER_STEP7: independent restricted sidebar */}
          <Route
            path="/private-viewer/*"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['private_patient_viewer', 'super-admin']}>
                  <PrivatePatientViewer />
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          {           }


          <Route path="/" element={<Navigate to="/login" replace />} />

           
          <Route
            path="/login"
            element={deferredPage(Login)}
          />

          {               }

          <Route
            path="/dashboard"
            element={protectedPage(Dashboard)}
          />

          {              }

          <Route
            path="/patients"
            element={protectedPage(Patients, [
              'admin',
              'manager',
              'receptionist',
            ])}
          />

          <Route
            path="/patients/:id"
            element={protectedPage(PatientProfile, [
              'admin',
              'manager',
              'receptionist',
            ])}
          />

          {                  }

          <Route
            path="/appointments"
            element={protectedPage(Appointments, [
              'admin',
              'manager',
              'receptionist',
              'doctor',
            ])}
          />

          {                   }

          <Route
  path="/consultation"
  element={
    <ProtectedRoute>
      <DashboardLayout>
        <RoleRoute
          allowedRoles={['admin', 'manager', 'doctor']}
        >
          <ConsultationHome />
        </RoleRoute>
      </DashboardLayout>
    </ProtectedRoute>
  }
/>

<Route
            path="/consultation/:appointmentId"
            element={protectedPage(Consultation, [
              'admin',
              'manager',
              'doctor',
            ])}
          />

          <Route
            path="/consultation/:consultationId/prescription"
            element={protectedPage(Prescription, [
              'admin',
              'manager',
              'doctor',
            ])}
          />

          {             }

          <Route
            path="/doctors"
            element={protectedPage(Doctors, [
              'admin',
              'manager',
            ])}
          />

          {                 }

          <Route
            path="/departments"
            element={protectedPage(Departments, [
              'admin',
              'manager',
            ])}
          />

          {              }

          <Route
            path="/invoices"
            element={protectedPage(Invoices, [
              'admin',
              'manager',
              'cashier',
              'receptionist',
            ])}
          />

          <Route
            path="/invoices/:id"
            element={protectedPage(InvoiceDetail, [
              'admin',
              'manager',
              'cashier',
              'receptionist',
            ])}
          />

          {                  }

          <Route
            path="/daily-report"
            element={protectedPage(DailyReport, [
              'admin',
              'manager',
              'cashier', 'receptionist',
            ])}
          />

          {               }

          <Route
            path="/medicines"
            element={protectedPage(Medicines, [
              'admin',
              'manager',
              'pharmacist',
            ])}
          />

          {                }

          <Route
            path="/dispensing"
            element={protectedPage(Dispensing, [
              'admin',
              'manager',
              'pharmacist',
            ])}
          />

          <Route
            path="/pharmacy/walk-in"
            element={protectedPage(WalkInPharmacySale, ['admin', 'manager', 'pharmacist'])}
          />

          {                }

          <Route
            path="/lab-requests"
            element={protectedPage(LabRequests, [
              'admin',
              'manager',
              'doctor',
              'laboratory_assistant',
            ])}
          />

          {               }

          <Route
            path="/radiology-requests"
            element={protectedPage(RadiologyRequests, [
              'admin',
              'manager',
              'doctor',
              'radiology_technician',
              'radiologist',
            ])}
          />

          <Route
            path="/radiology-requests/:id"
            element={protectedPage(RadiologyRequestDetail, [
              'admin',
              'manager',
              'doctor',
              'radiology_technician',
              'radiologist',
            ])}
          />

          <Route
            path="/radiology-requests/:id/print"
            element={protectedPage(
              RadiologyReportPrint,
              null,
              false
            )}
          />

          {                   }

          <Route
            path="/physiotherapy"
            element={protectedPage(Physiotherapy, [
              'admin',
              'manager',
              'doctor',
              'physiotherapist',
            ])}
          />

          {           }

          <Route
            path="/staff"
            element={protectedPage(Staff, [
              'admin',
            ])}
          />

          {                       }

          <Route
            path="/hospital-settings"
            element={protectedPage(HospitalSettings, [
              'admin',
            ])}
          />

          <Route
            path="/hospital-settings/:section"
            element={protectedPage(HospitalSettings, [
              'admin',
            ])}
          />

          {                    }

          <Route
            path="*"
            element={deferredPage(NotFound)}
          />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
