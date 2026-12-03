// SOAP operation: CheckAvailability
// Input : serviceCode, travelDate, travellerCount
// Output: available, availableCapacity, serviceCode, travelDate, travellerCount, message

const { validateTravelQuery } = require('../validation');
const repo = require('../repositories/partnerRepository');
const { partnerFault } = require('../soap/faults');

async function checkAvailability(args) {
  const { serviceCode, travelDate, travellerCount } = validateTravelQuery(args);

  if (!(await repo.serviceExists(serviceCode))) {
    throw partnerFault('UNKNOWN_SERVICE_CODE', `Service code ${serviceCode} is not offered by this partner.`);
  }

  const inventory = await repo.findInventory(serviceCode, travelDate);

  // Build the answer. "Not available" is a normal answer, NOT a fault.
  let available = false;
  let availableCapacity = 0;
  let message;

  if (!inventory) {
    message = `No departures are scheduled for ${serviceCode} on ${travelDate}.`;
  } else if (!inventory.is_active) {
    message = `${serviceCode} is not operating on ${travelDate}.`;
  } else {
    availableCapacity = inventory.available_capacity;
    if (availableCapacity === 0) {
      message = `${serviceCode} is fully booked on ${travelDate}.`;
    } else if (availableCapacity < travellerCount) {
      message = `Only ${availableCapacity} place(s) left on ${travelDate}; ${travellerCount} requested.`;
    } else {
      available = true;
      message = `${availableCapacity} place(s) available on ${travelDate}.`;
    }
  }

  return { available, availableCapacity, serviceCode, travelDate, travellerCount, message };
}

module.exports = checkAvailability;
