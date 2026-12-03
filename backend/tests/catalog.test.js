// Destinations and packages (plan §15.2)

const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let server;
let api;
let adminToken;
let customerToken;

test.before(async () => {
  const started = await h.startApi();
  server = started.server;
  api = h.makeApi(started.baseUrl);
  adminToken = await h.loginAdmin(api);
  customerToken = (await h.registerCustomer(api, 'catalog')).token;
});

test.after(async () => {
  await h.cleanup();
  server.close();
  await h.pool.end();
});

function newDestination(overrides = {}) {
  return {
    name: 'Test Beach',
    slug: `test-beach-${h.RUN_ID}`,
    district: 'Test District',
    shortDescription: 'A test destination.',
    description: 'Created by the automated tests.',
    highlights: 'Sunset\nSurfing',
    ...overrides,
  };
}

function newPackage(destinationIds, overrides = {}) {
  return {
    packageCode: `PKG-T${h.RUN_ID.toUpperCase()}`.slice(0, 30),
    name: 'Test Package',
    description: 'Created by the automated tests.',
    durationDays: 2,
    basePrice: 12345.5,
    maxTravellers: 6,
    itinerary: 'Day 1: Arrive\nDay 2: Leave',
    includedItems: 'Hotel',
    partnerServiceCode: 'SVC-SIG-2D',
    destinationIds,
    ...overrides,
  };
}

// ---------------- Destinations ----------------

test('GET /destinations lists the 6 seeded active destinations', async () => {
  const res = await api('GET', '/destinations');
  assert.equal(res.status, 200);
  const names = res.body.data.map((d) => d.name);
  for (const name of ['Ella', 'Sigiriya', 'Kandy', 'Galle', 'Mirissa', 'Nuwara Eliya']) assert.ok(names.includes(name), name);
  assert.ok(res.body.data.every((d) => d.isActive));
  assert.ok(Array.isArray(res.body.data[0].highlights));
});

test('GET /destinations?q= searches by name/district', async () => {
  const res = await api('GET', '/destinations?q=Galle');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length >= 1);
  assert.ok(res.body.data.some((d) => d.name === 'Galle'));
});

test('GET /destinations/:id: missing or non-numeric -> 404', async () => {
  assert.equal((await api('GET', '/destinations/999999')).body.error.code, 'DESTINATION_NOT_FOUND');
  assert.equal((await api('GET', '/destinations/abc')).status, 404);
});

test('POST /destinations: invalid -> 400 with field details; no token -> 401', async () => {
  const res = await api('POST', '/destinations', { name: '', slug: 'Bad Slug!' }, adminToken);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  const fields = res.body.error.details.map((d) => d.field);
  for (const f of ['name', 'slug', 'district', 'shortDescription', 'description']) assert.ok(fields.includes(f), f);

  assert.equal((await api('POST', '/destinations', newDestination())).status, 401);
});

test('admin creates, updates, deactivates a destination; inactive is hidden from the public', async () => {
  const created = await api('POST', '/destinations', newDestination(), adminToken);
  assert.equal(created.status, 201, created.text);
  const id = created.body.data.id;
  h.created.destinationIds.push(id);
  assert.deepEqual(created.body.data.highlights, ['Sunset', 'Surfing']);

  // same slug again -> 409
  const dup = await api('POST', '/destinations', newDestination(), adminToken);
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'SLUG_TAKEN');

  const updated = await api('PUT', `/destinations/${id}`, newDestination({ name: 'Test Beach Updated' }), adminToken);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.name, 'Test Beach Updated');

  const off = await api('PATCH', `/destinations/${id}/status`, { isActive: false }, adminToken);
  assert.equal(off.status, 200);
  assert.equal(off.body.data.isActive, false);

  // public: hidden from list and detail
  assert.equal((await api('GET', `/destinations/${id}`)).status, 404);
  assert.ok(!(await api('GET', '/destinations')).body.data.some((d) => d.id === id));
  // a customer cannot use includeInactive
  assert.ok(!(await api('GET', '/destinations?includeInactive=true', undefined, customerToken)).body.data.some((d) => d.id === id));
  // admin can still see it
  assert.equal((await api('GET', `/destinations/${id}`, undefined, adminToken)).status, 200);
  assert.ok((await api('GET', '/destinations?includeInactive=true', undefined, adminToken)).body.data.some((d) => d.id === id));

  const bad = await api('PATCH', `/destinations/${id}/status`, { isActive: 'no' }, adminToken);
  assert.equal(bad.status, 400);
  assert.equal((await api('PUT', '/destinations/999999', newDestination({ slug: `x-${h.RUN_ID}` }), adminToken)).status, 404);
});

// ---------------- Packages ----------------

test('GET /packages lists active packages with destinations and numeric prices', async () => {
  const res = await api('GET', '/packages');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length >= 6);
  const sig = res.body.data.find((p) => p.packageCode === 'PKG-SIG-2D');
  assert.equal(sig.basePrice, 25000);
  assert.equal(sig.currency, 'LKR');
  assert.deepEqual(sig.destinations.map((d) => d.name), ['Sigiriya']);
  assert.ok(Array.isArray(sig.itinerary));
});

test('GET /packages filters: destinationId, maxPrice, maxDays, q; invalid filter -> 400', async () => {
  const kandy = (await api('GET', '/destinations?q=Kandy')).body.data.find((d) => d.name === 'Kandy');
  const byDest = await api('GET', `/packages?destinationId=${kandy.id}`);
  const codes = byDest.body.data.map((p) => p.packageCode).sort();
  assert.deepEqual(codes, ['PKG-HIL-6D', 'PKG-KDY-2D']);

  const cheap = await api('GET', '/packages?maxPrice=25000');
  assert.ok(cheap.body.data.length > 0 && cheap.body.data.every((p) => p.basePrice <= 25000));

  const short = await api('GET', '/packages?maxDays=2');
  assert.ok(short.body.data.length > 0 && short.body.data.every((p) => p.durationDays <= 2));

  const search = await api('GET', '/packages?q=rail');
  assert.ok(search.body.data.some((p) => p.packageCode === 'PKG-HIL-6D'));

  const bad = await api('GET', '/packages?maxPrice=cheap');
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.details[0].field, 'maxPrice');
});

test('GET /packages/:id: missing -> 404 PACKAGE_NOT_FOUND', async () => {
  const res = await api('GET', '/packages/999999');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'PACKAGE_NOT_FOUND');
});

test('POST /packages: invalid body and unknown destination -> 400', async () => {
  const invalid = await api('POST', '/packages', { packageCode: 'bad code', basePrice: -5, maxTravellers: 500, destinationIds: [] }, adminToken);
  assert.equal(invalid.status, 400);
  const fields = invalid.body.error.details.map((d) => d.field);
  for (const f of ['packageCode', 'basePrice', 'maxTravellers', 'destinationIds', 'partnerServiceCode']) assert.ok(fields.includes(f), f);

  const unknownDest = await api('POST', '/packages', newPackage([999999]), adminToken);
  assert.equal(unknownDest.status, 400);
  assert.equal(unknownDest.body.error.details[0].field, 'destinationIds');
});

test('admin creates, updates and deactivates a package; customers cannot', async () => {
  const dests = (await api('GET', '/destinations')).body.data;
  const ella = dests.find((d) => d.name === 'Ella');
  const galle = dests.find((d) => d.name === 'Galle');

  assert.equal((await api('POST', '/packages', newPackage([ella.id]), customerToken)).status, 403);

  const created = await api('POST', '/packages', newPackage([ella.id, galle.id]), adminToken);
  assert.equal(created.status, 201, created.text);
  const id = created.body.data.id;
  h.created.packageIds.push(id);
  assert.equal(created.body.data.basePrice, 12345.5);
  assert.deepEqual(created.body.data.destinations.map((d) => d.name).sort(), ['Ella', 'Galle']);

  const [rows] = await h.pool.execute('SELECT base_price FROM packages WHERE id = ?', [id]);
  assert.equal(rows[0].base_price, '12345.50', 'stored exactly as DECIMAL');

  const dup = await api('POST', '/packages', newPackage([ella.id]), adminToken);
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'PACKAGE_CODE_TAKEN');

  const updated = await api('PUT', `/packages/${id}`, newPackage([galle.id], { name: 'Updated Test Package', basePrice: '20000' }), adminToken);
  assert.equal(updated.status, 200, updated.text);
  assert.equal(updated.body.data.name, 'Updated Test Package');
  assert.equal(updated.body.data.basePrice, 20000);
  assert.deepEqual(updated.body.data.destinations.map((d) => d.name), ['Galle'], 'links replaced');

  const off = await api('PATCH', `/packages/${id}/status`, { isActive: false }, adminToken);
  assert.equal(off.body.data.isActive, false);
  assert.equal((await api('GET', `/packages/${id}`)).status, 404, 'inactive hidden from public');
  assert.ok(!(await api('GET', '/packages')).body.data.some((p) => p.id === id));
  assert.equal((await api('GET', `/packages/${id}`, undefined, adminToken)).status, 200, 'admin still sees it');
});
