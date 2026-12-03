// Builds SOAP 1.1 faults in the shape node-soap expects.
//
// Throwing the object returned by partnerFault() from an operation makes
// node-soap send:
//
//   HTTP 500
//   <soap:Fault>
//     <faultcode>soap:Client</faultcode>          (caller's mistake)
//     <faultstring>Travel date ...</faultstring>   (or soap:Server = our problem)
//     <detail>
//       <PartnerFault xmlns="urn:is7108:tourism-partner">
//         <errorCode>INVALID_DATE</errorCode>
//         <message>Travel date ...</message>
//       </PartnerFault>
//     </detail>
//   </soap:Fault>

// errorCode -> who is at fault (SOAP 1.1 faultcode)
const FAULT_TYPES = {
  INVALID_REQUEST: 'soap:Client',
  UNKNOWN_SERVICE_CODE: 'soap:Client',
  INVALID_DATE: 'soap:Client',
  INVALID_TRAVELLER_COUNT: 'soap:Client',
  RATE_NOT_FOUND: 'soap:Server',
  INTERNAL_ERROR: 'soap:Server',
};

function partnerFault(errorCode, message) {
  return {
    Fault: {
      faultcode: FAULT_TYPES[errorCode] || 'soap:Server',
      faultstring: message,
      detail: {
        PartnerFault: {
          attributes: { xmlns: 'urn:is7108:tourism-partner' },
          errorCode,
          message,
        },
      },
      statusCode: 500, // SOAP 1.1 over HTTP: faults use HTTP 500
    },
  };
}

// Same fault as a complete XML envelope. Used by the request guard, which
// answers BEFORE node-soap has parsed anything.
function faultEnvelopeXml(errorCode, message) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">' +
    '<soap:Body><soap:Fault>' +
    `<faultcode>${FAULT_TYPES[errorCode] || 'soap:Server'}</faultcode>` +
    `<faultstring>${esc(message)}</faultstring>` +
    '<detail><PartnerFault xmlns="urn:is7108:tourism-partner">' +
    `<errorCode>${esc(errorCode)}</errorCode><message>${esc(message)}</message>` +
    '</PartnerFault></detail>' +
    '</soap:Fault></soap:Body></soap:Envelope>'
  );
}

function isPartnerFault(err) {
  return Boolean(err && err.Fault && err.Fault.detail && err.Fault.detail.PartnerFault);
}

module.exports = { partnerFault, faultEnvelopeXml, isPartnerFault };
