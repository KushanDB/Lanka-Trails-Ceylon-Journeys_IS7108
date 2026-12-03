// Booking rules: creation (with SOAP re-check), viewing, status changes.

const crypto = require('crypto');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { fromCents, centsToDecimalString } = require('../utils/money');
const { todayString } = require('../validators/common');
const bookingRepository = require('../repositories/bookingRepository');
const availabilityService = require('./availabilityService');

// ---------------------------------------------------------------------
// Allowed status changes (approved in Phase 3, database-design.md §6)
//   from -> to : roles that may make the change
// Anything not listed is rejected with 409.
// ---------------------------------------------------------------------
const TRANSITIONS = {
  PENDING: {
    CONFIRMED: ['ADMIN'],
    REJECTED: ['ADMIN'],
    CANCELLED: ['ADMIN', 'CUSTOMER'], // a customer only for their OWN booking
  },
  CONFIRMED: {
    CANCELLED: ['ADMIN'],
    COMPLETED: ['ADMIN'],
  },
  // REJECTED, CANCELLED and COMPLETED are final.
};

// e.g. BK-20261202-4F9A1C  (date + 6 random hex characters)
function newBookingReference() {
  const today = todayString().replace(/-/g, ''); // local date, e.g. 20261202
  return `BK-${today}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// input = { packageId, travelDate, travellerCount, customerNotes, expectedTotalCents }
async function createBooking(user, input) {
  // 1. Re-check availability AND price with the partner via SOAP.
  //    We never use a price or availability value sent by the browser.
  //    If SOAP fails, checkTrip throws (503/502) and nothing is saved.
  const { pkg, availability, quote } = await availabilityService.checkTrip(input);

  if (!availability.available) {
    throw new AppError(409, 'NOT_AVAILABLE',
      `Sorry, this trip is not available for ${input.travellerCount} traveller(s) on ${input.travelDate}. ` +
      `Places left: ${availability.availableCapacity}.`);
  }

  // 2. Optional safety check: the customer saw a quotation earlier. If the
  //    partner's price is now different, stop and let them review it.
  if (input.expectedTotalCents !== null && input.expectedTotalCents !== quote.totalCents) {
    throw new AppError(409, 'PRICE_CHANGED',
      `The price has changed to ${quote.currency} ${fromCents(quote.totalCents)}. Please review the new quotation.`);
  }

  // 3. Save the booking inside a database transaction.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let bookingId = null;
    for (let attempt = 1; bookingId === null; attempt++) {
      try {
        bookingId = await bookingRepository.insert(conn, {
          bookingReference: newBookingReference(),
          userId: user.id,
          packageId: pkg.id,
          travelDate: input.travelDate,
          travellerCount: input.travellerCount,
          unitPrice: centsToDecimalString(quote.unitCents),   // from SOAP
          totalPrice: centsToDecimalString(quote.totalCents), // from SOAP
          currency: quote.currency,
          customerNotes: input.customerNotes,
        });
      } catch (err) {
        // The random reference already exists (very unlikely): try a new one.
        const duplicateReference = err.code === 'ER_DUP_ENTRY' && String(err.message).includes('uq_bookings_reference');
        if (!duplicateReference || attempt >= 5) throw err;
      }
    }

    const booking = await bookingRepository.findById(bookingId, conn);
    await conn.commit();
    return { booking, quoteReference: quote.quoteReference };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// Owner or admin only.
async function getBookingFor(user, bookingId) {
  const booking = await bookingRepository.findById(bookingId);
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  if (user.role !== 'ADMIN' && booking.customer.id !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own bookings.');
  }
  return booking;
}

// Used by  PATCH /bookings/:id/cancel  and  PATCH /admin/bookings/:id/status
async function changeStatus(user, bookingId, toStatus, reason) {
  const booking = await getBookingFor(user, bookingId); // also checks ownership
  const fromStatus = booking.status;

  const allowedRoles = (TRANSITIONS[fromStatus] || {})[toStatus];
  if (!allowedRoles) {
    throw new AppError(409, 'INVALID_STATUS_TRANSITION', `A ${fromStatus} booking cannot be changed to ${toStatus}.`);
  }
  if (!allowedRoles.includes(user.role)) {
    throw new AppError(409, 'CANCELLATION_NOT_ALLOWED',
      'Only PENDING bookings can be cancelled online. Please contact us to cancel a confirmed booking.');
  }

  // Updates only if nobody changed the status since we read it.
  const updated = await bookingRepository.updateStatus(bookingId, fromStatus, toStatus, reason);
  if (!updated) {
    throw new AppError(409, 'BOOKING_CHANGED', 'This booking was just changed by someone else. Please reload it.');
  }
  return bookingRepository.findById(bookingId);
}

module.exports = { TRANSITIONS, createBooking, getBookingFor, changeStatus };
