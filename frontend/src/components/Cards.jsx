// Editorial glassmorphic cards used on the home, destination and package pages.
import { Link } from 'react-router-dom';
import PlaceImage from './PlaceImage';
import { formatMoney } from '../utils/format';

export function DestinationCard({ destination }) {
  return (
    <Link
      to={`/destinations/${destination.id}`}
      className="card group relative flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-[#7aabc9]/50 hover:shadow-[0_20px_44px_-18px_rgba(0,54,111,0.28)]"
    >
      <div className="relative overflow-hidden">
        <PlaceImage
          src={destination.imageUrl}
          alt={destination.name}
          label={destination.name}
          className="h-56 transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002247]/65 via-transparent to-transparent" />
        <span className="glass-pill absolute left-3.5 top-3.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00366f]">
          {destination.district}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-2xl font-semibold tracking-tight text-[#00366f] transition-colors group-hover:text-[#002247]">
            {destination.name}
          </h3>
          <span className="text-xs font-semibold text-[#636c35] transition-transform duration-200 group-hover:translate-x-0.5">
            Explore →
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#475a6b]">
          {destination.shortDescription}
        </p>
      </div>
    </Link>
  );
}

export function PackageCard({ pkg }) {
  const stops = pkg.destinations?.map((d) => d.name).join(' · ');

  return (
    <Link
      to={`/packages/${pkg.id}`}
      className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-[#7aabc9]/50 hover:shadow-[0_20px_44px_-18px_rgba(0,54,111,0.28)]"
    >
      <div className="relative overflow-hidden">
        <PlaceImage
          src={pkg.imageUrl}
          alt={pkg.name}
          label={stops}
          className="h-56 transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002247]/70 via-[#002247]/10 to-transparent" />

        <span className="glass-pill absolute right-3.5 top-3.5 px-3 py-1 text-xs font-semibold text-[#00366f]">
          {pkg.durationDays} {pkg.durationDays === 1 ? 'day' : 'days'}
        </span>

        {stops && (
          <span className="absolute bottom-3 left-3.5 right-3.5 truncate rounded-full border border-white/25 bg-[#002247]/55 px-3 py-1 text-xs font-medium text-[#ede4db] backdrop-blur-md">
            {stops}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-2xl font-semibold leading-snug text-[#00366f]">
          {pkg.name}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#475a6b]">
          {pkg.description}
        </p>

        <div className="mt-auto flex items-end justify-between border-t border-[#00366f]/8 pt-4 mt-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#6d7e8f]">
              from, per traveller
            </p>
            <p className="mt-0.5 text-lg font-bold text-[#00366f]">
              {formatMoney(pkg.basePrice, pkg.currency)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ede4db]/80 px-3.5 py-1.5 text-xs font-semibold text-[#636c35] transition-colors group-hover:bg-[#636c35] group-hover:text-white">
            View tour →
          </span>
        </div>
      </div>
    </Link>
  );
}
