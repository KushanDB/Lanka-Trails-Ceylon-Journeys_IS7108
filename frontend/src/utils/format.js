// Display helpers (formatting only; all prices are calculated by the backend).

const lkr = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatMoney(amount, currency = 'LKR') {
  if (amount === null || amount === undefined) return '-';
  return `${currency} ${lkr.format(amount)}`;
}

// '2027-02-15' -> 'Mon, 15 Feb 2027'  (parsed as a calendar date, no time zone shift)
export function formatDate(dateString) {
  if (!dateString) return '-';
  const [y, m, d] = dateString.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

// '2026-12-02 15:57:07' (MySQL DATETIME, server local time) -> '2 Dec 2026, 15:57'
export function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Today as 'YYYY-MM-DD' in local time (for <input type="date" min=...>)
export function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
