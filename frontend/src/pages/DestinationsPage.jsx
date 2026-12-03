import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { DestinationCard } from '../components/Cards';
import { EmptyState, ErrorAlert, Loading } from '../components/Feedback';

export default function DestinationsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [text, setText] = useState(q);
  const { data, loading, error, reload } = useApi(() => api.listDestinations({ q }), [q]);

  function onSubmit(e) {
    e.preventDefault();
    setParams(text.trim() ? { q: text.trim() } : {});
  }

  return (
    <div className="page">
      <div className="glass-panel overflow-hidden p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Explore the Island</p>
        <h1 className="h1 mt-1">Destinations</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475a6b] sm:text-base">
          From the Cultural Triangle to the southern coast: pick a destination to uncover highlights and curated tours.
        </p>

        <form onSubmit={onSubmit} className="mt-6 flex max-w-lg flex-col gap-2.5 sm:flex-row" role="search">
          <label htmlFor="dest-search" className="sr-only">Search destinations</label>
          <input
            id="dest-search"
            className="input flex-1"
            placeholder="Search by name or district"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={100}
          />
          <button type="submit" className="btn-primary shrink-0">Search</button>
        </form>
      </div>

      <div className="mt-8">
        {loading && <Loading />}
        <ErrorAlert error={error} onRetry={reload} />
        {data && data.length === 0 && (
          <EmptyState title="No destinations found">Try another search word.</EmptyState>
        )}
        {data && data.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((d) => <DestinationCard key={d.id} destination={d} />)}
          </div>
        )}
      </div>
    </div>
  );
}
