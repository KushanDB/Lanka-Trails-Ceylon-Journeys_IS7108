// Page frame for every page: glassmorphic navigation bar, content, editorial footer.
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function NavItem({ to, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
          isActive
            ? 'bg-[#00366f] text-white shadow-[0_4px_12px_-4px_rgba(0,54,111,0.5)]'
            : 'text-[#284058] hover:bg-[#b6d8f1]/35 hover:text-[#00366f]'
        }`
      }
    >
      {children}
    </NavLink>
  );
}

export default function MainLayout() {
  const { user, isAdmin, isCustomer, logout, sessionMessage } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setMenuOpen(false);

  async function handleLogout() {
    close();
    // Leave the current page FIRST. Otherwise a protected page would send us
    // to /login and remember it as "come back here" for the next person.
    navigate('/', { replace: true });
    await logout();
  }

  const links = (
    <>
      <NavItem to="/destinations" onClick={close}>Destinations</NavItem>
      <NavItem to="/packages" onClick={close}>Tour packages</NavItem>
      {isCustomer && <NavItem to="/my-bookings" onClick={close}>My bookings</NavItem>}
      {isAdmin && <NavItem to="/admin" onClick={close}>Admin</NavItem>}
    </>
  );

  const account = user ? (
    <div className="flex items-center gap-3">
      <span className="hidden items-center gap-2 rounded-full border border-[#00366f]/12 bg-white/75 px-3 py-1 text-xs font-medium text-[#3d5268] backdrop-blur-sm lg:inline-flex">
        <span className="h-2 w-2 rounded-full bg-[#636c35]" aria-hidden="true" />
        Hi, <strong className="font-semibold text-[#00366f]">{user.fullName.split(' ')[0]}</strong>
      </span>
      <button type="button" onClick={handleLogout} className="btn-outline btn-sm">Sign out</button>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <Link to="/login" onClick={close} className="btn-outline btn-sm">Sign in</Link>
      <Link to="/register" onClick={close} className="btn-primary btn-sm">Register</Link>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f5f1]">
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="group flex items-center gap-3" onClick={close}>
            <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105" />
            <div className="leading-none">
              <span className="block font-display text-2xl font-semibold tracking-wide text-[#00366f]">
                Lanka Trails
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.24em] text-[#636c35]">
                Ceylon Journeys
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-[#00366f]/10 bg-white/60 p-1 backdrop-blur-md md:flex" aria-label="Main">
            {links}
          </nav>

          <div className="hidden md:block">{account}</div>

          <button
            type="button"
            className="btn-outline btn-sm md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menuOpen
                ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                : <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-[#00366f]/10 bg-[#f8f5f1]/95 px-4 pb-5 backdrop-blur-xl md:hidden">
            <nav className="flex flex-col gap-1.5 py-3" aria-label="Main mobile">{links}</nav>
            <div className="border-t border-[#00366f]/10 pt-3">{account}</div>
          </div>
        )}
      </header>

      {sessionMessage && !user && (
        <div className="border-b border-[#7aabc9]/30 bg-[#b6d8f1]/30 px-4 py-2.5 text-center text-sm text-[#00366f] backdrop-blur-sm" role="status">
          {sessionMessage}{' '}
          <Link to="/login" className="font-semibold underline decoration-[#00366f]/40 underline-offset-4 hover:decoration-[#00366f]">
            Sign in
          </Link>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="relative overflow-hidden bg-gradient-to-br from-[#00366f] via-[#002a58] to-[#001d3d] text-[#ede4db]/85">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#7aabc9]/12 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#636c35]/18 blur-3xl" aria-hidden="true" />

        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl border border-white/15" />
                <div>
                  <p className="font-display text-2xl font-semibold tracking-wide text-white">Lanka Trails</p>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-[#b6d8f1]">Sri Lanka Tours &amp; Travel</p>
                </div>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#b6d8f1]/85">
                Curated journeys across Sri Lanka&apos;s misty tea highlands, ancient UNESCO fortresses, and sun-drenched southern bays.
              </p>
            </div>

            <div className="text-sm md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b6d8f1]">Explore</p>
              <ul className="mt-4 space-y-2.5">
                <li><Link to="/destinations" className="transition hover:text-white">Destinations</Link></li>
                <li><Link to="/packages" className="transition hover:text-white">Tour packages</Link></li>
                <li><Link to="/login" className="transition hover:text-white">Traveller sign in</Link></li>
                <li><Link to="/register" className="transition hover:text-white">Create an account</Link></li>
              </ul>
            </div>

            <div className="text-sm md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b6d8f1]">Live Partner Architecture</p>
              <p className="mt-4 leading-relaxed text-[#ede4db]/80">
                IS 7108 Web Service Technology project. Partner availability and live LKR quotations come from a{' '}
                <strong className="font-semibold text-white">simulated</strong> SOAP partner service with sample data. No real payments are taken.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/12 pt-6 text-xs text-[#b6d8f1]/70 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Lanka Trails · Sabaragamuwa University of Sri Lanka</p>
            <p className="tracking-wide">REST API + SOAP Partner Service</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
