// Admin lists for destinations and packages.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useApi } from '../../hooks/useApi';
import ConfirmDialog from '../../components/ConfirmDialog';
import { ActiveBadge, Alert, EmptyState, ErrorAlert, Loading } from '../../components/Feedback';
import { formatMoney } from '../../utils/format';

const CONFIG = {
  destinations: {
    title: 'Destinations',
    singular: 'destination',
    load: () => api.listDestinations({ includeInactive: true }),
    setStatus: api.setDestinationStatus,
    describe: (d) => `${d.district} · /${d.slug}`,
  },
  packages: {
    title: 'Packages',
    singular: 'package',
    load: () => api.listPackages({ includeInactive: true }),
    setStatus: api.setPackageStatus,
    describe: (p) => `${p.packageCode} · ${p.durationDays} days · ${formatMoney(p.basePrice, p.currency)} · partner ${p.partnerServiceCode}`,
  },
};

export default function AdminCatalogListPage({ kind }) {
  const cfg = CONFIG[kind];
  const { data, loading, error, reload } = useApi(cfg.load, [kind]);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  async function toggle() {
    setBusy(true);
    setActionError('');
    try {
      const updated = await cfg.setStatus(target.id, !target.isActive);
      setNotice(`"${updated.name}" is now ${updated.isActive ? 'active' : 'inactive'}.`);
      setTarget(null);
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Catalog</p>
          <h1 className="h1 mt-1">{cfg.title}</h1>
        </div>
        <Link to={`/admin/${kind}/new`} className="btn-primary">+ New {cfg.singular}</Link>
      </div>

      <div className="mt-6 space-y-3">
        {notice && <Alert type="success">{notice}</Alert>}
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={reload} />
        {data && data.length === 0 && <EmptyState title={`No ${kind} yet`} />}
        {data && data.length > 0 && (
          <ul className="glass-panel divide-y divide-[#00366f]/10">
            {data.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="truncate font-semibold text-[#00366f]">{item.name}</p>
                    <ActiveBadge active={item.isActive} />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#6d7e8f]">{cfg.describe(item)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link to={`/admin/${kind}/${item.id}/edit`} className="btn-outline btn-sm">Edit</Link>
                  <button
                    type="button"
                    className={item.isActive ? 'btn-outline btn-sm border-rose-200 text-rose-700 hover:bg-rose-50' : 'btn-primary btn-sm'}
                    onClick={() => { setNotice(''); setActionError(''); setTarget(item); }}
                  >
                    {item.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(target)}
        title={target ? `${target.isActive ? 'Deactivate' : 'Activate'} "${target.name}"?` : ''}
        message={target?.isActive
          ? `Customers will no longer see this ${cfg.singular}. Existing bookings are kept.`
          : `Customers will be able to see this ${cfg.singular} again.`}
        confirmLabel={target?.isActive ? 'Deactivate' : 'Activate'}
        danger={target?.isActive}
        busy={busy}
        error={actionError}
        onConfirm={toggle}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
