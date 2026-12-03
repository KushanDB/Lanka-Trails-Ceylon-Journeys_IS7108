// Connects the WSDL to our JavaScript functions.
// The nesting must match the WSDL:  <service name> -> <port name> -> <operation name>

const checkAvailability = require('../operations/checkAvailability');
const getQuotation = require('../operations/getQuotation');
const { partnerFault, isPartnerFault } = require('./faults');

// Wraps an operation so that any UNEXPECTED error (e.g. database down) is
// logged on the server and returned to the caller as a generic
// INTERNAL_ERROR fault, never exposing SQL, stack traces or file paths.
function safe(name, operation) {
  return async (args) => {
    try {
      return await operation(args);
    } catch (err) {
      if (isPartnerFault(err)) throw err; // expected faults go out as-is
      console.error(`[${new Date().toISOString()}] ${name} failed:`, err.code || '', err.message);
      throw partnerFault('INTERNAL_ERROR', 'The partner service could not process the request. Please try again later.');
    }
  };
}

const partnerService = {
  PartnerTravelService: {
    PartnerTravelPort: {
      CheckAvailability: safe('CheckAvailability', checkAvailability),
      GetQuotation: safe('GetQuotation', getQuotation),
    },
  },
};

module.exports = partnerService;
