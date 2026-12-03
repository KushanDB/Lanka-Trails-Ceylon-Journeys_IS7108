// Validation for availability checks, booking creation and status changes.
// Note: the browser NEVER sends a price we store. expectedTotalPrice is only
// compared with the fresh SOAP quotation (to detect a price change).

const { createErrors, toPositiveInt, todayString, isValidDateString } = require('./common');
const { toCents } = require('../utils/money');

const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];

// Shared by POST /availability/check and POST /bookings
function checkTripFields(errors, b) {
  const packageId = toPositiveInt(b.packageId);
  if (packageId === null) errors.add('packageId', 'packageId must be a positive whole number.');

  let travelDate = null;
  if (!isValidDateString(b.travelDate)) {
    errors.add('travelDate', 'Travel date must be a real date in YYYY-MM-DD format.');
  } else if (b.travelDate < todayString()) {
    // 'YYYY-MM-DD' strings compare correctly as text
    errors.add('travelDate', 'Travel date cannot be in the past.');
  } else {
    travelDate = b.travelDate;
  }

  const travellerCount = toPositiveInt(b.travellerCount);
  if (travellerCount === null) errors.add('travellerCount', 'Number of travellers must be a whole number of at least 1.');

  return { packageId, travelDate, travellerCount };
}

function validateAvailabilityCheck(body = {}) {
  const errors = createErrors();
  const trip = checkTripFields(errors, body);
  errors.throwIfAny();
  return trip;
}

function validateCreateBooking(body = {}) {
  const errors = createErrors();
  const trip = checkTripFields(errors, body);

  let customerNotes = null;
  if (body.customerNotes !== undefined && body.customerNotes !== null) {
    if (typeof body.customerNotes !== 'string' || body.customerNotes.length > 500) {
      errors.add('customerNotes', 'Notes must be text of at most 500 characters.');
    } else if (body.customerNotes.trim() !== '') {
      customerNotes = body.customerNotes.trim();
    }
  }

  let expectedTotalCents = null;
  if (body.expectedTotalPrice !== undefined && body.expectedTotalPrice !== null) {
    expectedTotalCents = toCents(body.expectedTotalPrice);
    if (expectedTotalCents === null) errors.add('expectedTotalPrice', 'expectedTotalPrice must be an amount with at most 2 decimals.');
  }
  errors.throwIfAny();
  return { ...trip, customerNotes, expectedTotalCents };
}

// Optional "reason" text (max 255) -> trimmed string or null
function checkReason(errors, value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > 255) {
    errors.add('reason', 'Reason must be text of at most 255 characters.');
    return null;
  }
  return value.trim() === '' ? null : value.trim();
}

function validateCancel(body = {}) {
  const errors = createErrors();
  const reason = checkReason(errors, body.reason);
  errors.throwIfAny();
  return { reason };
}

function validateStatusUpdate(body = {}) {
  const errors = createErrors();
  if (!BOOKING_STATUSES.includes(body.status)) {
    errors.add('status', `Status must be one of: ${BOOKING_STATUSES.join(', ')}.`);
  }
  const reason = checkReason(errors, body.reason);
  errors.throwIfAny();
  return { status: body.status, reason };
}

// GET /admin/bookings?status=&packageId=&fromDate=&toDate=&q=
function validateAdminBookingQuery(query = {}) {
  const errors = createErrors();
  const filters = { status: null, packageId: null, fromDate: null, toDate: null, q: null };

  if (query.status !== undefined) {
    if (!BOOKING_STATUSES.includes(query.status)) errors.add('status', `Status must be one of: ${BOOKING_STATUSES.join(', ')}.`);
    else filters.status = query.status;
  }
  if (query.packageId !== undefined) {
    filters.packageId = toPositiveInt(query.packageId);
    if (filters.packageId === null) errors.add('packageId', 'packageId must be a positive whole number.');
  }
  for (const name of ['fromDate', 'toDate']) {
    if (query[name] !== undefined) {
      if (!isValidDateString(query[name])) errors.add(name, `${name} must be a date in YYYY-MM-DD format.`);
      else filters[name] = query[name];
    }
  }
  if (typeof query.q === 'string' && query.q.trim() !== '') {
    if (query.q.length > 100) errors.add('q', 'Search text is too long (max 100 characters).');
    else filters.q = query.q.trim();
  }
  errors.throwIfAny();
  return filters;
}

module.exports = {
  BOOKING_STATUSES,
  validateAdminBookingQuery,
  validateAvailabilityCheck,
  validateCreateBooking,
  validateCancel,
  validateStatusUpdate,
};
