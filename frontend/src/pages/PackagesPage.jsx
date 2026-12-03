import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { PackageCard } from '../components/Cards';
import { EmptyState, ErrorAlert, Loading } from '../components/Feedback';

const FILTERS = ['q', 'destinationId', 'maxPrice', 'maxDays'];

export default function PackagesPage() {
  const [params, setParams] = useSearchParams();
  // The URL is the source of truth, so filtered pages can be bookmarked/shared.
  const current = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || '']));
  const key = FILTERS.map((k) => current[k]).join('|');

  const [form, setForm] = useState(current);
  useEffect(() => setForm(current), [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const destinations = useApi(() => api.listDestinations(), []);
  const { data, loading, error, reload } = useApi(() => api.listPackages(current), [key]);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function onSubmit(e) {
    e.preventDefault();
    const next = {};
    for (const k of FILTERS) if (String(form[k]).trim()) next[k] = String(form[k]).trim();
    setParams(next);
  }

  return (
    <div className="page">
      <div className="glass-panel p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Curated Multi-Day Tours</p>
        <h1 className="h1 mt-1">Tour packages</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475a6b]">
          Prices shown are &ldquo;from&rdquo; prices per traveller. The exact price for your date comes from our travel partner when you check availability.
        </p>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 border-t border-[#00366f]/10 pt-6 sm:grid-cols-2 lg:grid-cols-5" role="search">
          <div className="lg:col-span-2">
            <label htmlFor="f-q" className="label">Search</label>
            <input id="f-q" name="q" className="input" placeholder="Name or keyword" value={form.q} onChange={update} maxLength={100} />
          </div>
          <div>
            <label htmlFor="f-dest" className="label">Destination</label>
            <select id="f-dest" name="destinationId" className="input" value={form.destinationId} onChange={update}>
              <option value="">Any</option>
              {(destinations.data || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-price" className="label">Max price (LKR)</label>
            <input id="f-price" name="maxPrice" type="number" min="0" step="1000" className="input" value={form.maxPrice} onChange={update} />
          </div>
          <div>
            <label htmlFor="f-days" className="label">Max days</label>
            <input id="f-days" name="maxDays" type="number" min="1" className="input" value={form.maxDays} onChange={update} />
          </div>
          <div className="flex flex-wrap gap-2.5 sm:col-span-2 lg:col-span-5">
            <button type="submit" className="btn-primary">Apply filters</button>
            {FILTERS.some((k) => current[k]) && (
              <button type="button" className="btn-outline" onClick={() => setParams({})}>Clear</button>
            )}
          </div>
        </form>
      </div>

      <div className="mt-8">
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={error?.status === 400 ? undefined : reload} />
        {data && data.length === 0 && (
          <EmptyState
            title="No tours match your filters"
            action={<button type="button" className="btn-primary" onClick={() => setParams({})}>Show all tours</button>}
          >
            Try a higher price, more days or another destination.
          </EmptyState>
        )}
        {data && data.length > 0 && (
          <>
            <p className="mb-5 text-sm font-medium text-[#475a6b]">
              {data.length} {data.length === 1 ? 'tour' : 'tours'} found
            </p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((p) => <PackageCard key={p.id} pkg={p} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
