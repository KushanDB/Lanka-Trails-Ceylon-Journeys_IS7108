// Express middleware that runs BEFORE node-soap on POST /partner.
//
// node-soap answers some broken requests (malformed XML, not a SOAP
// envelope, unknown operation) with non-standard faults or even plain-text
// stack traces containing file paths. This guard parses the XML first with
// a strict parser and rejects bad requests with a clean SOAP 1.1 fault
// (errorCode INVALID_REQUEST), so callers never see library internals.

const sax = require('sax');
const { faultEnvelopeXml } = require('./faults');

const KNOWN_REQUEST_ELEMENTS = ['CheckAvailabilityRequest', 'GetQuotationRequest'];

function reject(res, message) {
  res.status(500).type('text/xml; charset=utf-8').send(faultEnvelopeXml('INVALID_REQUEST', message));
}

// Reads the XML once and returns { error } or { rootName, hasBody, operation }.
function inspectXml(xml) {
  const parser = sax.parser(true, { xmlns: true }); // strict = must be well-formed
  const stack = [];
  const result = { rootName: null, hasBody: false, operation: null };
  let error = null;

  parser.onerror = (err) => {
    error = err;
    parser.error = null; // stop sax from throwing again
  };
  parser.onopentag = (node) => {
    const name = node.local;
    if (stack.length === 0) result.rootName = name;
    if (stack.length === 1 && name === 'Body') result.hasBody = true;
    // The first element directly inside <Body> names the operation
    if (stack.length === 2 && stack[1] === 'Body' && result.operation === null) result.operation = name;
    stack.push(name);
  };
  parser.onclosetag = () => stack.pop();

  try {
    parser.write(xml).close();
  } catch (err) {
    error = error || err;
  }
  return error ? { error } : result;
}

function requestGuard(req, res, next) {
  if (req.method !== 'POST') return next(); // GET /partner?wsdl is handled by node-soap

  const body = typeof req.body === 'string' ? req.body : '';
  if (body.trim() === '') {
    return reject(res, 'Request body is empty. Send a SOAP 1.1 envelope.');
  }

  const info = inspectXml(body);
  if (info.error) {
    return reject(res, 'Request body is not well-formed XML.');
  }
  if (info.rootName !== 'Envelope' || !info.hasBody) {
    return reject(res, 'Request is not a SOAP envelope (missing Envelope or Body).');
  }
  if (!KNOWN_REQUEST_ELEMENTS.includes(info.operation)) {
    return reject(
      res,
      `Unknown operation element "${info.operation || '(none)'}". Expected CheckAvailabilityRequest or GetQuotationRequest.`
    );
  }

  return next();
}

module.exports = requestGuard;
