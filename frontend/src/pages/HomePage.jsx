import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../hooks/useApi';
import { DestinationCard, PackageCard } from '../components/Cards';
import { ErrorAlert, Loading } from '../components/Feedback';

const STEPS = [
  {
    num: '01',
    title: 'Choose a tour',
    text: 'Browse curated destinations and multi-day itineraries across Sri Lanka.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
    ),
  },
  {
    num: '02',
    title: 'Pick a date',
    text: 'Select your preferred travel date and the size of your group.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    ),
  },
  {
    num: '03',
    title: 'Live availability',
    text: 'We verify open places and seasonal LKR rates with our travel partner.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    num: '04',
    title: 'Book',
    text: 'Submit your booking request and track confirmation in real time.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
    ),
  },
];

const QUICK_TAGS = ['Sigiriya', 'Ella', 'Kandy', 'Galle', 'Mirissa', 'Rail'];

export default function HomePage() {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const destinations = useApi(() => api.listDestinations(), []);
  const packages = useApi(() => api.listPackages(), []);

  function onSearch(e) {
    e.preventDefault();
    navigate(`/packages${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`);
  }

  return (
    <>
      {/* Hero with real Sri Lanka coastal photography + glassmorphism */}
      <section className="relative isolate overflow-hidden bg-[#002247] text-white">
        <img
          src="/images/hero/sri-lanka-hero.jpg"
          alt="Palm-lined Sri Lankan coastline"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-br from-[#002247]/88 via-[#00366f]/65 to-[#002247]/80"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 top-10 -z-10 h-96 w-96 rounded-full bg-[#b6d8f1]/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:py-28">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#b6d8f1]/35 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#b6d8f1] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ede4db]" aria-hidden="true" />
              Ayubowan · Discover Sri Lanka
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Misty tea hills, ancient rock fortresses and golden southern beaches.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#ede4db]/90 sm:text-lg">
              Plan an unforgettable island itinerary, verify live partner capacity, and receive an instant quotation in LKR.
            </p>

            {/* Glassmorphic search bar */}
            <form
              onSubmit={onSearch}
              className="glass-hero mt-8 flex max-w-xl flex-col gap-2.5 p-2 sm:flex-row sm:items-center sm:rounded-full"
              role="search"
            >
              <label htmlFor="home-search" className="sr-only">Search tours</label>
              <div className="relative flex-1">
                <svg
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b6d8f1]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
                </svg>
                <input
                  id="home-search"
                  className="w-full rounded-full bg-transparent py-3 pl-11 pr-4 text-sm text-white placeholder:text-[#b6d8f1]/80 focus:outline-none sm:text-base"
                  placeholder="Search tours, e.g. Ella, rail, beach"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  maxLength={100}
                />
              </div>
              <button type="submit" className="btn-sand shrink-0 py-3 font-semibold">
                Find tours
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#b6d8f1]/80">Popular searches:</span>
              {QUICK_TAGS.map((tag) => (
                <Link
                  key={tag}
                  to={`/packages?q=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[#ede4db] backdrop-blur-sm transition hover:border-[#b6d8f1]/60 hover:bg-white/20"
                >
                  {tag}
                </Link>
              ))}
            </div>
          </div>

          {/* Editorial floating highlight card (visible on lg+) */}
          <div className="hidden lg:col-span-5 lg:block">
            <div className="glass-hero overflow-hidden p-4">
              <div className="relative overflow-hidden rounded-2xl">
                <img
                  src="/images/packages/hill-country-rail.jpg"
                  alt="Scenic train crossing the Nine Arch Bridge in Ella"
                  className="h-64 w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#002247]/80 via-transparent to-transparent" />
                <span className="glass-pill absolute left-3 top-3 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#00366f]">
                  Signature Route
                </span>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="font-display text-2xl font-semibold">Kandy to Ella Rail</p>
                  <p className="text-xs text-[#ede4db]/90">6 days · Cultural Capital to Cloud Highlands</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-white/15 bg-white/10 px-2 py-2.5">
                  <p className="font-display text-xl font-semibold text-white">6+</p>
                  <p className="text-[11px] text-[#b6d8f1]">Regions</p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 px-2 py-2.5">
                  <p className="font-display text-xl font-semibold text-white">Live</p>
                  <p className="text-[11px] text-[#b6d8f1]">SOAP Quotes</p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 px-2 py-2.5">
                  <p className="font-display text-xl font-semibold text-white">LKR</p>
                  <p className="text-[11px] text-[#b6d8f1]">Instant Rates</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-[#00366f]/8 bg-[#ede4db]/55">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
          <div className="mb-7 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Effortless Planning</p>
              <h2 className="h2 mt-1">How booking works</h2>
            </div>
            <p className="max-w-md text-sm text-[#475a6b]">
              Every quotation is checked live against our partner service before you confirm your request.
            </p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <li
                key={step.title}
                className="glass-panel group p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7aabc9]/50"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366f] text-white shadow-sm">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                      {step.icon}
                    </svg>
                  </span>
                  <span className="font-display text-2xl font-semibold text-[#7aabc9]">{step.num}</span>
                </div>
                <p className="mt-4 font-display text-xl font-semibold text-[#00366f]">{step.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475a6b]">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Destinations */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Island Highlights</p>
            <h2 className="h2 mt-1">Destinations</h2>
          </div>
          <Link to="/destinations" className="btn-outline btn-sm">
            All destinations →
          </Link>
        </div>
        {destinations.loading && <Loading />}
        <ErrorAlert error={destinations.error} onRetry={destinations.reload} />
        {destinations.data && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.data.slice(0, 6).map((d) => <DestinationCard key={d.id} destination={d} />)}
          </div>
        )}
      </section>

      {/* Coastal & Highlands Editorial Split Feature */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-[#00366f] text-white shadow-[0_24px_60px_-20px_rgba(0,54,111,0.45)]">
          <div className="grid items-stretch lg:grid-cols-12">
            <div className="relative min-h-[260px] lg:col-span-6">
              <img
                src="/images/hero/sri-lanka-coast.jpg"
                alt="Historic Galle Fort oceanfront ramparts"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#00366f]/85 hidden lg:block" />
            </div>
            <div className="relative flex flex-col justify-center p-8 sm:p-10 lg:col-span-6 lg:p-12">
              <span className="inline-flex w-fit rounded-full border border-[#b6d8f1]/30 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#b6d8f1] backdrop-blur-md">
                Heritage &amp; Coastline
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
                From misty cloud-forest trails to Dutch colonial ramparts.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#ede4db]/85 sm:text-base">
                Compare curated multi-day tours, check seasonal off-peak or peak pricing, and reserve directly with verified capacity.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/packages" className="btn-sand">Browse all tours</Link>
                <Link
                  to="/destinations"
                  className="btn border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20"
                >
                  Explore regions
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Tours */}
      <section className="border-t border-[#00366f]/8 bg-[#ede4db]/65">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#636c35]">Curated Itineraries</p>
              <h2 className="h2 mt-1">Popular tours</h2>
            </div>
            <Link to="/packages" className="btn-outline btn-sm">
              All tours →
            </Link>
          </div>
          {packages.loading && <Loading />}
          <ErrorAlert error={packages.error} onRetry={packages.reload} />
          {packages.data && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {packages.data.slice(0, 3).map((p) => <PackageCard key={p.id} pkg={p} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
