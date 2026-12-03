// Availability (REST -> SOAP) and bookings (plan §15.3, §15.4)
// Uses the REAL SOAP service, started as a separate process.

const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const { DATES } = h;
let server;
let api;
let soapProcess;
let adminToken;
let alice; // customer 1
let bob;   // customer 2
let sigiriya; // PKG-SIG-2D (max 12 travellers)

test.before(async () => {
  const soapPort = await h.freePort();
  soapProcess = await h.startSoapService(soapPort);
  h.useSoapWsdl(`http://127.0.0.1:${soapPort}/partner?wsdl`);

  const started = await h.startApi();
  server = started.server;
  api = h.makeApi(started.baseUrl);
  adminToken = await h.loginAdmin(api);
  alice = await h.registerCustomer(api, 'alice');
  bob = await h.registerCustomer(api, 'bob');
  sigiriya = (await api('GET', '/packages?q=PKG-SIG-2D')).body.data[0];
});

test.after(async () => {
  await h.cleanup();
  server.close();
  await h.stopProcess(soapProcess);
  await h.pool.end();
});

const trip = (overrides = {}) => ({ packageId: sigiriya.id, travelDate: DATES.normal, travellerCount: 2, ...overrides });

function assertError(res, status, code) {
  assert.equal(res.status, status, res.text);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, code);
}

async function bookingCount(userId) {
  const [rows] = await h.pool.execute('SELECT COUNT(*) AS n FROM bookings WHERE user_id = ?', [userId]);
  return Number(rows[0].n);
}

// ---------------- Availability ----------------

test('availability: valid -> prices come from the SOAP service (peak 28,000 x 2)', async () => {
  const res = await api('POST', '/availability/check', trip(), alice.token);
  assert.equal(res.status, 200, res.text);
  const d = res.body.data;
  assert.equal(d.available, true);
  assert.equal(d.availableCapacity, 20);
  assert.equal(d.unitPrice, 28000);   // partner peak rate, NOT the package base_price 25,000
  assert.equal(d.totalPrice, 56000);
  assert.equal(d.currency, 'LKR');
  assert.match(d.quoteReference, /^Q-\d{8}-[0-9A-F]{6}$/);
  assert.ok(!Number.isNaN(Date.parse(d.validUntil)));
});

test('availability: off-peak date gets the off-peak rate', async () => {
  const res = await api('POST', '/availability/check', trip({ travelDate: DATES.offPeak, travellerCount: 3 }), alice.token);
  assert.equal(res.body.data.unitPrice, 25000);
  assert.equal(res.body.data.totalPrice, 75000);
});

test('availability: insufficient capacity / sold out / no inventory -> 200 available:false, no price', async () => {
  for (const [date, count, capacity] of [[DATES.limited, 3, 2], [DATES.soldOut, 1, 0], [DATES.noInventory, 1, 0]]) {
    const res = await api('POST', '/availability/check', trip({ travelDate: date, travellerCount: count }), alice.token);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.data.available, false, date);
    assert.equal(res.body.data.availableCapacity, capacity, date);
    assert.equal(res.body.data.totalPrice, undefined);
  }
  // exactly the places left is fine
  const two = await api('POST', '/availability/check', trip({ travelDate: DATES.limited, travellerCount: 2 }), alice.token);
  assert.equal(two.body.data.available, true);
});

test('availability: no partner rate for the date -> 409 QUOTATION_UNAVAILABLE (SOAP fault RATE_NOT_FOUND)', async () => {
  assertError(await api('POST', '/availability/check', trip({ travelDate: DATES.noRate }), alice.token), 409, 'QUOTATION_UNAVAILABLE');
});

test('availability: requires sign-in', async () => {
  assertError(await api('POST', '/availability/check', trip()), 401, 'AUTH_REQUIRED');
});

test('availability: invalid input is rejected by Express before calling SOAP', async () => {
  const cases = [
    [{ travelDate: '2027-02-30' }, 'travelDate'],
    [{ travelDate: '15/02/2027' }, 'travelDate'],
    [{ travelDate: '2020-01-01' }, 'travelDate'], // past
    [{ travellerCount: 0 }, 'travellerCount'],
    [{ travellerCount: -1 }, 'travellerCount'],
    [{ travellerCount: 2.5 }, 'travellerCount'],
    [{ packageId: 'abc' }, 'packageId'],
  ];
  for (const [change, field] of cases) {
    const res = await api('POST', '/availability/check', trip(change), alice.token);
    assertError(res, 400, 'VALIDATION_ERROR');
    assert.equal(res.body.error.details[0].field, field, JSON.stringify(change));
  }
});

test('availability: more travellers than the package allows -> 400 TOO_MANY_TRAVELLERS', async () => {
  assertError(await api('POST', '/availability/check', trip({ travellerCount: sigiriya.maxTravellers + 1 }), alice.token), 400, 'TOO_MANY_TRAVELLERS');
});

test('availability: missing package -> 404', async () => {
  assertError(await api('POST', '/availability/check', trip({ packageId: 999999 }), alice.token), 404, 'PACKAGE_NOT_FOUND');
});

test('availability/booking: package with a partner code unknown to the partner -> 502 PARTNER_SERVICE_ERROR', async () => {
  const ella = (await api('GET', '/destinations?q=Ella')).body.data[0];
  const created = await api('POST', '/packages', {
    packageCode: `PKG-U${h.RUN_ID.toUpperCase()}`, name: 'Unknown partner code', description: 'test',
    durationDays: 1, basePrice: 1000, maxTravellers: 5, itinerary: 'Day 1', partnerServiceCode: 'SVC-DOES-NOT-EXIST',
    destinationIds: [ella.id],
  }, adminToken);
  assert.equal(created.status, 201, created.text);
  h.created.packageIds.push(created.body.data.id);

  const res = await api('POST', '/availability/check', trip({ packageId: created.body.data.id }), alice.token);
  assertError(res, 502, 'PARTNER_SERVICE_ERROR');
  assert.ok(!res.text.includes('SVC-DOES-NOT-EXIST'), 'partner fault text is not passed through');
});

// ---------------- Booking creation ----------------

test('booking: valid -> 201 PENDING; stored price comes from SOAP, browser prices are ignored', async () => {
  const before = await bookingCount(alice.user.id);
  const res = await api('POST', '/bookings', {
    ...trip(),
    unitPrice: 1, totalPrice: 2, status: 'CONFIRMED', // must all be ignored
    customerNotes: '  Vegetarian meals please  ',
  }, alice.token);
  assert.equal(res.status, 201, res.text);
  const b = res.body.data;
  assert.equal(b.status, 'PENDING');
  assert.match(b.bookingReference, /^BK-\d{8}-[0-9A-F]{6}$/);
  assert.equal(b.unitPrice, 28000);
  assert.equal(b.totalPrice, 56000);
  assert.equal(b.customerNotes, 'Vegetarian meals please');
  assert.equal(b.customer.id, alice.user.id);
  assert.match(b.quoteReference, /^Q-/);

  const [rows] = await h.pool.execute('SELECT * FROM bookings WHERE id = ?', [b.id]);
  assert.equal(rows[0].unit_price, '28000.00');
  assert.equal(rows[0].total_price, '56000.00');
  assert.equal(rows[0].travel_date, DATES.normal);
  assert.equal(rows[0].status, 'PENDING');
  assert.equal(await bookingCount(alice.user.id), before + 1);
});

test('booking: expectedTotalPrice matching the quote -> 201; different -> 409 PRICE_CHANGED and nothing saved', async () => {
  const ok = await api('POST', '/bookings', { ...trip(), expectedTotalPrice: 56000 }, alice.token);
  assert.equal(ok.status, 201, ok.text);

  const before = await bookingCount(alice.user.id);
  const changed = await api('POST', '/bookings', { ...trip(), expectedTotalPrice: 50000 }, alice.token);
  assertError(changed, 409, 'PRICE_CHANGED');
  assert.match(changed.body.error.message, /56000/);
  assert.equal(await bookingCount(alice.user.id), before);
});

test('booking: insufficient capacity -> 409 NOT_AVAILABLE, nothing saved', async () => {
  const before = await bookingCount(alice.user.id);
  assertError(await api('POST', '/bookings', trip({ travelDate: DATES.limited, travellerCount: 3 }), alice.token), 409, 'NOT_AVAILABLE');
  assertError(await api('POST', '/bookings', trip({ travelDate: DATES.soldOut, travellerCount: 1 }), alice.token), 409, 'NOT_AVAILABLE');
  assertError(await api('POST', '/bookings', trip({ travelDate: DATES.noRate }), alice.token), 409, 'QUOTATION_UNAVAILABLE');
  assert.equal(await bookingCount(alice.user.id), before);
});

test('booking: unauthenticated -> 401; admin -> 403 (customers only); invalid input -> 400', async () => {
  assertError(await api('POST', '/bookings', trip()), 401, 'AUTH_REQUIRED');
  assertError(await api('POST', '/bookings', trip(), adminToken), 403, 'FORBIDDEN');
  assertError(await api('POST', '/bookings', trip({ travellerCount: 0 }), alice.token), 400, 'VALIDATION_ERROR');
  assertError(await api('POST', '/bookings', trip({ travelDate: 'tomorrow' }), alice.token), 400, 'VALIDATION_ERROR');
  assertError(await api('POST', '/bookings', { ...trip(), customerNotes: 'x'.repeat(501) }, alice.token), 400, 'VALIDATION_ERROR');
});

test('booking: inactive package cannot be checked or booked', async () => {
  const ella = (await api('GET', '/destinations?q=Ella')).body.data[0];
  const created = await api('POST', '/packages', {
    packageCode: `PKG-I${h.RUN_ID.toUpperCase()}`, name: 'Inactive test', description: 'test',
    durationDays: 1, basePrice: 1000, maxTravellers: 5, itinerary: 'Day 1', partnerServiceCode: 'SVC-SIG-2D',
    destinationIds: [ella.id], isActive: false,
  }, adminToken);
  h.created.packageIds.push(created.body.data.id);
  const t = trip({ packageId: created.body.data.id });
  assertError(await api('POST', '/availability/check', t, alice.token), 404, 'PACKAGE_NOT_FOUND');
  assertError(await api('POST', '/bookings', t, alice.token), 404, 'PACKAGE_NOT_FOUND');
});

// ---------------- Viewing (ownership) ----------------

test('customers see only their own bookings', async () => {
  const aliceBooking = (await api('POST', '/bookings', trip(), alice.token)).body.data;

  const mine = await api('GET', '/bookings/my', undefined, alice.token);
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.length > 0);
  assert.ok(mine.body.data.every((b) => b.customer.id === alice.user.id));

  const bobs = await api('GET', '/bookings/my', undefined, bob.token);
  assert.ok(!bobs.body.data.some((b) => b.id === aliceBooking.id));

  assert.equal((await api('GET', `/bookings/${aliceBooking.id}`, undefined, alice.token)).status, 200);
  assertError(await api('GET', `/bookings/${aliceBooking.id}`, undefined, bob.token), 403, 'FORBIDDEN');
  assert.equal((await api('GET', `/bookings/${aliceBooking.id}`, undefined, adminToken)).status, 200, 'admin may view');
  assertError(await api('GET', '/bookings/999999', undefined, alice.token), 404, 'BOOKING_NOT_FOUND');
  assertError(await api('GET', '/bookings/my'), 401, 'AUTH_REQUIRED');
});

// ---------------- Cancellation and status rules ----------------

test('cancellation: owner cancels PENDING -> CANCELLED with reason + timestamp; second cancel -> 409', async () => {
  const booking = (await api('POST', '/bookings', trip(), alice.token)).body.data;

  assertError(await api('PATCH', `/bookings/${booking.id}/cancel`, {}, bob.token), 403, 'FORBIDDEN');

  const res = await api('PATCH', `/bookings/${booking.id}/cancel`, { reason: 'Change of plans' }, alice.token);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.data.status, 'CANCELLED');
  assert.equal(res.body.data.cancellationReason, 'Change of plans');
  assert.ok(res.body.data.cancelledAt);

  const [rows] = await h.pool.execute('SELECT status, cancelled_at FROM bookings WHERE id = ?', [booking.id]);
  assert.equal(rows[0].status, 'CANCELLED', 'record kept, not deleted');
  assert.ok(rows[0].cancelled_at);

  assertError(await api('PATCH', `/bookings/${booking.id}/cancel`, {}, alice.token), 409, 'INVALID_STATUS_TRANSITION');
});

test('status rules: PENDING->CONFIRMED->COMPLETED allowed; invalid transitions -> 409', async () => {
  const id = (await api('POST', '/bookings', trip(), alice.token)).body.data.id;
  const setStatus = (status, token = adminToken) => api('PATCH', `/admin/bookings/${id}/status`, { status }, token);

  assertError(await setStatus('CONFIRMED', alice.token), 403, 'FORBIDDEN'); // customers cannot use admin route
  assertError(await setStatus('SHIPPED'), 400, 'VALIDATION_ERROR');
  assertError(await setStatus('COMPLETED'), 409, 'INVALID_STATUS_TRANSITION'); // PENDING -> COMPLETED not allowed

  assert.equal((await setStatus('CONFIRMED')).body.data.status, 'CONFIRMED');
  assertError(await setStatus('PENDING'), 409, 'INVALID_STATUS_TRANSITION');
  assertError(await setStatus('REJECTED'), 409, 'INVALID_STATUS_TRANSITION');
  // the customer may not cancel a CONFIRMED booking
  assertError(await api('PATCH', `/bookings/${id}/cancel`, {}, alice.token), 409, 'CANCELLATION_NOT_ALLOWED');

  assert.equal((await setStatus('COMPLETED')).body.data.status, 'COMPLETED');
  assertError(await setStatus('CANCELLED'), 409, 'INVALID_STATUS_TRANSITION'); // final state
});

test('status rules: admin may reject a PENDING booking, and cancel a CONFIRMED one', async () => {
  const id1 = (await api('POST', '/bookings', trip(), alice.token)).body.data.id;
  const rejected = await api('PATCH', `/admin/bookings/${id1}/status`, { status: 'REJECTED' }, adminToken);
  assert.equal(rejected.body.data.status, 'REJECTED');
  assertError(await api('PATCH', `/admin/bookings/${id1}/status`, { status: 'CONFIRMED' }, adminToken), 409, 'INVALID_STATUS_TRANSITION');

  const id2 = (await api('POST', '/bookings', trip(), alice.token)).body.data.id;
  await api('PATCH', `/admin/bookings/${id2}/status`, { status: 'CONFIRMED' }, adminToken);
  const cancelled = await api('PATCH', `/admin/bookings/${id2}/status`, { status: 'CANCELLED', reason: 'Partner closed' }, adminToken);
  assert.equal(cancelled.body.data.status, 'CANCELLED');
  assert.equal(cancelled.body.data.cancellationReason, 'Partner closed');
});

// ---------------- Admin list + dashboard ----------------

test('admin booking list: filters by status and search text; bad filter -> 400', async () => {
  const pending = await api('GET', '/admin/bookings?status=PENDING', undefined, adminToken);
  assert.equal(pending.status, 200);
  assert.ok(pending.body.data.every((b) => b.status === 'PENDING'));

  const byEmail = await api('GET', `/admin/bookings?q=${encodeURIComponent(alice.user.email)}`, undefined, adminToken);
  assert.ok(byEmail.body.data.length > 0);
  assert.ok(byEmail.body.data.every((b) => b.customer.email === alice.user.email));

  const dated = await api('GET', `/admin/bookings?fromDate=${DATES.normal}&toDate=${DATES.normal}`, undefined, adminToken);
  assert.ok(dated.body.data.every((b) => b.travelDate === DATES.normal));

  assertError(await api('GET', '/admin/bookings?status=WRONG', undefined, adminToken), 400, 'VALIDATION_ERROR');
});

test('admin dashboard returns counts by status', async () => {
  const res = await api('GET', '/admin/dashboard', undefined, adminToken);
  assert.equal(res.status, 200);
  const d = res.body.data;
  const sum = Object.values(d.bookingsByStatus).reduce((a, b) => a + b, 0);
  assert.equal(sum, d.totalBookings);
  assert.ok(d.bookingsByStatus.PENDING >= 1);
  assert.equal(d.activeDestinations >= 6, true);
});
