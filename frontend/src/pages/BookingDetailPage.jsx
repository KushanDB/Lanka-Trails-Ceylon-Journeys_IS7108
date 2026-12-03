import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { Alert, ErrorAlert, Loading, StatusBadge } from '../components/Feedback';
import { formatDate, formatDateTime, formatMoney } from '../utils/format';

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-3 text-sm">
      <dt className="text-[#6d7e8f]">{label}</dt>
      <dd className="text-right font-medium text-[#00366f]">{children}</dd>
    </div>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const { isAdmin } = useAuth();
  const { data: b, loading, error, reload, setData } = useApi(() => api.getBooking(id), [id]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [message, setMessage] = useState(state?.justCreated ? 'created' : '');

  async function cancel(reason) {
    setBusy(true);
    setCancelError('');
    try {
      setData(await api.cancelBooking(b.id, reason));
      setDialogOpen(false);
      setMessage('cancelled');
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="page">
        <ErrorAlert error={error} onRetry={error.status >= 500 || error.status === 0 ? reload : undefined} />
        <Link to="/my-bookings" className="btn-outline mt-4">← My bookings</Link>
      </div>
    );
  }

  return (
    <div className="page max-w-3xl">
      <Link to={isAdmin ? '/admin/bookings' : '/my-bookings'} className="text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
        ← {isAdmin ? 'All bookings' : 'My bookings'}
      </Link>

      {message === 'created' && (
        <div className="mt-4">
          <Alert type="success" title="Booking request received">
            Your reference is <strong className="font-mono">{b.bookingReference}</strong>. It is PENDING until our team confirms it with the travel partner.
          </Alert>
        </div>
      )}
      {message === 'cancelled' && <div className="mt-4"><Alert type="info">This booking has been cancelled.</Alert></div>}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#636c35]">Booking</p>
          <h1 className="h1 mt-0.5 font-mono text-2xl sm:text-3xl" data-testid="booking-reference">{b.bookingReference}</h1>
        </div>
        <StatusBadge status={b.status} />
      </div>

      <div className="glass-panel mt-6 p-6">
        <Link to={`/packages/${b.package.id}`} className="font-display text-2xl font-semibold text-[#00366f] hover:underline">
          {b.package.name}
        </Link>
        <dl className="mt-4 divide-y divide-[#00366f]/10">
          <Row label="Travel date">{formatDate(b.travelDate)}</Row>
          <Row label="Travellers">{b.travellerCount}</Row>
          <Row label="Price per traveller">{formatMoney(b.unitPrice, b.currency)}</Row>
          <Row label="Total (quoted at booking)">
            <span className="font-display text-xl font-bold text-[#00366f]">{formatMoney(b.totalPrice, b.currency)}</span>
          </Row>
          <Row label="Booked on">{formatDateTime(b.createdAt)}</Row>
          {b.customerNotes && <Row label="Your notes">{b.customerNotes}</Row>}
          {b.status === 'CANCELLED' && <Row label="Cancelled on">{formatDateTime(b.cancelledAt)}</Row>}
          {b.cancellationReason && <Row label="Reason">{b.cancellationReason}</Row>}
          {isAdmin && <Row label="Customer">{b.customer.fullName} ({b.customer.email})</Row>}
        </dl>
      </div>

      {b.status === 'PENDING' && !isAdmin && (
        <div className="mt-6">
          <button
            type="button"
            className="btn-outline border-rose-200 text-rose-700 hover:bg-rose-50"
            onClick={() => { setCancelError(''); setDialogOpen(true); }}
          >
            Cancel booking
          </button>
          <p className="mt-2 text-xs text-[#6d7e8f]">Pending bookings can be cancelled online. For confirmed bookings, please contact us.</p>
        </div>
      )}

      <ConfirmDialog
        open={dialogOpen}
        title="Cancel this booking?"
        message={`Booking ${b.bookingReference} will be cancelled. This cannot be undone.`}
        confirmLabel="Yes, cancel booking"
        danger
        askReason
        busy={busy}
        error={cancelError}
        onConfirm={cancel}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
