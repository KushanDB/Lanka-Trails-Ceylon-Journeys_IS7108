// Availability + quotation: the REST -> SOAP integration (plan §5.7, §9.6)
//
//   1. read the package and its partner_service_code from tourism_app_db
//   2. SOAP CheckAvailability  (partner inventory)
//   3. SOAP GetQuotation       (partner rates) - only if available
//   4. return plain JSON values (prices in cents inside the backend)

const AppError = require('../utils/AppError');
const packageRepository = require('../repositories/packageRepository');
const soapClient = require('./soapClient');

// trip = { packageId, travelDate, travellerCount }   (already validated)
async function checkTrip(trip) {
  const pkg = await packageRepository.findById(trip.packageId);
  if (!pkg || !pkg.isActive) {
    throw new AppError(404, 'PACKAGE_NOT_FOUND', 'This package does not exist or is no longer offered.');
  }
  if (trip.travellerCount > pkg.maxTravellers) {
    throw new AppError(400, 'TOO_MANY_TRAVELLERS',
      `This package allows at most ${pkg.maxTravellers} travellers per booking.`);
  }

  // What we send to the partner: its OWN service code, not our package id.
  const query = {
    serviceCode: pkg.partnerServiceCode,
    travelDate: trip.travelDate,
    travellerCount: trip.travellerCount,
  };

  const availability = await soapClient.checkAvailability(query);
  const quote = availability.available ? await soapClient.getQuotation(query) : null;

  return { pkg, availability, quote };
}

module.exports = { checkTrip };
