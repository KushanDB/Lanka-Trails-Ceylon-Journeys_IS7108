// Validates the three input fields shared by both SOAP operations.
// Values arrive as raw strings (see customDeserializer in app.js), so we
// can reject things like "2027-02-30", "2.5" or "abc" precisely.
// Throws a SOAP fault for the first problem found.

const { partnerFault } = require('./soap/faults');

const MAX_TRAVELLERS = 100;

// Today's date as YYYY-MM-DD in the server's local time zone (Sri Lanka).
function todayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// true only for a real calendar date written as YYYY-MM-DD
function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function validateTravelQuery(args) {
  const input = args || {};
  const serviceCode = String(input.serviceCode ?? '').trim();
  const travelDate = String(input.travelDate ?? '').trim();
  const countText = String(input.travellerCount ?? '').trim();

  if (!/^[A-Z0-9-]{3,30}$/.test(serviceCode)) {
    throw partnerFault('UNKNOWN_SERVICE_CODE',
      'serviceCode is missing or badly formatted (expected e.g. SVC-SIG-2D).');
  }

  if (!isRealDate(travelDate)) {
    throw partnerFault('INVALID_DATE', `travelDate "${travelDate}" is not a valid date in YYYY-MM-DD format.`);
  }
  if (travelDate < todayLocal()) {
    throw partnerFault('INVALID_DATE', `travelDate ${travelDate} is in the past.`);
  }

  if (!/^\d+$/.test(countText)) {
    throw partnerFault('INVALID_TRAVELLER_COUNT',
      `travellerCount "${countText}" must be a whole number between 1 and ${MAX_TRAVELLERS}.`);
  }
  const travellerCount = Number(countText);
  if (travellerCount < 1 || travellerCount > MAX_TRAVELLERS) {
    throw partnerFault('INVALID_TRAVELLER_COUNT',
      `travellerCount must be between 1 and ${MAX_TRAVELLERS} (received ${travellerCount}).`);
  }

  return { serviceCode, travelDate, travellerCount };
}

module.exports = { validateTravelQuery, todayLocal, isRealDate, MAX_TRAVELLERS };
