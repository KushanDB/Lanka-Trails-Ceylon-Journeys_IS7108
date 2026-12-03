// POST /api/availability/check
// The REST endpoint that invokes the SOAP service (JSON in -> SOAP XML
// to the partner -> SOAP XML back -> JSON out).

const { validateAvailabilityCheck } = require('../validators/bookingValidator');
const availabilityService = require('../services/availabilityService');
const { fromCents } = require('../utils/money');

async function check(req, res) {
  const trip = validateAvailabilityCheck(req.body);
  const { pkg, availability, quote } = await availabilityService.checkTrip(trip);

  const data = {
    available: availability.available,
    packageId: pkg.id,
    packageName: pkg.name,
    travelDate: trip.travelDate,
    travellerCount: trip.travellerCount,
    availableCapacity: availability.availableCapacity,
    partnerMessage: availability.message,
  };
  if (quote) {
    // Prices come from the SOAP GetQuotation response, never from the browser.
    data.unitPrice = fromCents(quote.unitCents);
    data.totalPrice = fromCents(quote.totalCents);
    data.currency = quote.currency;
    data.quoteReference = quote.quoteReference;
    data.validUntil = quote.validUntil;
  }
  res.json({ success: true, data });
}

module.exports = { check };
