import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useApi } from '../../hooks/useApi';
import { ErrorAlert, Loading, StatusBadge } from '../../components/Feedback';
import { formatMoney } from '../../utils/format';

function Stat({ label, value, to }) {
  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wider text-[#6d7e8f]">{label}</p>
      <p className="mt-2 font-sans text-2xl font-bold tracking-tight text-[#00366f] tabular-nums">{value}</p>
    </>
  );
  return to ? (
    <Link to={to} className="glass-panel p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7aabc9]/55">
      {body}
    </Link>
  ) : (
    <div className="glass-panel p-5">{body}</div>
  );
}

export default function AdminDashboardPage() {
  const { data, loading, error, reload } = useApi(() => api.adminDashboard(), []);

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Overview</p>
      <h1 className="h1 mt-1">Dashboard</h1>
      <div className="mt-6">
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={reload} />
        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label="Pending bookings (need action)" value={data.bookingsByStatus.PENDING} to="/admin/bookings?status=PENDING" />
              <Stat label="Upcoming confirmed trips" value={data.upcomingConfirmedBookings} to="/admin/bookings?status=CONFIRMED" />
              <Stat label="Confirmed value (sample data)" value={formatMoney(data.confirmedRevenue, data.currency)} />
              <Stat label="Total bookings" value={data.totalBookings} to="/admin/bookings" />
              <Stat label="Customers" value={data.customers} />
              <Stat label="Active destinations / packages" value={`${data.activeDestinations} / ${data.activePackages}`} />
            </div>
            <div className="glass-panel mt-6 p-6">
              <h2 className="font-display text-2xl font-semibold text-[#00366f]">Bookings by status</h2>
              <ul className="mt-4 flex flex-wrap gap-3">
                {Object.entries(data.bookingsByStatus).map(([status, count]) => (
                  <li key={status}>
                    <Link
                      to={`/admin/bookings?status=${status}`}
                      className="flex items-center gap-2.5 rounded-full border border-[#00366f]/12 bg-white/80 px-3.5 py-1.5 text-sm transition hover:border-[#7aabc9] hover:bg-[#ede4db]/60"
                    >
                      <StatusBadge status={status} />
                      <span className="font-semibold text-[#00366f]">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </>
  );
}
