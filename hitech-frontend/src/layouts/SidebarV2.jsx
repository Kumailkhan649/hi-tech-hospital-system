import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Stethoscope,
  UserCog,
  Building2,
  Receipt,
  ClipboardList,
  Pill,
  PackageMinus,
  FlaskConical,
  ScanLine,
  HeartPulse,
  Settings,
  UserPlus,
  Headphones,
} from 'lucide-react'


import { useAuth } from '../context/AuthContext.jsx'
import useHospitalBranding from '../hooks/useHospitalBranding.js'



const menuItems = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    roles: [
      'admin',
      'manager',
      'doctor',
      'receptionist',
      'pharmacist',
      'cashier',
      'laboratory_assistant',
      'radiology_technician',
      'radiologist',
      'physiotherapist',
    ],
  },

  {
    label: 'Patients',
    path: '/patients',
    icon: Users,
    roles: ['admin', 'manager', 'receptionist'],
  },

  {
    label: 'Appointments',
    path: '/appointments',
    icon: CalendarCheck,
    roles: ['admin', 'manager', 'receptionist', 'doctor'],
  },

  {
    label: 'Consultation',
    path: '/consultation',
    icon: Stethoscope,
    roles: ['admin', 'manager', 'doctor'],
  },

  {
    label: 'Doctors',
    path: '/doctors',
    icon: UserCog,
    roles: ['admin', 'manager'],
  },

  {
    label: 'Departments',
    path: '/departments',
    icon: Building2,
    roles: ['admin', 'manager'],
  },

  {
    label: 'Lab Requests',
    path: '/lab-requests',
    icon: FlaskConical,
    roles: ['admin', 'manager', 'doctor', 'laboratory_assistant'],
  },

  {
    label: 'Radiology Requests',
    path: '/radiology-requests',
    icon: ScanLine,
    roles: [
      'admin',
      'manager',
      'doctor',
      'radiology_technician',
      'radiologist',
    ],
  },

  {
    label: 'Invoices',
    path: '/invoices',
    icon: Receipt,
    roles: ['admin', 'manager', 'cashier', 'receptionist'],
  },

  {
    label: 'Daily Report',
    path: '/daily-report',
    icon: ClipboardList,
    roles: ['admin', 'manager', 'cashier', 'receptionist'],
  },

  {
    label: 'Medicines',
    path: '/medicines',
    icon: Pill,
    roles: ['admin', 'manager', 'pharmacist'],
  },

  {
    label: 'Dispensing',
    path: '/dispensing',
    icon: PackageMinus,
    roles: ['admin', 'manager', 'pharmacist'],
  },

  {
    label: 'Physiotherapy',
    path: '/physiotherapy',
    icon: HeartPulse,
    roles: ['admin', 'manager', 'doctor', 'physiotherapist'],
  },

  {
    label: 'Staff',
    path: '/staff',
    icon: UserPlus,
    roles: ['admin'],
  },

  {
    label: 'Hospital Settings',
    path: '/hospital-settings',
    icon: Settings,
    roles: ['admin'],
  },
]


const normalizeRole = (role) => {

  if (!role) return null

  const roleSlug =
    typeof role === 'object'
      ? role.slug
      : role


  if (roleSlug === 'super-admin') {
    return 'admin'
  }


  return roleSlug
}



export default function SidebarV2() {

  const { user } = useAuth()
  const branding = useHospitalBranding()

  const hospitalName =
    branding.hospital_name || 'Hi Tech Diagnostic Centre'

  const hospitalLogo =
    branding.logo_url || '/logo.png'



  const userRole = normalizeRole(user?.role)


  const visibleItems = menuItems.filter(
    (item) =>
      userRole &&
      item.roles.includes(userRole)
  )


  return (

    <aside className="sidebar-v2">

      <div className="sidebar-v2-brand">


        <div className="d-flex align-items-center gap-2">

          <img
            src={hospitalLogo}
            alt={`${hospitalName} logo`}
            width={42}
            height={42}
            style={{
              objectFit: 'contain',
              flexShrink: 0,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.06)',
            }}
            onError={(event) => {
              const image = event.currentTarget

              image.onerror = null

              if (!image.src.endsWith('/logo.png')) {
                image.src = '/logo.png'
              }
            }}
          />

          <div
            className="fw-bold"
            style={{
              fontSize: '0.83rem',
              lineHeight: 1.25,
              color: '#ffffff',
              overflowWrap: 'anywhere',
              minWidth: 0,
            }}
          >
            {hospitalName}
          </div>

        </div>



        <div className="sidebar-v2-tagline">
          Care Today, Healthier Tomorrow.
        </div>


      </div>



      <nav className="sidebar-v2-nav">

        {visibleItems.map((item) => {

          const Icon = item.icon


          return (

            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `sidebar-v2-link ${
                  isActive ? 'active' : ''
                }`
              }
            >

              <Icon size={17}/>

              <span>
                {item.label}
              </span>

            </NavLink>

          )

        })}

      </nav>



      <div className="sidebar-v2-help">

        <div className="d-flex align-items-center gap-2 mb-1">

          <Headphones size={16}/>

          <strong>
            Need Help?
          </strong>

        </div>


        <div
          style={{
            color:'rgba(255,255,255,0.6)'
          }}
        >
          Contact Support
        </div>


      </div>


    </aside>

  )
}