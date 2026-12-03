import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import PlaceImage from '../components/PlaceImage';
import FormField from '../components/FormField';
import { Alert, ErrorAlert, Loading, Spinner } from '../components/Feedback';
import { formatDate, formatDateTime, formatMoney, todayString } from '../utils/format';

function List({ title, items, icon, badgeClass }) {
  if (items.length === 0) return null;
  return (
    <div className="card p-5">
      <h3 className="font-display text-xl font-semibold text-[#00366f]">{title}</h3>
      <ul className="mt-3 space-y-2.5 text-sm text-[#475a6b]">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${badgeClass}`} aria-hidden="true">
              {icon}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The availability + quotation form. Submitting it makes Express call the
// SOAP partner service (CheckAvailability + GetQuotation).
function AvailabilityPanel({ pkg }) {
  const { user, isCustomer } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [travelDate, setTravelDate] = useState('');
  const [travellerCount, setTravellerCount] = useState(2);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  function changeDate(e) { setTravelDate(e.target.value); setResult(null); setError(null); }
  function changeCount(e) { setTravellerCount(e.target.value); setResult(null); setError(null); }

  async function onSubmit(e) {
    e.preventDefault();
    const count = Number(travellerCount);
    const errors = {};
    if (!travelDate) errors.travelDate = 'Choose a travel date.';
    else if (travelDate < todayString()) errors.travelDate = 'The date cannot be in the past.';
    if (!Number.isInteger(count) || count < 1) errors.travellerCount = 'Enter at least 1 traveller.';
    else if (count > pkg.maxTravellers) errors.travellerCount = `This tour allows at most ${pkg.maxTravellers} travellers.`;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setChecking(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.checkAvailability({ packageId: pkg.id, travelDate, travellerCount: count }));
    } catch (err) {
      setError(err);
      setFieldErrors(err.fieldErrors ? err.fieldErrors() : {});
    } finally {
      setChecking(false);
    }
  }

  function goToBooking() {
    navigate('/book', { state: { pkg: { id: pkg.id, name: pkg.name, durationDays: pkg.durationDays }, quote: result } });
  }

  if (!user) {
    return (
      <div className="glass-panel p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#636c35]">Live Partner Quotes</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#00366f]">Check availability</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#475a6b]">
          Sign in to see live availability and an exact price for your date.
        </p>
        <Link to="/login" state={{ from: location.pathname }} className="btn-primary mt-5 w-full">
          Sign in to check
        </Link>
        <p className="mt-4 text-center text-sm text-[#475a6b]">
          New here?{' '}
          <Link to="/register" state={{ from: location.pathname }} className="font-semibold text-[#00366f] underline decoration-[#7aabc9] underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#636c35]">Live Partner Quotes</p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-[#00366f]">Check availability</h2>
      <p className="mt-1.5 text-xs leading-relaxed text-[#6d7e8f]">
        Places and prices come live from our travel partner (simulated service).
      </p>
      <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
        <FormField label="Travel date" error={fieldErrors.travelDate}>
          <input type="date" className="input" min={todayString()} value={travelDate} onChange={changeDate} required />
        </FormField>
        <FormField label="Travellers" error={fieldErrors.travellerCount} hint={`1 to ${pkg.maxTravellers} people`}>
          <input type="number" className="input" min="1" max={pkg.maxTravellers} value={travellerCount} onChange={changeCount} required />
        </FormField>
        <button type="submit" className="btn-primary w-full py-3" disabled={checking}>
          {checking ? <><Spinner className="h-4 w-4" /> Checking with partner...</> : 'Check availability & price'}
        </button>
      </form>

      <div className="mt-5 space-y-3" aria-live="polite">
        {error && !(error.code === 'VALIDATION_ERROR' && (fieldErrors.travelDate || fieldErrors.travellerCount)) && (
          <ErrorAlert error={error} title={error.code === 'SOAP_SERVICE_UNAVAILABLE' ? 'Partner service unavailable' : undefined} />
        )}

        {result && !result.available && (
          <Alert type="warning" title="Not available">
            {result.availableCapacity > 0
              ? `Only ${result.availableCapacity} place(s) left on ${formatDate(result.travelDate)}. Try fewer travellers or another date.`
              : `No places on ${formatDate(result.travelDate)}. Please try another date.`}
          </Alert>
        )}

        {result && result.available && (
          <div className="rounded-2xl border border-[#636c35]/30 bg-[#636c35]/10 p-5 backdrop-blur-sm" data-testid="quote">
            <p className="font-semibold text-[#3f461f]">
              Available ✓ <span className="font-normal text-[#475a6b]">({result.availableCapacity} places left)</span>
            </p>
            <dl className="mt-3.5 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-[#475a6b]">Date</dt><dd className="font-medium text-[#00366f]">{formatDate(result.travelDate)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#475a6b]">Price per traveller</dt><dd className="font-medium text-[#00366f]">{formatMoney(result.unitPrice, result.currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#475a6b]">Travellers</dt><dd className="font-medium text-[#00366f]">× {result.travellerCount}</dd></div>
              <div className="flex justify-between border-t border-[#636c35]/20 pt-2.5 text-base font-bold text-[#00366f]">
                <dt>Total</dt><dd data-testid="quote-total">{formatMoney(result.totalPrice, result.currency)}</dd>
              </div>
            </dl>
            <p className="mt-2.5 text-xs text-[#6d7e8f]">
              Quote {result.quoteReference} · valid until {formatDateTime(result.validUntil)}
            </p>
            {isCustomer
              ? <button type="button" className="btn-accent mt-4 w-full py-3" onClick={goToBooking}>Continue to booking</button>
              : <p className="mt-3 text-xs text-[#475a6b]">Administrator accounts cannot make bookings.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PackageDetailPage() {
  const { id } = useParams();
  const { data: pkg, loading, error, reload } = useApi(() => api.getPackage(id), [id]);

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="page">
        <ErrorAlert error={error} onRetry={error.status === 404 ? undefined : reload} />
        <Link to="/packages" className="btn-outline mt-4">← All tours</Link>
      </div>
    );
  }

  return (
    <div className="page">
      <Link to="/packages" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
        ← All tours
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card relative overflow-hidden">
            <PlaceImage
              src={pkg.imageUrl}
              alt={pkg.name}
              label={pkg.destinations.map((d) => d.name).join(' · ')}
              className="h-72 sm:h-96"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002247]/65 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2">
              <span className="glass-pill px-3.5 py-1 text-xs font-semibold text-[#00366f]">
                {pkg.durationDays} {pkg.durationDays === 1 ? 'day' : 'days'}
              </span>
              <span className="glass-pill px-3.5 py-1 text-xs font-semibold text-[#636c35]">
                Up to {pkg.maxTravellers} travellers
              </span>
              <span className="rounded-full border border-white/25 bg-[#002247]/60 px-3.5 py-1 font-mono text-xs text-[#ede4db] backdrop-blur-md">
                {pkg.packageCode}
              </span>
            </div>
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#636c35]">
            {pkg.durationDays} days · {pkg.destinations.map((d) => d.name).join(', ')}
          </p>
          <h1 className="h1 mt-1.5">{pkg.name}</h1>
          <p className="mt-4 leading-relaxed text-[#475a6b]">{pkg.description}</p>
          <p className="mt-3 text-sm text-[#475a6b]">
            From <strong className="font-semibold text-[#00366f]">{formatMoney(pkg.basePrice, pkg.currency)}</strong> per traveller ·
            up to {pkg.maxTravellers} travellers · code <span className="font-mono text-xs">{pkg.packageCode}</span>
          </p>

          <section className="mt-10">
            <h2 className="h2">Itinerary</h2>
            <ol className="mt-5 space-y-4 border-l-2 border-[#7aabc9]/60 pl-6">
              {pkg.itinerary.map((day, idx) => (
                <li key={day} className="relative text-sm leading-relaxed text-[#284058] sm:text-base">
                  <span
                    className="absolute -left-[31px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[#00366f] bg-[#f8f5f1]"
                    aria-hidden="true"
                  />
                  <span className="mr-2 font-mono text-xs font-semibold text-[#636c35]">0{idx + 1}</span>
                  {day}
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10 grid gap-5 sm:grid-cols-2">
            <List title="Included" items={pkg.includedItems} icon="✓" badgeClass="bg-[#636c35]/15 text-[#454c22]" />
            <List title="Not included" items={pkg.excludedItems} icon="✕" badgeClass="bg-rose-100 text-rose-700" />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <AvailabilityPanel pkg={pkg} />
        </aside>
      </div>
    </div>
  );
}
