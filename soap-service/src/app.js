// Builds and starts the SOAP server.
//   POST /partner        SOAP 1.1 endpoint (CheckAvailability, GetQuotation)
//   GET  /partner?wsdl   the WSDL contract
//   GET  /               short info page

const fs = require('fs');
const path = require('path');
const express = require('express');
const soap = require('soap');
const config = require('./config/env');
const partnerService = require('./soap/partnerService');
const requestGuard = require('./soap/requestGuard');

const SOAP_PATH = '/partner';
const WSDL_FILE = path.join(__dirname, '..', 'wsdl', 'partner-service.wsdl');

// Pretty-print XML for the console (demo only).
function formatXml(xml) {
  let indent = 0;
  return String(xml)
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((line) => {
      if (/^<\//.test(line)) indent = Math.max(indent - 1, 0);
      const out = '  '.repeat(indent) + line;
      if (/^<[^!?/][^>]*[^/]>$/.test(line) && !/<\/[^>]+>$/.test(line)) indent += 1;
      return out;
    })
    .join('\n');
}

// Starts listening on `port` (0 = any free port, used by tests).
// Resolves with the Node http.Server once it is listening.
function startServer(port = config.port) {
  return new Promise((resolve, reject) => {
    const app = express();

    app.get('/', (req, res) => {
      res.type('text/plain').send(
        'PartnerTravelService (simulated travel partner, IS 7108)\n' +
        `WSDL: ${req.protocol}://${req.get('host')}${SOAP_PATH}?wsdl\n`
      );
    });

    // Read the raw XML body as text, then run our guard before node-soap.
    app.use(SOAP_PATH, express.text({ type: () => true, limit: '100kb' }), requestGuard);

    const server = app.listen(port, () => {
      const actualPort = server.address().port;
      // Make the WSDL's <soap:address location="..."> show the real port.
      const wsdlXml = fs
        .readFileSync(WSDL_FILE, 'utf8')
        .replace(/(<soap:address location=")[^"]*(")/, `$1http://localhost:${actualPort}${SOAP_PATH}$2`);

      const soapServer = soap.listen(app, {
        path: SOAP_PATH,
        services: partnerService,
        xml: wsdlXml,
        // Second safety net: if node-soap itself hits an error, answer with
        // a SOAP fault instead of a plain-text stack trace.
        returnFault: true,
        // Keep xsd:date and xsd:int values as the raw text from the request,
        // so validation.js can check them exactly.
        customDeserializer: {
          date: (text) => text,
          int: (text) => text,
        },
        // node-soap parses the WSDL and adds its route ASYNCHRONOUSLY.
        // Only after this callback is the /partner route really ready.
        callback: (err) => {
          if (err) return reject(err);
          // Anything else: plain 404 (must come AFTER the SOAP route).
          app.use((req, res) => res.status(404).type('text/plain').send('Not found'));
          resolve(server);
        },
      });

      if (config.logXml) {
        soapServer.log = (type, data) => {
          if (type === 'received' || type === 'replied') {
            const title = type === 'received' ? 'SOAP REQUEST received' : 'SOAP RESPONSE sent';
            console.log(`\n----- ${title} (${new Date().toISOString()}) -----\n${formatXml(data)}\n`);
          }
        };
      }
    });
    server.on('error', reject);
  });
}

module.exports = { startServer, SOAP_PATH };
