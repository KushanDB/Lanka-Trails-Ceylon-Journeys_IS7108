import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { EmptyState, ErrorAlert, Loading, StatusBadge } from '../components/Feedback';
import { formatDate, formatMoney } from '../utils/format';

export default function MyBookingsPage() {
  const { data, loading, error, reload } = useApi(() => api.myBookings(), []);

  return (
    <div className="page max-w-4xl">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Your Trips</p>
      <h1 className="h1 mt-1">My bookings</h1>
      <div className="mt-6">
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={reload} />
        {data && data.length === 0 && (
          <EmptyState title="No bookings yet" action={<Link to="/packages" className="btn-primary">Browse tours</Link>}>
            When you book a tour it will appear here.
          </EmptyState>
        )}
        {data && data.length > 0 && (
          <ul className="space-y-3.5">
            {data.map((b) => (
              <li key={b.id}>
                <Link
                  to={`/my-bookings/${b.id}`}
                  className="glass-panel flex flex-col gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7aabc9]/55 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-display text-xl font-semibold text-[#00366f]">{b.package.name}</p>
                    <p className="mt-1 text-sm text-[#475a6b]">
                      {formatDate(b.travelDate)} · {b.travellerCount} traveller(s) ·{' '}
                      <span className="rounded bg-[#ede4db] px-2 py-0.5 font-mono text-xs text-[#00366f]">
                        {b.bookingReference}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-base font-bold text-[#00366f]">{formatMoney(b.totalPrice, b.currency)}</span>
                    <StatusBadge status={b.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
