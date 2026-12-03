// SOAP operation: GetQuotation
// Input : serviceCode, travelDate, travellerCount
// Output: quoteReference, serviceCode, travelDate, travellerCount,
//         unitPrice, totalPrice, currency, validUntil
//
// Total Price = Price Per Person x Number of Travellers
//
// This operation only prices the trip. It does NOT check or reserve
// capacity (that is CheckAvailability's job), and the quote is not stored:
// the partner database user is read-only. Express re-checks both
// availability and price before it creates a booking.

const crypto = require('crypto');
const { validateTravelQuery } = require('../validation');
const repo = require('../repositories/partnerRepository');
const { partnerFault } = require('../soap/faults');

const QUOTE_VALID_MINUTES = 15;

// e.g. Q-20261202-7F3A9C  (date issued + 6 random hex characters)
function newQuoteReference() {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `Q-${today}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

async function getQuotation(args) {
  const { serviceCode, travelDate, travellerCount } = validateTravelQuery(args);

  if (!(await repo.serviceExists(serviceCode))) {
    throw partnerFault('UNKNOWN_SERVICE_CODE', `Service code ${serviceCode} is not offered by this partner.`);
  }

  const rate = await repo.findRate(serviceCode, travelDate);
  if (!rate) {
    throw partnerFault('RATE_NOT_FOUND', `No price is available for ${serviceCode} on ${travelDate}.`);
  }

  // DECIMAL arrives as a string like "28000.00". Work in whole cents
  // (integers) so there are no floating-point rounding errors.
  const unitCents = Math.round(Number(rate.price_per_person) * 100);
  const totalCents = unitCents * travellerCount;

  return {
    quoteReference: newQuoteReference(),
    serviceCode,
    travelDate,
    travellerCount,
    unitPrice: (unitCents / 100).toFixed(2),
    totalPrice: (totalCents / 100).toFixed(2),
    currency: rate.currency,
    validUntil: new Date(Date.now() + QUOTE_VALID_MINUTES * 60 * 1000).toISOString(),
  };
}

module.exports = getQuotation;
