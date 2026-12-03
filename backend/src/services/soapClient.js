// =====================================================================
//  SOAP CLIENT  -  how the Express backend talks to the partner service
//
//  1. soap.createClientAsync(WSDL URL) downloads the WSDL and builds a
//     JavaScript object with one method per WSDL operation.
//  2. client.CheckAvailabilityAsync({...}) builds a real SOAP XML
//     envelope, POSTs it to the endpoint in <soap:address>, and parses
//     the XML response back into a JavaScript object.
//  3. We CHECK every value in that response before trusting it, and turn
//     every kind of failure into an AppError with a REST status code.
//
//  Nothing here ever reads the partner database: the only way to get
//  partner data is through these SOAP calls.
// =====================================================================

const soap = require('soap');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { toCents } = require('../utils/money');

let clientPromise = null; // the client is built once and then reused

function getClient() {
  if (!clientPromise) {
    clientPromise = soap
      .createClientAsync(config.soap.wsdlUrl, {
        wsdl_options: { timeout: config.soap.timeoutMs }, // WSDL download timeout
        // By default node-soap turns xsd:date '2027-02-15' into a JavaScript
        // Date object. Keep it as the exact text, so no time zone can shift it.
        customDeserializer: { date: (text) => text },
        // node-soap also keeps its own WSDL cache; we already keep the
        // client, so turn it off: a rebuilt client really re-reads the WSDL.
        disableCache: true,
      })
      .then((client) => {
        if (config.soap.logXml) attachXmlLogging(client);
        return client;
      })
      .catch((err) => {
        // Forget the failed attempt, so the next request tries again.
        // This is what lets the backend recover when the SOAP service is
        // started again, without restarting Express.
        clientPromise = null;
        throw err;
      });
  }
  return clientPromise;
}

// Used by the tests (and useful if the WSDL URL is changed at runtime).
function resetClient() {
  clientPromise = null;
}

// Print the real XML going out and coming back (SOAP_LOG_XML=true).
function attachXmlLogging(client) {
  const readable = (xml) => String(xml).replace(/>\s*</g, '>\n<'); // one element per line
  client.on('request', (xml) => console.log('\n[SOAP request -> partner]\n' + readable(xml)));
  client.on('response', (xml) => {
    // node-soap also fires this event (with no body) when the call failed
    console.log('[SOAP response <- partner]\n' + (xml ? readable(xml) : '(no response)') + '\n');
  });
}

// ---------------------------------------------------------------------
// Error mapping: SOAP / network problem  ->  AppError (REST status + code)
// ---------------------------------------------------------------------

// Network error codes meaning "we could not reach the SOAP service".
const UNREACHABLE_CODES = [
  'ECONNREFUSED', // nothing listening on the port (service stopped)
  'ECONNABORTED', // our timeout fired (axios uses this code)
  'ETIMEDOUT',
  'ECONNRESET',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
];

// SOAP fault errorCode (from <detail><PartnerFault>)  ->  REST error.
const FAULT_MAP = {
  INVALID_DATE: [400, 'INVALID_TRAVEL_DATE', 'The travel date is not valid.'],
  INVALID_TRAVELLER_COUNT: [400, 'INVALID_TRAVELLER_COUNT', 'The number of travellers is not valid.'],
  RATE_NOT_FOUND: [409, 'QUOTATION_UNAVAILABLE', 'No price is available for this package on the selected date. Please choose another date.'],
  // Our package points at a partner service code the partner does not
  // know: that is our configuration problem, not the customer's input.
  UNKNOWN_SERVICE_CODE: [502, 'PARTNER_SERVICE_ERROR', 'This package cannot be checked with the travel partner right now.'],
};

function partnerError() {
  return new AppError(502, 'PARTNER_SERVICE_ERROR', 'The travel partner service returned an unexpected response. Please try again later.');
}

function unavailableError() {
  return new AppError(503, 'SOAP_SERVICE_UNAVAILABLE', 'Availability cannot be checked right now. Please try again later.');
}

function mapSoapError(err, operation) {
  // (a) A SOAP fault: node-soap parsed the fault XML into err.root.
  const fault = err && err.root && err.root.Envelope && err.root.Envelope.Body && err.root.Envelope.Body.Fault;
  if (fault) {
    const partnerFault = fault.detail && fault.detail.PartnerFault;
    const errorCode = partnerFault && partnerFault.errorCode;
    console.warn(`[SOAP] ${operation} fault: ${errorCode || 'no errorCode'} - ${fault.faultstring}`);
    const mapped = FAULT_MAP[errorCode];
    if (mapped) return new AppError(mapped[0], mapped[1], mapped[2]);
    return partnerError(); // INTERNAL_ERROR, INVALID_REQUEST, anything unknown
  }

  // (b) The service could not be reached, or did not answer in time.
  if (err && UNREACHABLE_CODES.includes(err.code)) {
    console.warn(`[SOAP] ${operation}: partner service unreachable (${err.code})`);
    return unavailableError();
  }

  // (c) Anything else: HTTP error page, broken XML, bad WSDL, ...
  //     Log one short diagnostic line (the full error object is huge).
  const httpStatus = err && err.response && err.response.status;
  console.error(`[SOAP] ${operation}: unexpected error` +
    (httpStatus ? ` (HTTP ${httpStatus})` : '') + `: ${err && err.message}`);
  return partnerError();
}

// ---------------------------------------------------------------------
// Response checks: never trust a response blindly, even from a partner.
// ---------------------------------------------------------------------

function checkEcho(result, query) {
  return (
    String(result.serviceCode) === query.serviceCode &&
    String(result.travelDate) === query.travelDate &&
    Number(result.travellerCount) === query.travellerCount
  );
}

function invalidResponse(operation, reason) {
  console.error(`[SOAP] ${operation}: invalid response (${reason})`);
  return partnerError();
}

// Calls one SOAP operation and turns every failure into an AppError.
async function callOperation(operation, query) {
  let client;
  try {
    client = await getClient();
  } catch (err) {
    throw mapSoapError(err, operation + ' (loading WSDL)');
  }

  try {
    // e.g. client.CheckAvailabilityAsync(args, { timeout })
    //  -> resolves to [result, rawResponseXml, soapHeader, rawRequestXml]
    const [result] = await client[operation + 'Async'](query, { timeout: config.soap.timeoutMs });
    if (!result) throw invalidResponse(operation, 'empty body');
    return result;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw mapSoapError(err, operation);
  }
}

// query = { serviceCode, travelDate: 'YYYY-MM-DD', travellerCount: number }
async function checkAvailability(query) {
  const r = await callOperation('CheckAvailability', query);

  const available = r.available === true || r.available === 'true';
  const availableCapacity = Number(r.availableCapacity);
  if (!checkEcho(r, query)) throw invalidResponse('CheckAvailability', 'echoed values do not match request');
  if (!Number.isInteger(availableCapacity) || availableCapacity < 0) {
    throw invalidResponse('CheckAvailability', 'bad availableCapacity');
  }
  // "available" must agree with the capacity numbers.
  if (available !== availableCapacity >= query.travellerCount) {
    throw invalidResponse('CheckAvailability', 'available flag does not match capacity');
  }

  return { available, availableCapacity, message: String(r.message || '') };
}

async function getQuotation(query) {
  const r = await callOperation('GetQuotation', query);

  const unitCents = toCents(r.unitPrice);
  const totalCents = toCents(r.totalPrice);
  if (!checkEcho(r, query)) throw invalidResponse('GetQuotation', 'echoed values do not match request');
  if (unitCents === null || unitCents <= 0) throw invalidResponse('GetQuotation', 'bad unitPrice');
  // Re-calculate the total ourselves instead of trusting it.
  if (totalCents !== unitCents * query.travellerCount) {
    throw invalidResponse('GetQuotation', 'totalPrice is not unitPrice x travellerCount');
  }
  if (r.currency !== 'LKR') throw invalidResponse('GetQuotation', 'unexpected currency');
  if (!r.quoteReference) throw invalidResponse('GetQuotation', 'missing quoteReference');

  return {
    quoteReference: String(r.quoteReference),
    unitCents,
    totalCents,
    currency: r.currency,
    // node-soap may parse xsd:dateTime into a Date object
    validUntil: r.validUntil instanceof Date ? r.validUntil.toISOString() : String(r.validUntil),
  };
}

module.exports = { checkAvailability, getQuotation, resetClient, mapSoapError };
