
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  Leaf,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Stethoscope,
  UsersRound
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import { loginRequest } from '../api/auth.js';
import { getPublicHospitalBranding } from '../api/publicBranding.js';

import './login-reference.css';

                            


const LOGIN_BACKGROUND_URL = '/images/Modern Diagnostic Centre Reception.png';


const DEFAULT_BRANDING = {
  hospital_name: 'Hi Tech Diagnostic Centre',
  logo_url: '/logo.png'
};

const features = [
  {
    title: 'Patient Management',
    description: 'Maintain complete patient records with ease',
    icon: UsersRound,
    type: 'blue'
  },
  {
    title: 'Appointments & Scheduling',
    description: 'Efficient booking and patient workflow',
    icon: CalendarDays,
    type: 'green'
  },
  {
    title: 'Lab & Imaging Reports',
    description: 'Accurate and organized diagnostic reporting',
    icon: FileText,
    type: 'purple'
  },
  {
    title: 'Secure Health Records',
    description: 'Role-based access to patient information',
    icon: ShieldCheck,
    type: 'teal'
  }
];

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [branding, setBranding] = useState(DEFAULT_BRANDING);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadHospitalBranding() {
      try {
        const response = await getPublicHospitalBranding();

        if (!active) return;

        setBranding({
          hospital_name:
            response.hospital_name ||
            DEFAULT_BRANDING.hospital_name,

          logo_url:
            response.logo_url ||
            DEFAULT_BRANDING.logo_url
        });

        setLogoFailed(false);
      } catch {
                                                              
      }
    }

    loadHospitalBranding();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const response = await loginRequest(
        email.trim(),
        password
      );

      const apiUser = response.data.user;
      login(apiUser, response.data.token);

      navigate('/dashboard', {
        replace: true
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Login failed. Please check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  }

  const hospitalName = branding.hospital_name;

  const hospitalLogo = logoFailed
    ? '/logo.png'
    : branding.logo_url;

  return (
    <main
      className="hlogin-page"
      style={{
        '--hlogin-background-image':
          `url("${LOGIN_BACKGROUND_URL}")`
      }}
    >
      <div className="hlogin-background-effects" />

      {                    }

      <header className="hlogin-top-brand">
        <img
          className="hlogin-brand-logo"
          src={hospitalLogo}
          alt={`${hospitalName} logo`}
          onError={(event) => {
            if (!logoFailed) {
              setLogoFailed(true);
            } else {
              event.currentTarget.style.visibility = 'hidden';
            }
          }}
        />

        <div className="hlogin-brand-details">
          <strong>{hospitalName}</strong>
          <span>
            ACCURACY TODAY
            <i> • </i>
            A HEALTHIER TOMORROW
          </span>
        </div>
      </header>

      {                      }

      <div className="hlogin-content">

        {               }

        <section className="hlogin-left">
          <div className="hlogin-marketing">
            <div className="hlogin-small-accent">
              <Activity size={17} />
              DIGITAL HEALTHCARE MANAGEMENT
            </div>

            <h1>
              Advanced
              <br />
              Diagnostics
              <br />
              <span>for a </span>
              <em>Better You</em>
            </h1>

            <div className="hlogin-heading-line" />


            <div className="hlogin-feature-grid">
              {features.map((feature) => {
                const Icon = feature.icon;

                return (
                  <div
                    key={feature.title}
                    className="hlogin-feature-card"
                  >
                    <span
                      className={
                        `hlogin-feature-icon ${feature.type}`
                      }
                    >
                      <Icon size={27} />
                    </span>

                    <div className="hlogin-feature-text">
                      <strong>{feature.title}</strong>
                      <p>{feature.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hlogin-bottom-features">
              <div>
                <HeartPulse size={21} />
                ACCURACY TODAY
              </div>

              <span className="hlogin-separator" />

              <div>
                <Stethoscope size={21} />
                BETTER CARE ALWAYS
              </div>

              <span className="hlogin-separator" />

              <div>
                <Leaf size={21} />
                A HEALTHIER TOMORROW
              </div>
            </div>
          </div>
        </section>

        {                      }

        <section className="hlogin-right">
          <div className="hlogin-login-card">

            <div className="hlogin-card-top">
              <div>
                <span className="hlogin-welcome">
                  Welcome Back
                </span>

                <h2>Sign in</h2>
              </div>

              <div className="hlogin-security">
              
               
              </div>
            </div>

            <p className="hlogin-card-description">

            </p>

            {error && (
              <div
                className="hlogin-error"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="hlogin-form-group">
                <label htmlFor="login-email">
                  Email Address
                </label>

                <div className="hlogin-input">
                  <Mail size={20} />

                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="hlogin-form-group">
                <label htmlFor="login-password">
                  Password
                </label>

                <div className="hlogin-input">
                  <LockKeyhole size={20} />

                  <input
                    id="login-password"
                    name="password"
                    type={
                      showPassword
                        ? 'text'
                        : 'password'
                    }
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    required
                    disabled={loading}
                  />

                  <button
                    type="button"
                    className="hlogin-show-password"
                    aria-label={
                      showPassword
                        ? 'Hide password'
                        : 'Show password'
                    }
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              <div className="hlogin-form-options">
                <span>
                  <CheckCircle2 size={17} />
                  Authorized staff portal
                </span>

                <span>
                  Protected account access
                </span>
              </div>

              <button
                type="submit"
                className="hlogin-submit"
                disabled={loading}
              >
                <span>
                  {loading
                    ? 'Signing in...'
                    : 'Sign in'}
                </span>

                {!loading && <ArrowRight size={22} />}
              </button>
            </form>

            <div className="hlogin-divider">
              <span />
              <strong>Need Help?</strong>
              <span />
            </div>

            <div className="hlogin-support">
              <ShieldCheck size={23} />

              <div>
                <strong>Hospital Staff Access</strong>
                <small>
                  Contact your system administrator
                  for account assistance.
                </small>
              </div>
            </div>

            <p className="hlogin-card-footer">
              Secure Hospital Management Portal
            </p>

          </div>
        </section>

      </div>

      <div className="hlogin-side-text">
        HI TECH DIAGNOSTIC CENTRE
        <span />
        ACCURACY TODAY · A HEALTHIER TOMORROW
      </div>
    </main>
  );
}
