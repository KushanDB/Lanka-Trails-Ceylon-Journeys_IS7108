// End-to-end tests in a real browser (Microsoft Edge via playwright-core):
//   React UI -> Express REST (JSON) -> SOAP service (XML) -> MySQL
// Run:  cd tests\e2e  then  npm test     (MySQL must be running)

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');
const stackTools = require('./stack');

const { URLS } = stackTools;
const RUN = Date.now().toString(36);
const CUSTOMER = { name: 'Amaya Perera', email: `e2e-${RUN}@example.test`, password: 'Passw0rd1' };
const SHOTS = path.join(__dirname, 'output');

let stack;
let browser;
let page;
let pool; // backend DB pool, only for checks and cleanup

test.before(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  stack = await stackTools.startStack();
  pool = require(path.join(stackTools.ROOT, 'backend', 'src', 'config', 'db'));
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000);
});

test.after(async () => {
  if (browser) await browser.close();
  if (pool) {
    await pool.execute(`DELETE b FROM bookings b JOIN users u ON u.id = b.user_id WHERE u.email LIKE ?`, [`e2e-${RUN}%`]);
    await pool.execute('DELETE FROM users WHERE email LIKE ?', [`e2e-${RUN}%`]);
    await pool.execute('DELETE FROM destinations WHERE slug LIKE ?', [`e2e-${RUN}%`]);
    await pool.end();
  }
  if (stack) await stackTools.stopStack(stack);
});

const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

async function signIn(email, password) {
  await page.goto(`${URLS.web}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Sign out' }).first().waitFor();
}

async function signOut() {
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await page.getByRole('link', { name: 'Sign in' }).first().waitFor();
}

async function checkAvailability(date, travellers) {
  await page.goto(`${URLS.web}/packages/1`);
  await page.getByLabel('Travel date').fill(date);
  await page.getByLabel('Travellers').fill(String(travellers));
  await page.getByRole('button', { name: 'Check availability & price' }).click();
}

// Books package 1 through the UI and returns the booking reference.
async function bookTrip(date, travellers) {
  await checkAvailability(date, travellers);
  await page.getByTestId('quote').waitFor();
  await page.getByRole('button', { name: 'Continue to booking' }).click();
  await page.getByRole('heading', { name: 'Review your booking' }).waitFor();
  await page.getByRole('button', { name: 'Confirm booking request' }).click();
  await page.getByText('Booking request received').waitFor();
  return (await page.getByTestId('booking-reference').textContent()).trim();
}

// ---------------------------------------------------------------- public pages

test('home page lists destinations and tours from the REST API', async () => {
  await page.goto(URLS.web);
  for (const name of ['Sigiriya', 'Ella', 'Galle']) {
    await page.getByRole('heading', { name, exact: true }).first().waitFor();
  }
  await page.getByText('from, per traveller').first().waitFor();
  await shot('01-home');
});

test('package filters use the URL and the API (max 2 days -> 2 tours)', async () => {
  await page.goto(`${URLS.web}/packages?maxDays=2`);
  await page.getByText('2 tours found').waitFor();
  assert.equal(await page.getByLabel('Max days').inputValue(), '2');
});

test('destination detail shows its tours; unknown package shows a not-found message', async () => {
  await page.goto(`${URLS.web}/destinations`);
  await page.getByRole('link', { name: /Kandy/ }).first().click();
  await page.getByRole('heading', { name: 'Tours visiting Kandy' }).waitFor();
  await page.getByText('Kandy Cultural Experience').waitFor();
  await page.goto(`${URLS.web}/packages/999999`);
  await page.getByText('Package not found.').waitFor();
});

test('protected pages send a signed-out visitor to the sign-in page', async () => {
  await page.goto(`${URLS.web}/my-bookings`);
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await page.goto(`${URLS.web}/packages/1`);
  await page.getByRole('link', { name: 'Sign in to check' }).waitFor();
});

// ---------------------------------------------------------------- customer workflow

test('registration validates on the client, then creates the account', async () => {
  await page.goto(`${URLS.web}/register`);
  await page.getByLabel('Full name').fill(CUSTOMER.name);
  await page.getByLabel('Email').fill(CUSTOMER.email);
  await page.getByLabel('Password', { exact: true }).fill(CUSTOMER.password);
  await page.getByLabel('Confirm password').fill('Different1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('The passwords do not match.').waitFor();

  await page.getByLabel('Confirm password').fill(CUSTOMER.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).first().waitFor();

  const [rows] = await pool.execute('SELECT role FROM users WHERE email = ?', [CUSTOMER.email]);
  assert.equal(rows[0].role, 'CUSTOMER');
});

test('availability + quotation come from the SOAP partner (28,000 x 2)', async () => {
  await checkAvailability('2027-02-15', 2);
  await page.getByTestId('quote').waitFor();
  assert.match(await page.getByTestId('quote-total').textContent(), /LKR\s*56,000/);
  await shot('02-package-quote');
});

test('insufficient capacity is shown as "Not available"', async () => {
  await checkAvailability('2027-01-05', 3);
  await page.getByText('Not available').waitFor();
  await page.getByText(/Only 2 place\(s\) left/).waitFor();
});

test('no partner rate for the date shows the API message', async () => {
  await checkAvailability('2027-10-15', 2);
  await page.getByText('No price is available for this package on the selected date.', { exact: false }).waitFor();
});

let firstReference;
test('booking: review -> confirm creates a PENDING booking with the SOAP price', async () => {
  firstReference = await bookTrip('2027-02-15', 2);
  assert.match(firstReference, /^BK-\d{8}-[0-9A-F]{6}$/);
  await page.getByText('PENDING', { exact: true }).first().waitFor();
  await shot('03-booking-created');

  const [rows] = await pool.execute('SELECT status, unit_price, total_price FROM bookings WHERE booking_reference = ?', [firstReference]);
  assert.deepEqual(rows[0], { status: 'PENDING', unit_price: '28000.00', total_price: '56000.00' });
});

test('my bookings lists the booking; customer cancels it with a reason', async () => {
  await page.getByRole('link', { name: 'My bookings' }).first().click();
  await page.getByRole('heading', { name: 'My bookings' }).waitFor();
  await page.getByRole('link', { name: new RegExp(firstReference) }).click();
  await page.getByTestId('booking-reference').waitFor();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Reason (optional)').fill('Dates changed');
  await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await page.getByText('This booking has been cancelled.').waitFor();

  const [rows] = await pool.execute('SELECT status, cancellation_reason FROM bookings WHERE booking_reference = ?', [firstReference]);
  assert.deepEqual(rows[0], { status: 'CANCELLED', cancellation_reason: 'Dates changed' });
});

test('a customer cannot open admin pages', async () => {
  await page.goto(`${URLS.web}/admin`);
  await page.getByText('This page is for administrators only.').waitFor();
});

// ---------------------------------------------------------------- admin

let secondReference;
test('admin confirms a customer booking from the bookings page', async () => {
  secondReference = await bookTrip('2027-06-10', 1); // off-peak date
  await signOut(); // signing out on a protected page must not carry it over to the next user
  assert.equal(new URL(page.url()).pathname, '/');

  const admin = stackTools.adminCredentials();
  await signIn(admin.email, admin.password);
  try {
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  } catch (err) {
    await shot('debug-admin-login');
    throw new Error(`Dashboard not shown; URL is ${page.url()}`);
  }
  await shot('04-admin-dashboard');

  await page.getByRole('link', { name: 'Bookings', exact: true }).click();
  await page.getByLabel('Reference, email or name').fill(secondReference);
  await page.getByRole('button', { name: 'Filter' }).click();
  const row = page.getByRole('row', { name: new RegExp(secondReference) });
  await row.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await page.getByText(`Booking ${secondReference} is now CONFIRMED.`).waitFor();
  await shot('05-admin-bookings');

  const [rows] = await pool.execute('SELECT status, unit_price FROM bookings WHERE booking_reference = ?', [secondReference]);
  assert.deepEqual(rows[0], { status: 'CONFIRMED', unit_price: '25000.00' });
});

test('admin creates a destination, then deactivates it (hidden from the public)', async () => {
  const name = `E2E Lagoon ${RUN}`;
  await page.goto(`${URLS.web}/admin/destinations/new`);
  await page.getByLabel('Name').fill(name);
  assert.equal(await page.getByLabel('Slug (used in links)').inputValue(), `e2e-lagoon-${RUN}`, 'slug suggested from name');
  await page.getByLabel('Slug (used in links)').fill(`e2e-${RUN}-lagoon`);
  await page.getByLabel('District').fill('Batticaloa');
  await page.getByLabel('Short description').fill('A calm lagoon (test data).');
  await page.getByLabel('Description', { exact: true }).fill('Created by the end-to-end tests.');
  await page.getByRole('button', { name: 'Create destination' }).click();

  const item = page.getByRole('listitem').filter({ hasText: name });
  await item.getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  await page.getByText(`"${name}" is now inactive.`).waitFor();

  const res = await fetch(`${URLS.api}/destinations`);
  const publicNames = (await res.json()).data.map((d) => d.name);
  assert.ok(!publicNames.includes(name));
});

test('admin edit form round-trips a package without changing its data', async () => {
  const [[before]] = await pool.execute('SELECT * FROM packages WHERE id = 1');
  await page.goto(`${URLS.web}/admin/packages/1/edit`);
  assert.equal(await page.getByLabel('Package code').inputValue(), 'PKG-SIG-2D');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('heading', { name: 'Packages' }).waitFor();
  const [[after]] = await pool.execute('SELECT * FROM packages WHERE id = 1');
  const { updated_at: u1, ...b } = before;
  const { updated_at: u2, ...a } = after;
  assert.deepEqual(a, b);
  await signOut();
});

// ---------------------------------------------------------------- SOAP downtime (Phase 5)

test('SOAP service stopped: the UI shows a clear message and no booking is made; it recovers after restart', async () => {
  await signIn(CUSTOMER.email, CUSTOMER.password);
  const [[before]] = await pool.execute('SELECT COUNT(*) AS n FROM bookings');

  await stackTools.stopProcess(stack.soap);
  await checkAvailability('2027-02-15', 2);
  await page.getByText('Partner service unavailable').waitFor();
  await page.getByText('Availability cannot be checked right now.', { exact: false }).waitFor();
  await shot('06-soap-down');

  stack.soap = await stackTools.startSoap();
  await checkAvailability('2027-02-15', 2);
  await page.getByTestId('quote').waitFor();

  const [[after]] = await pool.execute('SELECT COUNT(*) AS n FROM bookings');
  assert.equal(after.n, before.n);
});

// ---------------------------------------------------------------- responsive

test('mobile layout: menu button opens the navigation', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URLS.web);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('navigation', { name: 'Main mobile' }).getByRole('link', { name: 'Tour packages' }).click();
  await page.getByRole('heading', { name: 'Tour packages' }).waitFor();
  await shot('07-mobile-packages');
  await page.setViewportSize({ width: 1280, height: 900 });
});
