// Authentication and authorization (plan §15.1)

const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let server;
let api;

test.before(async () => {
  const started = await h.startApi();
  server = started.server;
  api = h.makeApi(started.baseUrl);
});

test.after(async () => {
  await h.cleanup();
  server.close();
  await h.pool.end();
});

function assertError(res, status, code) {
  assert.equal(res.status, status, res.text);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, code);
  assert.equal(typeof res.body.error.message, 'string');
}

test('register: valid customer -> 201, token, no password hash in response', async () => {
  const email = h.testEmail('valid');
  const res = await api('POST', '/auth/register', { fullName: 'Nimal Perera', email, password: 'Passw0rd1' });
  assert.equal(res.status, 201, res.text);
  assert.equal(res.body.data.user.email, email);
  assert.equal(res.body.data.user.role, 'CUSTOMER');
  assert.ok(res.body.data.token.split('.').length === 3, 'JWT has 3 parts');
  assert.ok(!res.text.includes('password'), 'response must not contain password fields');

  const [rows] = await h.pool.execute('SELECT password_hash FROM users WHERE email = ?', [email]);
  assert.match(rows[0].password_hash, /^\$2[aby]\$10\$/, 'stored as a bcrypt hash');
});

test('register: a "role" field in the body is ignored (no public admin sign-up)', async () => {
  const email = h.testEmail('sneaky');
  const res = await api('POST', '/auth/register', { fullName: 'Sneaky', email, password: 'Passw0rd1', role: 'ADMIN' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.user.role, 'CUSTOMER');
});

test('register: duplicate email (any letter case) -> 409 EMAIL_TAKEN', async () => {
  const email = h.testEmail('dup');
  await api('POST', '/auth/register', { fullName: 'First', email, password: 'Passw0rd1' });
  const res = await api('POST', '/auth/register', { fullName: 'Second', email: email.toUpperCase(), password: 'Passw0rd1' });
  assertError(res, 409, 'EMAIL_TAKEN');
});

test('register: invalid email, missing password, weak password -> 400 with field details', async () => {
  let res = await api('POST', '/auth/register', { fullName: 'A', email: 'not-an-email', password: 'Passw0rd1' });
  assertError(res, 400, 'VALIDATION_ERROR');
  assert.deepEqual(res.body.error.details.map((d) => d.field), ['email']);

  res = await api('POST', '/auth/register', { fullName: 'A', email: h.testEmail('nopw') });
  assertError(res, 400, 'VALIDATION_ERROR');
  assert.deepEqual(res.body.error.details.map((d) => d.field), ['password']);

  for (const weak of ['short1', 'lettersonly', '12345678']) {
    res = await api('POST', '/auth/register', { fullName: 'A', email: h.testEmail('weak'), password: weak });
    assertError(res, 400, 'VALIDATION_ERROR');
  }

  res = await api('POST', '/auth/register', {});
  assert.deepEqual(res.body.error.details.map((d) => d.field).sort(), ['email', 'fullName', 'password']);
});

test('register: body that is not valid JSON -> 400 INVALID_JSON', async () => {
  const res = await api('POST', '/auth/register', '{"email": ');
  assertError(res, 400, 'INVALID_JSON');
});

test('login: valid -> 200 + token; wrong password and unknown email -> same 401', async () => {
  const email = h.testEmail('login');
  await api('POST', '/auth/register', { fullName: 'Login User', email, password: 'Passw0rd1' });

  const ok = await api('POST', '/auth/login', { email, password: 'Passw0rd1' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.user.email, email);

  const wrong = await api('POST', '/auth/login', { email, password: 'WrongPass1' });
  assertError(wrong, 401, 'INVALID_CREDENTIALS');
  const unknown = await api('POST', '/auth/login', { email: h.testEmail('nobody'), password: 'Passw0rd1' });
  assertError(unknown, 401, 'INVALID_CREDENTIALS');
  assert.equal(wrong.body.error.message, unknown.body.error.message, 'must not reveal which emails exist');
});

test('login: disabled account -> 403 ACCOUNT_DISABLED, and its old token stops working', async () => {
  const { token, user } = await h.registerCustomer(api, 'disabled');
  await h.pool.execute('UPDATE users SET is_active = 0 WHERE id = ?', [user.id]);

  const login = await api('POST', '/auth/login', { email: user.email, password: 'Passw0rd1' });
  assertError(login, 403, 'ACCOUNT_DISABLED');
  assertError(await api('GET', '/auth/me', undefined, token), 401, 'INVALID_TOKEN');
});

test('GET /auth/me: with token -> user; without token -> 401; tampered token -> 401', async () => {
  const { token, user } = await h.registerCustomer(api, 'me');
  const me = await api('GET', '/auth/me', undefined, token);
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.id, user.id);

  assertError(await api('GET', '/auth/me'), 401, 'AUTH_REQUIRED');

  // Change the payload (try to become ADMIN) but keep the old signature.
  const [header, , signature] = token.split('.');
  const fakePayload = Buffer.from(JSON.stringify({ sub: String(user.id), role: 'ADMIN' })).toString('base64url');
  assertError(await api('GET', '/auth/me', undefined, `${header}.${fakePayload}.${signature}`), 401, 'INVALID_TOKEN');
});

test('expired token -> 401 TOKEN_EXPIRED', async () => {
  const jwt = require('jsonwebtoken');
  const { user } = await h.registerCustomer(api, 'expired');
  const expired = jwt.sign({ sub: String(user.id), role: 'CUSTOMER', exp: Math.floor(Date.now() / 1000) - 60 }, h.config.auth.secret);
  assertError(await api('GET', '/auth/me', undefined, expired), 401, 'TOKEN_EXPIRED');
});

test('customer calling admin endpoints -> 403 FORBIDDEN', async () => {
  const { token } = await h.registerCustomer(api, 'notadmin');
  assertError(await api('GET', '/admin/dashboard', undefined, token), 403, 'FORBIDDEN');
  assertError(await api('GET', '/admin/bookings', undefined, token), 403, 'FORBIDDEN');
  assertError(await api('POST', '/destinations', {}, token), 403, 'FORBIDDEN');
  assertError(await api('PATCH', '/packages/1/status', { isActive: false }, token), 403, 'FORBIDDEN');
});

test('admin login works (seeded account) and can open the dashboard', async () => {
  const token = await h.loginAdmin(api);
  const res = await api('GET', '/admin/dashboard', undefined, token);
  assert.equal(res.status, 200);
  assert.equal(typeof res.body.data.totalBookings, 'number');
  assert.equal(res.body.data.currency, 'LKR');
});

test('logout: requires a token and returns 200', async () => {
  const { token } = await h.registerCustomer(api, 'logout');
  assert.equal((await api('POST', '/auth/logout', undefined, token)).status, 200);
  assertError(await api('POST', '/auth/logout'), 401, 'AUTH_REQUIRED');
});

test('login: 5 wrong passwords -> 6th attempt is blocked with 429, even with the right password', async () => {
  const email = h.testEmail('bruteforce');
  await api('POST', '/auth/register', { fullName: 'Target', email, password: 'Passw0rd1' });
  for (let i = 1; i <= 5; i++) {
    assertError(await api('POST', '/auth/login', { email, password: `Wrong${i}pass` }), 401, 'INVALID_CREDENTIALS');
  }
  assertError(await api('POST', '/auth/login', { email, password: 'Passw0rd1' }), 429, 'TOO_MANY_ATTEMPTS');
  // other accounts are not affected
  const other = h.testEmail('notblocked');
  await api('POST', '/auth/register', { fullName: 'Other', email: other, password: 'Passw0rd1' });
  assert.equal((await api('POST', '/auth/login', { email: other, password: 'Passw0rd1' })).status, 200);
});

test('a successful login resets the failure counter', async () => {
  const email = h.testEmail('reset');
  await api('POST', '/auth/register', { fullName: 'Reset', email, password: 'Passw0rd1' });
  for (let i = 0; i < 4; i++) await api('POST', '/auth/login', { email, password: 'WrongPass9' });
  assert.equal((await api('POST', '/auth/login', { email, password: 'Passw0rd1' })).status, 200);
  for (let i = 0; i < 4; i++) await api('POST', '/auth/login', { email, password: 'WrongPass9' });
  assert.equal((await api('POST', '/auth/login', { email, password: 'Passw0rd1' })).status, 200, 'counter started again');
});

test('security headers are set on every response, including errors', async () => {
  for (const res of [await api('GET', '/health'), await api('GET', '/nope')]) {
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  }
});

test('SQL injection attempts are treated as plain text', async () => {
  const injection = "' OR '1'='1";
  const login = await api('POST', '/auth/login', { email: `x${injection}@example.test`, password: injection });
  assertError(login, 401, 'INVALID_CREDENTIALS');
  const search = await api('GET', `/packages?q=${encodeURIComponent(injection)}`);
  assert.equal(search.status, 200);
  assert.equal(search.body.data.length, 0, 'the quote is searched for literally');
  const [[{ n }]] = await h.pool.query('SELECT COUNT(*) AS n FROM packages');
  assert.ok(Number(n) >= 6, 'table untouched');
});

test('unknown route -> 404 JSON; CORS only allows FRONTEND_ORIGIN', async () => {
  assertError(await api('GET', '/does-not-exist'), 404, 'ROUTE_NOT_FOUND');
  const res = await api('GET', '/health');
  assert.equal(res.headers.get('access-control-allow-origin'), h.config.frontendOrigin);
  assert.equal(res.headers.get('x-powered-by'), null);
});
