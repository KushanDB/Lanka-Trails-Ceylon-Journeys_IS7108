import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import PlaceImage from '../components/PlaceImage';
import { PackageCard } from '../components/Cards';
import { EmptyState, ErrorAlert, Loading } from '../components/Feedback';

export default function DestinationDetailPage() {
  const { id } = useParams();
  const destination = useApi(() => api.getDestination(id), [id]);
  const packages = useApi(() => api.listPackages({ destinationId: id }), [id]);

  if (destination.loading) return <Loading />;
  if (destination.error) {
    return (
      <div className="page">
        <ErrorAlert error={destination.error} onRetry={destination.error.status === 404 ? undefined : destination.reload} />
        <Link to="/destinations" className="btn-outline mt-4">← All destinations</Link>
      </div>
    );
  }
  const d = destination.data;

  return (
    <>
      <div className="relative overflow-hidden bg-[#002247]">
        <PlaceImage src={d.imageUrl} alt={d.name} label={d.name} className="h-80 sm:h-[420px]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#002247]/85 via-[#002247]/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <div className="glass-dark inline-block max-w-2xl px-6 py-4 text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b6d8f1]">{d.district} District</p>
            <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl">{d.name}</h1>
          </div>
        </div>
      </div>

      <div className="page grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Link to="/destinations" className="text-xs font-semibold uppercase tracking-wider text-[#00366f] hover:underline">
            ← All destinations
          </Link>
          <p className="mt-4 text-lg font-medium leading-relaxed text-[#00366f]">{d.shortDescription}</p>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-[#475a6b]">{d.description}</p>
        </div>

        {d.highlights.length > 0 && (
          <aside className="glass-panel h-fit bg-[#ede4db]/50 p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#636c35]">What to see</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#00366f]">Highlights</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#284058]">
              {d.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#636c35]" aria-hidden="true" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      <section className="border-t border-[#00366f]/8 bg-[#ede4db]/45">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="h2 mb-6">Tours visiting {d.name}</h2>
          {packages.loading && <Loading />}
          <ErrorAlert error={packages.error} onRetry={packages.reload} />
          {packages.data && packages.data.length === 0 && (
            <EmptyState title="No tours here yet" action={<Link to="/packages" className="btn-primary">See all tours</Link>}>
              We are adding new tours regularly.
            </EmptyState>
          )}
          {packages.data && packages.data.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {packages.data.map((p) => <PackageCard key={p.id} pkg={p} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
