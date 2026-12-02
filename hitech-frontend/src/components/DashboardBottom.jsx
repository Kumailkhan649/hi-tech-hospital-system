
import { useContext } from 'react'
import { Link } from 'react-router-dom'
import { DashboardQuickActionContext } from '../context/DashboardQuickActionContext.jsx'

import {
  ArrowRight,
  UserRoundPlus,
  CalendarPlus,
  FlaskConical,
  ReceiptText,
  Zap,
  ShieldCheck,
} from 'lucide-react'

import './dashboard-bottom.css'

const quickActions = [
  {
    title: 'New Patient',
    to: '/patients',
    icon: UserRoundPlus,
    tone: 'blue',
    description: 'Open Patients to add a record',
  },
  {
    title: 'New Appointment',
    to: '/appointments',
    icon: CalendarPlus,
    tone: 'sky',
    description: 'Open Appointments to book',
  },
  {
    title: 'Lab Request',
    to: '/lab-requests',
    icon: FlaskConical,
    tone: 'purple',
    description: 'Manage existing lab requests',
  },
  {
    title: 'Generate Invoice',
    to: '/invoices',
    icon: ReceiptText,
    tone: 'indigo',
    description: 'Open Invoices to create',
  },
]

function MriIllustration() {
  return (
    <svg
      className="ht-bottom-mri"
      viewBox="0 0 600 280"
      role="img"
      aria-label="Stylized illustration of a medical MRI scanner"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="htMriBody"
          x1="0"
          x2="1"
          y1="0"
          y2="1"
        >
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#d6e9fc" />
          <stop offset="1" stopColor="#abc8e9" />
        </linearGradient>

        <linearGradient
          id="htMriTunnel"
          x1="0"
          x2="1"
          y1="0"
          y2="1"
        >
          <stop offset="0" stopColor="#021c44" />
          <stop offset="0.6" stopColor="#0a559f" />
          <stop offset="1" stopColor="#021c44" />
        </linearGradient>

        <linearGradient
          id="htMriBed"
          x1="0"
          x2="0"
          y1="0"
          y2="1"
        >
          <stop offset="0" stopColor="#f9fdff" />
          <stop offset="1" stopColor="#8cacd0" />
        </linearGradient>

        <filter
          id="htMriGlow"
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
        >
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <path
        d="M74 239H592"
        stroke="#b8d1ed"
        strokeWidth="3"
      />

      <path
        d="M285 22v221M476 20v223"
        stroke="#bdd5ed"
        strokeWidth="2"
        opacity="0.6"
      />

      <path
        d="M486 28h86m-86 10h77m-75 11h61"
        stroke="#9fb9d7"
        strokeWidth="3"
        opacity="0.55"
      />

      <rect
        x="282"
        y="25"
        width="223"
        height="222"
        rx="47"
        fill="url(#htMriBody)"
        stroke="#c3d9ef"
        strokeWidth="4"
      />

      <path
        d="M310 39C344 22 463 25 481 68"
        fill="none"
        stroke="white"
        strokeWidth="8"
        opacity="0.75"
      />

      <ellipse
        cx="391"
        cy="139"
        rx="91"
        ry="98"
        fill="#9fbfe1"
        stroke="#ffffff"
        strokeWidth="9"
      />

      <ellipse
        cx="391"
        cy="140"
        rx="71"
        ry="77"
        fill="#1c9ded"
        opacity="0.6"
        filter="url(#htMriGlow)"
      />

      <ellipse
        cx="391"
        cy="140"
        rx="73"
        ry="79"
        fill="url(#htMriTunnel)"
        stroke="#46b7fb"
        strokeWidth="12"
      />

      <ellipse
        cx="391"
        cy="140"
        rx="52"
        ry="57"
        fill="#052e65"
        stroke="#a1e9ff"
        strokeWidth="3"
      />

      <ellipse
        cx="392"
        cy="139"
        rx="29"
        ry="34"
        fill="#021a38"
        opacity="0.55"
      />

      <path
        d="M327 194c29 38 95 52 134 1"
        fill="none"
        stroke="#ffffff"
        strokeWidth="5"
        opacity="0.7"
      />

      <rect
        x="476"
        y="105"
        width="15"
        height="47"
        rx="6"
        fill="#e8f5ff"
      />

      <circle
        cx="483"
        cy="117"
        r="4"
        fill="#2289e5"
      />

      <path
        d="M122 183h247l-17 25H108Z"
        fill="url(#htMriBed)"
        stroke="#a5c4e8"
        strokeWidth="2"
      />

      <path
        d="M110 198h256l-24 23H89Z"
        fill="#deeefa"
        stroke="#a5c4e8"
        strokeWidth="2"
      />

      <path
        d="M138 217h188l-18 13H131Z"
        fill="#88b3df"
        opacity="0.85"
      />

      <path
        d="M156 230v15h128v-15"
        fill="#87a9cf"
      />

      <path
        d="M169 245v10h16v-10m78 0v10h16v-10"
        fill="#7698ba"
      />

      <path
        d="M100 178q28-21 52-8l30 13H105Z"
        fill="#ffffff"
        stroke="#bad1ea"
        strokeWidth="2"
      />

      <path
        d="M116 172q14-20 35-8l14 17"
        fill="#dceaf8"
      />

      <path
        d="M64 255h495"
        stroke="#99b7d9"
        strokeWidth="2"
        opacity="0.55"
      />

      <circle
        cx="506"
        cy="201"
        r="3"
        fill="#2389da"
      />

      <circle
        cx="519"
        cy="201"
        r="3"
        fill="#75caea"
      />

      <rect
        x="508"
        y="63"
        width="47"
        height="38"
        rx="6"
        fill="#e6f3ff"
        stroke="#b9d3ec"
        strokeWidth="2"
      />

      <path
        d="M516 83h7l5-9 7 16 4-8h8"
        fill="none"
        stroke="#168ce5"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function DashboardBottom() {
  const openQuickAction = useContext(
    DashboardQuickActionContext
  );
  return (
    <div className="ht-dashboard-bottom">

      <section
        className="ht-diagnostics-banner"
        aria-labelledby="ht-diagnostics-title"
      >
        <div className="ht-diagnostics-content">
          <h2 id="ht-diagnostics-title">
            Advanced Diagnostics
            <span>for a Healthier Tomorrow</span>
          </h2>

          <p>
            Modern Technology
            <span aria-hidden="true">|</span>
            Experienced Professionals
            <span aria-hidden="true">|</span>
            Compassionate Care
          </p>

          <Link
            className="ht-diagnostics-button"
            to="/radiology-requests"
          >
            View Reports
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className="ht-diagnostics-visual">
          <MriIllustration />
        </div>

        <div className="ht-diagnostics-stamp">
          <ShieldCheck size={23} aria-hidden="true" />
          <span>
            Your Health
            <br />
            <strong>Our Priority</strong>
          </span>
        </div>
      </section>

      <section
        className="ht-quick-panel"
        aria-labelledby="ht-quick-title"
      >
        <div className="ht-quick-heading">
          <Zap size={21} aria-hidden="true" />
          <h2 id="ht-quick-title">Quick Actions</h2>
        </div>

        <div className="ht-quick-grid">
          {quickActions.map(
            ({ title, to, icon: Icon, tone, description }) => (
              <Link
                className="ht-quick-action"
                to={to}
                key={title}
                title={description}
                onClick={(event) => {
                  if (
                    (title === "Lab Request" ||
                     title === "Generate Invoice") &&
                    openQuickAction
                  ) {
                    event.preventDefault();
                    openQuickAction(title);
                  }
                }}
              >
                <span
                  className={`ht-quick-icon ht-quick-icon--${tone}`}
                >
                  <Icon size={23} aria-hidden="true" />
                </span>

                <span className="ht-quick-label">
                  {title}
                </span>

                <ArrowRight
                  size={15}
                  className="ht-quick-arrow"
                  aria-hidden="true"
                />
              </Link>
            )
          )}
        </div>

        <p className="ht-quick-hint">
          Patient and Appointment open their pages;
          Lab and Invoice open creation forms here.
        </p>
      </section>
    </div>
  )
}
