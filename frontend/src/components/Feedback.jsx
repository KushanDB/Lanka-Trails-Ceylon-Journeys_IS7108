// Small UI building blocks for loading, errors, empty lists and statuses.

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin text-current ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export function Loading({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-[#00366f]" role="status">
      <Spinner />
      <span className="text-sm font-medium tracking-wide">{label}</span>
    </div>
  );
}

const ALERT_STYLES = {
  error: 'border-rose-200/90 bg-rose-50/90 text-rose-900',
  success: 'border-[#636c35]/30 bg-[#636c35]/10 text-[#3c421d]',
  info: 'border-[#7aabc9]/45 bg-[#b6d8f1]/28 text-[#00366f]',
  warning: 'border-amber-300/70 bg-[#ede4db]/90 text-[#5c3d0e]',
};

export function Alert({ type = 'info', title, children, onRetry }) {
  if (!children && !title) return null;
  return (
    <div
      className={`rounded-2xl border px-4 py-3.5 text-sm backdrop-blur-sm ${ALERT_STYLES[type]}`}
      role={type === 'error' ? 'alert' : 'status'}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1 leading-relaxed' : 'leading-relaxed'}>{children}</div>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 font-semibold underline underline-offset-4">
          Try again
        </button>
      )}
    </div>
  );
}

// Shows an ApiError (or any error) in a friendly way.
export function ErrorAlert({ error, onRetry, title }) {
  if (!error) return null;
  return <Alert type="error" title={title} onRetry={onRetry}>{error.message || 'Something went wrong.'}</Alert>;
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="glass-panel flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ede4db] text-[#00366f]" aria-hidden="true">
        <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.5 9.5l-2 5-5 2 2-5 5-2z" />
        </svg>
      </div>
      <p className="font-display text-2xl font-semibold text-[#00366f]">{title}</p>
      {children && <p className="mt-1.5 max-w-md text-sm text-[#475a6b]">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  PENDING: 'bg-[#ede4db] text-[#6d4b12] border border-amber-300/60',
  CONFIRMED: 'bg-[#636c35]/15 text-[#3e451e] border border-[#636c35]/30',
  REJECTED: 'bg-rose-100 text-rose-800 border border-rose-200',
  CANCELLED: 'bg-slate-200/80 text-slate-700 border border-slate-300/60',
  COMPLETED: 'bg-[#b6d8f1]/55 text-[#00366f] border border-[#7aabc9]/50',
};

export function StatusBadge({ status }) {
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold tracking-wide ${STATUS_STYLES[status] || 'bg-slate-100 text-slate-700'}`}>
      {status}
    </span>
  );
}

export function ActiveBadge({ active }) {
  return active
    ? <span className="rounded-full border border-[#636c35]/30 bg-[#636c35]/14 px-2.5 py-0.5 text-xs font-semibold text-[#454c22]">Active</span>
    : <span className="rounded-full border border-slate-300/60 bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Inactive</span>;
}
