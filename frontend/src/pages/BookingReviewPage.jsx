// Review the quotation and send the booking request.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import FormField from '../components/FormField';
import { Alert, ErrorAlert, Spinner } from '../components/Feedback';
import { formatDate, formatDateTime, formatMoney } from '../utils/format';

export default function BookingReviewPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!state || !state.quote || !state.pkg) return <Navigate to="/packages" replace />;
  const { pkg, quote } = state;
  const expired = new Date(quote.validUntil).getTime() < Date.now();

  async function onConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      const booking = await api.createBooking({
        packageId: pkg.id,
        travelDate: quote.travelDate,
        travellerCount: quote.travellerCount,
        customerNotes: notes.trim() || undefined,
        expectedTotalPrice: quote.totalPrice,
      });
      navigate(`/my-bookings/${booking.id}`, { replace: true, state: { justCreated: true } });
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  const priceChanged = error?.code === 'PRICE_CHANGED';
  const mustRecheck = priceChanged || error?.code === 'NOT_AVAILABLE' || error?.code === 'QUOTATION_UNAVAILABLE';

  return (
    <div className="page max-w-3xl">
      <Link to={`/packages/${pkg.id}`} className="text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
        ← Back to the tour
      </Link>
      <h1 className="h1 mt-3">Review your booking</h1>

      <div className="glass-panel mt-6 divide-y divide-[#00366f]/10 overflow-hidden">
        <div className="p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#636c35]">Tour</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#00366f]">{pkg.name}</p>
          <p className="text-sm text-[#475a6b]">{pkg.durationDays} days</p>
        </div>
        <dl className="grid gap-4 p-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#6d7e8f]">Travel date</dt>
            <dd className="mt-1 font-semibold text-[#00366f]">{formatDate(quote.travelDate)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#6d7e8f]">Travellers</dt>
            <dd className="mt-1 font-semibold text-[#00366f]">{quote.travellerCount}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[#6d7e8f]">Price per traveller</dt>
            <dd className="mt-1 font-semibold text-[#00366f]">{formatMoney(quote.unitPrice, quote.currency)}</dd>
          </div>
        </dl>
        <div className="flex items-center justify-between bg-[#ede4db]/75 p-6">
          <span className="font-semibold text-[#00366f]">Total</span>
          <span className="font-display text-3xl font-bold text-[#00366f]">{formatMoney(quote.totalPrice, quote.currency)}</span>
        </div>
        <p className="px-6 py-3.5 text-xs text-[#6d7e8f]">
          Quote <span className="font-mono">{quote.quoteReference}</span>, valid until {formatDateTime(quote.validUntil)}. No payment is taken.
        </p>
      </div>

      {expired && !error && (
        <div className="mt-4">
          <Alert type="info">This quotation has expired. We will check the price again when you confirm.</Alert>
        </div>
      )}

      <div className="glass-panel mt-6 p-6">
        <FormField label="Notes for our team (optional)" hint="Dietary needs, pick-up location, ... (max 500 characters)">
          <textarea className="input" rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={submitting} />
        </FormField>
      </div>

      <div className="mt-6 space-y-3" aria-live="polite">
        {error && (
          <ErrorAlert error={error} title={priceChanged ? 'The price has changed' : 'Booking not created'} />
        )}
        {mustRecheck ? (
          <Link to={`/packages/${pkg.id}`} className="btn-primary">Check availability again</Link>
        ) : (
          <button type="button" className="btn-accent w-full py-3.5 text-base sm:w-auto" onClick={onConfirm} disabled={submitting}>
            {submitting ? <><Spinner className="h-4 w-4" /> Re-checking with partner...</> : 'Confirm booking request'}
          </button>
        )}
        <p className="text-xs text-[#6d7e8f]">
          Your booking will be <strong className="text-[#00366f]">PENDING</strong> until our team confirms it with the travel partner.
        </p>
      </div>
    </div>
  );
}
