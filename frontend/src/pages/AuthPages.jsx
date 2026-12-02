// Sign-in and registration pages with editorial photo panel and glassmorphic form.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FormField from '../components/FormField';
import { ErrorAlert, Spinner } from '../components/Feedback';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useRedirectTarget() {
  const { state } = useLocation();
  const from = state?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null;
}

function AuthCard({ title, subtitle, image, imageAlt, children }) {
  return (
    <div className="page flex justify-center">
      <div className="glass-panel grid w-full max-w-4xl overflow-hidden md:grid-cols-12">
        <div className="relative hidden md:col-span-5 md:block">
          <img src={image} alt={imageAlt} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#002247]/85 via-[#00366f]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#b6d8f1]">Lanka Trails</p>
            <p className="mt-2 font-display text-2xl font-semibold leading-snug">
              Curated journeys across Sri Lanka.
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#ede4db]/85">
              Verify live partner capacity and seasonal LKR quotations in seconds.
            </p>
          </div>
        </div>
        <div className="p-6 sm:p-10 md:col-span-7">
          <h1 className="h2">{title}</h1>
          <p className="mt-1.5 text-sm text-[#475a6b]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const redirect = useRedirectTarget();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={redirect || (user.role === 'ADMIN' ? '/admin' : '/')} replace />;

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!form.email.trim()) next.email = 'Enter your email.';
    if (!form.password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(form.email.trim(), form.password);
      navigate(redirect || (signedIn.role === 'ADMIN' ? '/admin' : '/'), { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to check availability and manage your bookings."
      image="/images/destinations/galle.jpg"
      imageAlt="Galle Fort Lighthouse by the sea"
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <ErrorAlert error={error} />
        <FormField label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="email" className="input" value={form.email} onChange={update} />
        </FormField>
        <FormField label="Password" error={errors.password}>
          <input name="password" type="password" autoComplete="current-password" className="input" value={form.password} onChange={update} />
        </FormField>
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Sign in
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-[#475a6b]">
        No account?{' '}
        <Link to="/register" state={{ from: redirect }} className="font-semibold text-[#00366f] underline decoration-[#7aabc9] underline-offset-4">
          Register
        </Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const redirect = useRedirectTarget();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={redirect || '/'} replace />;

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function validate() {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) next.password = 'Use at least one letter and one number.';
    if (form.confirm !== form.password) next.confirm = 'The passwords do not match.';
    return next;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setError(null);
    try {
      await register(form.fullName.trim(), form.email.trim(), form.password);
      navigate(redirect || '/', { replace: true });
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors ? err.fieldErrors() : {});
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Register to check availability and book tours."
      image="/images/destinations/sigiriya.jpg"
      imageAlt="Sigiriya Rock Fortress rising above green forest"
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && error.code !== 'VALIDATION_ERROR' && <ErrorAlert error={error} />}
        <FormField label="Full name" error={errors.fullName}>
          <input name="fullName" autoComplete="name" className="input" maxLength={100} value={form.fullName} onChange={update} />
        </FormField>
        <FormField label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="email" className="input" maxLength={150} value={form.email} onChange={update} />
        </FormField>
        <FormField label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          <input name="password" type="password" autoComplete="new-password" className="input" value={form.password} onChange={update} />
        </FormField>
        <FormField label="Confirm password" error={errors.confirm}>
          <input name="confirm" type="password" autoComplete="new-password" className="input" value={form.confirm} onChange={update} />
        </FormField>
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Create account
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-[#475a6b]">
        Already registered?{' '}
        <Link to="/login" state={{ from: redirect }} className="font-semibold text-[#00366f] underline decoration-[#7aabc9] underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
