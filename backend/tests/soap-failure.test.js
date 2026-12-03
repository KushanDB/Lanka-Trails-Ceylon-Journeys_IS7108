// SOAP failure handling (plan §5.8, §15.3 "SOAP server unavailable")
//  - SOAP service stopped / not started  -> 503 SOAP_SERVICE_UNAVAILABLE
//  - SOAP service hangs                  -> 503 after SOAP_TIMEOUT_MS
//  - bad SOAP response / unmapped fault  -> 502 PARTNER_SERVICE_ERROR
//  - no booking is ever created from a failed SOAP call
//  - Express recovers by itself when the SOAP service comes back

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const h = require('./helpers');

const WSDL_FILE = path.join(__dirname, '..', '..', 'soap-service', 'wsdl', 'partner-service.wsdl');

let server;
let api;
let customer;
let sigiriya;
let soapPort;
let soapProcess;

test.before(async () => {
  h.config.soap.timeoutMs = 1000; // keep the timeout tests fast
  soapPort = await h.freePort();
  soapProcess = await h.startSoapService(soapPort);
  h.useSoapWsdl(`http://127.0.0.1:${soapPort}/partner?wsdl`);

  const started = await h.startApi();
  server = started.server;
  api = h.makeApi(started.baseUrl);
  customer = await h.registerCustomer(api, 'soapfail');
  sigiriya = (await api('GET', '/packages?q=PKG-SIG-2D')).body.data[0];
});

test.after(async () => {
  await h.cleanup();
  server.close();
  if (fake.server && fake.server.listening) {
    fake.server.closeAllConnections();
    fake.server.close();
  }
  await h.stopProcess(soapProcess);
  await h.pool.end();
});

const trip = { travelDate: '2027-02-15', travellerCount: 2 };
const check = () => api('POST', '/availability/check', { packageId: sigiriya.id, ...trip }, customer.token);
const book = () => api('POST', '/bookings', { packageId: sigiriya.id, ...trip }, customer.token);

async function bookingCount() {
  const [rows] = await h.pool.execute('SELECT COUNT(*) AS n FROM bookings WHERE user_id = ?', [customer.user.id]);
  return Number(rows[0].n);
}

// The error must be controlled: our JSON format, no internals.
function assertControlled(res, status, code) {
  assert.equal(res.status, status, res.text);
  assert.deepEqual(Object.keys(res.body), ['success', 'error']);
  assert.equal(res.body.error.code, code);
  for (const leak of ['ECONNREFUSED', 'ECONNABORTED', 'node_modules', 'at ', '127.0.0.1', 'stack', 'soap:']) {
    assert.ok(!res.text.includes(leak), `response leaks "${leak}": ${res.text}`);
  }
}

// ---------- A small fake SOAP server for misbehaviour tests ----------
// It serves the REAL WSDL (pointing at itself) and answers each call
// according to `fake.mode`.
const fake = { mode: 'ok', server: null, url: null };

function soapEnvelope(body) {
  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${body}</soap:Body></soap:Envelope>`;
}
function faultXml(errorCode) {
  return soapEnvelope(`<soap:Fault><faultcode>soap:Server</faultcode><faultstring>secret internal text</faultstring>` +
    `<detail><PartnerFault xmlns="urn:is7108:tourism-partner"><errorCode>${errorCode}</errorCode><message>secret internal text</message></PartnerFault></detail></soap:Fault>`);
}

async function startFakeSoap() {
  const port = await h.freePort();
  const wsdl = fs.readFileSync(WSDL_FILE, 'utf8')
    .replace(/(<soap:address location=")[^"]*(")/, `$1http://127.0.0.1:${port}/partner$2`);
  fake.server = http.createServer((req, res) => {
    if (req.method === 'GET') {
      if (fake.mode === 'hang-wsdl') return; // never answer
      res.setHeader('Content-Type', 'text/xml');
      return res.end(wsdl);
    }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (fake.mode === 'hang-call') return; // never answer
      const isQuote = body.includes('GetQuotationRequest');
      res.setHeader('Content-Type', 'text/xml; charset=utf-8');
      if (fake.mode === 'fault-internal' || (fake.mode === 'fault-date' && isQuote)) {
        res.statusCode = 500;
        return res.end(faultXml(fake.mode === 'fault-internal' ? 'INTERNAL_ERROR' : 'INVALID_DATE'));
      }
      if (fake.mode === 'html-error') {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'text/html');
        return res.end('<html><body>Bad gateway</body></html>');
      }
      if (!isQuote) {
        return res.end(soapEnvelope(`<CheckAvailabilityResponse xmlns="urn:is7108:tourism-partner"><available>true</available>` +
          `<availableCapacity>20</availableCapacity><serviceCode>SVC-SIG-2D</serviceCode><travelDate>2027-02-15</travelDate>` +
          `<travellerCount>2</travellerCount><message>ok</message></CheckAvailabilityResponse>`));
      }
      // 'wrong-total': 28000 x 2 is NOT 1.00 -> Express must refuse it
      const total = fake.mode === 'wrong-total' ? '1.00' : '56000.00';
      return res.end(soapEnvelope(`<GetQuotationResponse xmlns="urn:is7108:tourism-partner"><quoteReference>Q-FAKE</quoteReference>` +
        `<serviceCode>SVC-SIG-2D</serviceCode><travelDate>2027-02-15</travelDate><travellerCount>2</travellerCount>` +
        `<unitPrice>28000.00</unitPrice><totalPrice>${total}</totalPrice><currency>LKR</currency>` +
        `<validUntil>2030-01-01T00:00:00.000Z</validUntil></GetQuotationResponse>`));
    });
  });
  await new Promise((resolve) => fake.server.listen(port, '127.0.0.1', resolve));
  fake.url = `http://127.0.0.1:${port}/partner?wsdl`;
}

// ---------------- Tests (they run in this order) ----------------

test('baseline: SOAP service running -> 200', async () => {
  const res = await check();
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.data.totalPrice, 56000);
});

test('SOAP service stopped -> 503 SOAP_SERVICE_UNAVAILABLE, and no booking is created', async () => {
  await h.stopProcess(soapProcess);
  const before = await bookingCount();

  assertControlled(await check(), 503, 'SOAP_SERVICE_UNAVAILABLE');
  assertControlled(await book(), 503, 'SOAP_SERVICE_UNAVAILABLE');
  assert.equal(await bookingCount(), before, 'no booking from fabricated availability');
});

test('Express keeps serving non-SOAP endpoints while SOAP is down', async () => {
  assert.equal((await api('GET', '/packages')).status, 200);
  assert.equal((await api('GET', '/bookings/my', undefined, customer.token)).status, 200);
});

test('WSDL cannot be loaded (client never built) -> 503', async () => {
  h.useSoapWsdl(h.config.soap.wsdlUrl); // forget the cached client
  assertControlled(await check(), 503, 'SOAP_SERVICE_UNAVAILABLE');
});

test('SOAP service started again -> Express recovers without a restart', async () => {
  soapProcess = await h.startSoapService(soapPort);
  const res = await check();
  assert.equal(res.status, 200, res.text);
  const booking = await book();
  assert.equal(booking.status, 201, booking.text);
});

test('SOAP service hangs while sending the WSDL -> 503 after the timeout', async () => {
  await startFakeSoap();
  fake.mode = 'hang-wsdl';
  h.useSoapWsdl(fake.url);
  const started = Date.now();
  assertControlled(await check(), 503, 'SOAP_SERVICE_UNAVAILABLE');
  const elapsed = Date.now() - started;
  assert.ok(elapsed >= 900 && elapsed < 4000, `took ${elapsed} ms`);
});

test('SOAP operation hangs -> 503 after the timeout, no booking', async () => {
  fake.mode = 'hang-call';
  h.useSoapWsdl(fake.url);
  const before = await bookingCount();
  const started = Date.now();
  assertControlled(await book(), 503, 'SOAP_SERVICE_UNAVAILABLE');
  assert.ok(Date.now() - started < 4000);
  assert.equal(await bookingCount(), before);
});

test('SOAP response fails our checks (total is not unit x travellers) -> 502, no booking', async () => {
  fake.mode = 'wrong-total';
  const before = await bookingCount();
  assertControlled(await check(), 502, 'PARTNER_SERVICE_ERROR');
  assertControlled(await book(), 502, 'PARTNER_SERVICE_ERROR');
  assert.equal(await bookingCount(), before);
});

test('SOAP fault INTERNAL_ERROR -> 502 and the fault text is not passed on', async () => {
  fake.mode = 'fault-internal';
  const res = await check();
  assertControlled(res, 502, 'PARTNER_SERVICE_ERROR');
  assert.ok(!res.text.includes('secret internal text'));
});

test('SOAP fault INVALID_DATE -> 400 INVALID_TRAVEL_DATE', async () => {
  fake.mode = 'fault-date';
  assertControlled(await check(), 400, 'INVALID_TRAVEL_DATE');
});

test('non-SOAP HTTP error page from the partner -> 502', async () => {
  fake.mode = 'html-error';
  assertControlled(await check(), 502, 'PARTNER_SERVICE_ERROR');
});

test('fake server answering correctly is accepted (proves the checks are not too strict)', async () => {
  fake.mode = 'ok';
  const res = await check();
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.data.quoteReference, 'Q-FAKE');
});
