// Small security measures, written by hand (no extra packages) so they can
// be explained in the demo.

const AppError = require('../utils/AppError');

// 1. Security headers for a JSON-only API.
function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',          // browsers must not guess the content type
    'X-Frame-Options': 'DENY',                    // never show the API inside a frame
    'Referrer-Policy': 'no-referrer',
    // The API only returns JSON, so it needs no scripts, styles or frames at all.
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',                  // never cache personal data (bookings, tokens)
  });
  next();
}

// 2. Limit failed logins per email address (against password guessing).
//    After MAX_FAILURES wrong passwords within WINDOW_MS, that email is
//    blocked for the rest of the window. Kept in memory: it resets when the
//    server restarts, which is acceptable for this project.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map(); // email -> { count, firstAt }

function currentEntry(email) {
  const entry = failures.get(email);
  if (entry && Date.now() - entry.firstAt > WINDOW_MS) {
    failures.delete(email);
    return null;
  }
  return entry || null;
}

const loginLimiter = {
  // Call BEFORE checking the password.
  check(email) {
    const entry = currentEntry(email);
    if (entry && entry.count >= MAX_FAILURES) {
      const minutes = Math.ceil((entry.firstAt + WINDOW_MS - Date.now()) / 60000);
      throw new AppError(429, 'TOO_MANY_ATTEMPTS',
        `Too many failed sign-in attempts. Please try again in ${minutes} minute(s).`);
    }
  },
  recordFailure(email) {
    // Keep memory bounded if someone tries thousands of random emails.
    if (failures.size > 10000) {
      for (const [key, value] of failures) {
        if (Date.now() - value.firstAt > WINDOW_MS) failures.delete(key);
      }
    }
    const entry = currentEntry(email);
    if (entry) entry.count += 1;
    else failures.set(email, { count: 1, firstAt: Date.now() });
  },
  reset(email) {
    failures.delete(email);
  },
  MAX_FAILURES,
};

module.exports = { securityHeaders, loginLimiter };
