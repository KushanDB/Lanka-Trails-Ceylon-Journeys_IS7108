import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useApi } from '../../hooks/useApi';
import ConfirmDialog from '../../components/ConfirmDialog';
import { Alert, EmptyState, ErrorAlert, Loading, StatusBadge } from '../../components/Feedback';
import { formatDate, formatMoney } from '../../utils/format';

const STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];

const ACTIONS = {
  PENDING: [['CONFIRMED', 'Confirm'], ['REJECTED', 'Reject'], ['CANCELLED', 'Cancel']],
  CONFIRMED: [['COMPLETED', 'Mark completed'], ['CANCELLED', 'Cancel']],
};

const FILTERS = ['status', 'q', 'fromDate', 'toDate'];

export default function AdminBookingsPage() {
  const [params, setParams] = useSearchParams();
  const current = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || '']));
  const key = FILTERS.map((k) => current[k]).join('|');
  const [form, setForm] = useState(current);
  useEffect(() => setForm(current), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, loading, error, reload } = useApi(() => api.adminBookings(current), [key]);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  function onSubmit(e) {
    e.preventDefault();
    const next = {};
    for (const k of FILTERS) if (form[k].trim()) next[k] = form[k].trim();
    setParams(next);
  }

  async function applyAction(reason) {
    setBusy(true);
    setActionError('');
    try {
      const updated = await api.adminSetBookingStatus(action.booking.id, action.status, reason);
      setNotice(`Booking ${updated.bookingReference} is now ${updated.status}.`);
      setAction(null);
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Reservations</p>
      <h1 className="h1 mt-1">Bookings</h1>

      <form onSubmit={onSubmit} className="glass-panel mt-6 grid gap-3.5 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label htmlFor="b-status" className="label">Status</label>
          <select id="b-status" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="b-q" className="label">Reference, email or name</label>
          <input id="b-q" className="input" maxLength={100} value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
        </div>
        <div>
          <label htmlFor="b-from" className="label">Travel from</label>
          <input id="b-from" type="date" className="input" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} />
        </div>
        <div>
          <label htmlFor="b-to" className="label">Travel to</label>
          <input id="b-to" type="date" className="input" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
          <button type="submit" className="btn-primary btn-sm">Filter</button>
          {FILTERS.some((k) => current[k]) && <button type="button" className="btn-outline btn-sm" onClick={() => setParams({})}>Clear</button>}
        </div>
      </form>

      <div className="mt-6 space-y-3">
        {notice && <Alert type="success">{notice}</Alert>}
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={reload} />
        {data && data.length === 0 && <EmptyState title="No bookings match these filters" />}
        {data && data.length > 0 && (
          <div className="glass-panel overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#00366f]/10 bg-[#ede4db]/60 text-xs uppercase tracking-wider text-[#3d5268]">
                <tr>
                  <th className="px-4 py-3.5">Reference</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Tour / date</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#00366f]/8">
                {data.map((b) => (
                  <tr key={b.id} className="align-top transition-colors hover:bg-[#ede4db]/25">
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <Link to={`/admin/bookings/${b.id}`} className="font-semibold text-[#00366f] hover:underline">
                        {b.bookingReference}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-[#0d1f33]">
                      {b.customer.fullName}
                      <br />
                      <span className="text-xs text-[#6d7e8f]">{b.customer.email}</span>
                    </td>
                    <td className="px-4 py-3.5 text-[#0d1f33]">
                      {b.package.name}
                      <br />
                      <span className="text-xs text-[#6d7e8f]">{formatDate(b.travelDate)} · {b.travellerCount} pax</span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#00366f]">{formatMoney(b.totalPrice, b.currency)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {(ACTIONS[b.status] || []).map(([status, label]) => (
                          <button
                            key={status}
                            type="button"
                            className={status === 'CONFIRMED' || status === 'COMPLETED' ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
                            onClick={() => { setNotice(''); setActionError(''); setAction({ booking: b, status, label }); }}
                          >
                            {label}
                          </button>
                        ))}
                        {!ACTIONS[b.status] && <span className="text-xs text-[#6d7e8f]">final</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(action)}
        title={action ? `${action.label} booking ${action.booking.bookingReference}?` : ''}
        message={action ? `Status will change from ${action.booking.status} to ${action.status}.` : ''}
        confirmLabel={action?.label}
        danger={action?.status === 'CANCELLED' || action?.status === 'REJECTED'}
        askReason={action?.status === 'CANCELLED'}
        busy={busy}
        error={actionError}
        onConfirm={applyAction}
        onClose={() => setAction(null)}
      />
    </>
  );
}
