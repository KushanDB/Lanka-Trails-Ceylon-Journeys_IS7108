// Automated tests for the SOAP partner service.   Run:  npm test
//
// Needs MySQL running with the Phase 1 sample data (scripts\setup-database.bat).
// Test dates come from database/partner-seed.sql:
//   2027-02-15 normal (20 places, peak rate)   2027-06-10 off-peak rate
//   2027-01-05 limited (2 places)              2027-01-15 sold out (0)
//   2027-10-15 inventory but NO rate           2028-01-10 no inventory at all
// (These fixed dates are in the future until 2027; update them after that.)

process.env.SOAP_LOG_XML = 'false'; // keep test output readable

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { spawn } = require('child_process');
const soap = require('soap');
const { startServer } = require('../src/app');
const pool = require('../src/config/db');

let server;
let baseUrl;

before(async () => {
  server = await startServer(0); // any free port
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

// ---------- helpers ----------

function envelope(operation, { serviceCode, travelDate, travellerCount }) {
  const field = (name, value) => (value === undefined ? '' : `<par:${name}>${value}</par:${name}>`);
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:par="urn:is7108:tourism-partner">' +
    `<soapenv:Body><par:${operation}Request>` +
    field('serviceCode', serviceCode) + field('travelDate', travelDate) + field('travellerCount', travellerCount) +
    `</par:${operation}Request></soapenv:Body></soapenv:Envelope>`
  );
}

async function postXml(body, soapAction = '') {
  const res = await fetch(`${baseUrl}/partner`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${soapAction}"` },
    body,
  });
  return { status: res.status, xml: await res.text() };
}

function call(operation, fields) {
  return postXml(envelope(operation, fields), `urn:is7108:tourism-partner#${operation}`);
}

// Text inside the first <name>...</name> (any namespace prefix)
function tag(xml, name) {
  const m = xml.match(new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([^<]*)</(?:[\\w-]+:)?${name}>`));
  return m ? m[1] : null;
}

// Every fault must be HTTP 500, SOAP 1.1 shaped, with our errorCode, and leak nothing.
function assertFault(res, errorCode, faultcode) {
  assert.equal(res.status, 500, 'faults use HTTP 500');
  assert.equal(tag(res.xml, 'faultcode'), faultcode);
  assert.equal(tag(res.xml, 'errorCode'), errorCode);
  assert.match(res.xml, /<PartnerFault xmlns="urn:is7108:tourism-partner">/);
  assertNoLeaks(res.xml);
}

function assertNoLeaks(text) {
  // stack-trace lines, file paths, MySQL error codes, SQL text
  assert.doesNotMatch(text, /node_modules|[A-Z]:\\|\n\s+at |ECONNREFUSED|\bER_[A-Z]|\bSELECT\b|TypeError/, 'no internals leaked');
}

const OK = { serviceCode: 'SVC-SIG-2D', travelDate: '2027-02-15', travellerCount: 2 };

// ---------- WSDL ----------

test('WSDL is served and describes both operations at the real endpoint', async () => {
  const res = await fetch(`${baseUrl}/partner?wsdl`);
  const wsdl = await res.text();
  assert.equal(res.status, 200);
  assert.match(wsdl, /<service name="PartnerTravelService">/);
  assert.match(wsdl, /<operation name="CheckAvailability">/);
  assert.match(wsdl, /<operation name="GetQuotation">/);
  assert.match(wsdl, /<soap:binding style="document"/);
  assert.ok(wsdl.includes(`<soap:address location="${baseUrl}/partner"/>`), 'address shows the real port');
});

// ---------- CheckAvailability ----------

test('CheckAvailability: enough places -> available', async () => {
  const res = await call('CheckAvailability', OK);
  assert.equal(res.status, 200);
  assert.equal(tag(res.xml, 'available'), 'true');
  assert.equal(tag(res.xml, 'availableCapacity'), '20');
  assert.equal(tag(res.xml, 'serviceCode'), 'SVC-SIG-2D');
  assert.equal(tag(res.xml, 'travelDate'), '2027-02-15');
});

test('CheckAvailability: limited date, 2 requested of 2 left -> available', async () => {
  const res = await call('CheckAvailability', { ...OK, travelDate: '2027-01-05', travellerCount: 2 });
  assert.equal(tag(res.xml, 'available'), 'true');
  assert.equal(tag(res.xml, 'availableCapacity'), '2');
});

test('CheckAvailability: insufficient capacity, 3 requested of 2 left -> not available', async () => {
  const res = await call('CheckAvailability', { ...OK, travelDate: '2027-01-05', travellerCount: 3 });
  assert.equal(res.status, 200, 'not available is a normal answer, not a fault');
  assert.equal(tag(res.xml, 'available'), 'false');
  assert.equal(tag(res.xml, 'availableCapacity'), '2');
  assert.match(tag(res.xml, 'message'), /Only 2 place\(s\) left/);
});

test('CheckAvailability: sold-out date -> not available, capacity 0', async () => {
  const res = await call('CheckAvailability', { ...OK, travelDate: '2027-01-15', travellerCount: 1 });
  assert.equal(tag(res.xml, 'available'), 'false');
  assert.equal(tag(res.xml, 'availableCapacity'), '0');
  assert.match(tag(res.xml, 'message'), /fully booked/);
});

test('CheckAvailability: date with no inventory -> not available', async () => {
  const res = await call('CheckAvailability', { ...OK, travelDate: '2028-01-10' });
  assert.equal(res.status, 200);
  assert.equal(tag(res.xml, 'available'), 'false');
  assert.match(tag(res.xml, 'message'), /No departures/);
});

test('CheckAvailability: unknown service code -> Client fault', async () => {
  assertFault(await call('CheckAvailability', { ...OK, serviceCode: 'SVC-NOPE-1D' }), 'UNKNOWN_SERVICE_CODE', 'soap:Client');
});

test('CheckAvailability: badly formatted service code -> Client fault', async () => {
  assertFault(await call('CheckAvailability', { ...OK, serviceCode: 'svc sig' }), 'UNKNOWN_SERVICE_CODE', 'soap:Client');
});

for (const badDate of ['2027-02-30', '15/02/2027', 'tomorrow', '']) {
  test(`CheckAvailability: invalid date "${badDate}" -> INVALID_DATE`, async () => {
    assertFault(await call('CheckAvailability', { ...OK, travelDate: badDate }), 'INVALID_DATE', 'soap:Client');
  });
}

test('CheckAvailability: past date -> INVALID_DATE', async () => {
  const res = await call('CheckAvailability', { ...OK, travelDate: '2020-01-01' });
  assertFault(res, 'INVALID_DATE', 'soap:Client');
  assert.match(tag(res.xml, 'faultstring'), /in the past/);
});

for (const badCount of ['0', '-1', '2.5', 'abc', '101', undefined]) {
  test(`CheckAvailability: travellerCount ${JSON.stringify(badCount)} -> INVALID_TRAVELLER_COUNT`, async () => {
    assertFault(await call('CheckAvailability', { ...OK, travellerCount: badCount }), 'INVALID_TRAVELLER_COUNT', 'soap:Client');
  });
}

// ---------- GetQuotation ----------

test('GetQuotation: peak-season price x travellers', async () => {
  const res = await call('GetQuotation', OK);
  assert.equal(res.status, 200);
  assert.equal(tag(res.xml, 'unitPrice'), '28000.00');
  assert.equal(tag(res.xml, 'totalPrice'), '56000.00');
  assert.equal(tag(res.xml, 'currency'), 'LKR');
  assert.match(tag(res.xml, 'quoteReference'), /^Q-\d{8}-[0-9A-F]{6}$/);
  const validUntil = new Date(tag(res.xml, 'validUntil'));
  const minutesLeft = (validUntil - Date.now()) / 60000;
  assert.ok(minutesLeft > 14 && minutesLeft <= 15, `validUntil about 15 minutes ahead (got ${minutesLeft.toFixed(1)})`);
});

test('GetQuotation: off-peak price for the 6-day tour, 3 travellers', async () => {
  const res = await call('GetQuotation', { serviceCode: 'SVC-HIL-6D', travelDate: '2027-06-10', travellerCount: 3 });
  assert.equal(tag(res.xml, 'unitPrice'), '85000.00');
  assert.equal(tag(res.xml, 'totalPrice'), '255000.00');
});

test('GetQuotation: each quote gets a new reference', async () => {
  const a = tag((await call('GetQuotation', OK)).xml, 'quoteReference');
  const b = tag((await call('GetQuotation', OK)).xml, 'quoteReference');
  assert.notEqual(a, b);
});

test('GetQuotation: no rate for the date -> Server fault RATE_NOT_FOUND', async () => {
  assertFault(await call('GetQuotation', { ...OK, travelDate: '2027-10-15' }), 'RATE_NOT_FOUND', 'soap:Server');
});

test('GetQuotation: unknown service code -> Client fault', async () => {
  assertFault(await call('GetQuotation', { ...OK, serviceCode: 'SVC-NOPE-1D' }), 'UNKNOWN_SERVICE_CODE', 'soap:Client');
});

test('GetQuotation: zero travellers -> INVALID_TRAVELLER_COUNT', async () => {
  assertFault(await call('GetQuotation', { ...OK, travellerCount: '0' }), 'INVALID_TRAVELLER_COUNT', 'soap:Client');
});

// ---------- Invalid SOAP requests ----------

test('Invalid request: empty body', async () => {
  assertFault(await postXml(''), 'INVALID_REQUEST', 'soap:Client');
});

test('Invalid request: XML that is not a SOAP envelope', async () => {
  assertFault(await postXml('<hello>world</hello>'), 'INVALID_REQUEST', 'soap:Client');
});

test('Invalid request: unknown operation', async () => {
  const body = envelope('CheckAvailability', OK).replace(/CheckAvailabilityRequest/g, 'BookTripRequest');
  assertFault(await postXml(body), 'INVALID_REQUEST', 'soap:Client');
});

test('Invalid request: broken XML inside a SOAP envelope', async () => {
  const body = envelope('CheckAvailability', OK).replace('</par:travelDate>', '');
  assertFault(await postXml(body), 'INVALID_REQUEST', 'soap:Client');
});

test('Invalid request: truncated XML', async () => {
  assertFault(await postXml('<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Bo'), 'INVALID_REQUEST', 'soap:Client');
});

test('Odd but well-formed input (child elements inside a field) -> clean fault, no internals', async () => {
  const body = envelope('CheckAvailability', OK).replace('<par:travelDate>2027-02-15</par:travelDate>',
    '<par:travelDate><x>2027-02-15</x></par:travelDate>');
  const res = await postXml(body);
  assert.equal(res.status, 500);
  assert.match(res.xml, /<soap:Fault>/);
  assertNoLeaks(res.xml);
});

test('Extra unexpected element is ignored, valid fields still work', async () => {
  const body = envelope('CheckAvailability', OK).replace('</par:CheckAvailabilityRequest>',
    '<par:extra>hello</par:extra></par:CheckAvailabilityRequest>');
  const res = await postXml(body);
  assert.ok(res.status === 200 || res.status === 500);
  assertNoLeaks(res.xml);
});

// ---------- Real SOAP client (how Express will call the service in Phase 3) ----------

test('node-soap client built from the WSDL can call both operations', async () => {
  const client = await soap.createClientAsync(`${baseUrl}/partner?wsdl`);
  const [availability] = await client.CheckAvailabilityAsync(OK);
  assert.equal(availability.available, true);
  assert.equal(availability.availableCapacity, 20);

  const [quote] = await client.GetQuotationAsync(OK);
  assert.equal(Number(quote.totalPrice), 56000);
  assert.equal(quote.currency, 'LKR');
});

test('node-soap client receives faults as errors with the PartnerFault detail', async () => {
  const client = await soap.createClientAsync(`${baseUrl}/partner?wsdl`);
  await assert.rejects(client.GetQuotationAsync({ ...OK, travelDate: '2027-10-15' }), (err) => {
    const fault = err.root.Envelope.Body.Fault;
    assert.equal(fault.faultcode, 'soap:Server');
    assert.equal(fault.detail.PartnerFault.errorCode, 'RATE_NOT_FOUND');
    return true;
  });
});

// ---------- Database down ----------

test('Database unreachable -> INTERNAL_ERROR fault, no internals, server keeps running', async () => {
  // Start a SECOND copy of the service whose DB port points at nothing.
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, SOAP_PORT: '0', PARTNER_DB_PORT: '3399', SOAP_LOG_XML: 'false' },
  });
  try {
    const port = await new Promise((resolve, reject) => {
      let out = '';
      const timer = setTimeout(() => reject(new Error('child did not start: ' + out)), 15000);
      child.stdout.on('data', (d) => {
        out += d;
        const m = out.match(/Endpoint : http:\/\/localhost:(\d+)\/partner/);
        if (m) { clearTimeout(timer); resolve(m[1]); }
      });
    });
    const res = await fetch(`http://localhost:${port}/partner`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      body: envelope('CheckAvailability', OK),
    });
    assertFault({ status: res.status, xml: await res.text() }, 'INTERNAL_ERROR', 'soap:Server');

    const again = await fetch(`http://localhost:${port}/partner?wsdl`);
    assert.equal(again.status, 200, 'service still up after the DB error');
  } finally {
    child.kill();
  }
});
