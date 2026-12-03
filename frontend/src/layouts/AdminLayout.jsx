// Frame for admin pages: glassmorphic side navigation + workspace.
import { NavLink, Outlet } from 'react-router-dom';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/destinations', label: 'Destinations' },
  { to: '/admin/packages', label: 'Packages' },
];

export default function AdminLayout() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row lg:py-10">
      <aside className="md:w-56 md:shrink-0">
        <div className="glass-panel p-3 md:sticky md:top-24">
          <p className="mb-2.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#636c35]">
            Administration
          </p>
          <nav className="flex gap-1.5 overflow-x-auto md:flex-col" aria-label="Admin">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#00366f] text-white shadow-[0_6px_16px_-6px_rgba(0,54,111,0.55)]'
                      : 'text-[#284058] hover:bg-[#ede4db]/70 hover:text-[#00366f]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <section className="min-w-0 flex-1">
        <Outlet />
      </section>
    </div>
  );
}
