// Shared test helpers.
//  - starts the REAL SOAP service as a separate child process (its own
//    Node process, own .env, own DB user), on a free port
//  - starts the Express app in this process on a random port
//  - api() sends JSON requests with fetch
//  - remembers every row the tests create and deletes ONLY those rows

const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

// Copy of the environment BEFORE backend/.env is loaded, so the SOAP child
// process does not inherit the backend's database credentials.
const cleanEnv = { ...process.env };

const config = require('../src/config/env');
const pool = require('../src/config/db');
const { createApp } = require('../src/app');
const soapClient = require('../src/services/soapClient');

const SOAP_DIR = path.join(__dirname, '..', '..', 'soap-service');
const RUN_ID = Date.now().toString(36); // makes test emails/codes unique per run

// Fixed test dates (database/partner-seed.sql)
const DATES = {
  normal: '2027-02-15',    // 20 places, peak price (SVC-SIG-2D = 28,000)
  offPeak: '2027-06-10',   // off-peak price (SVC-SIG-2D = 25,000)
  limited: '2027-01-05',   // only 2 places
  soldOut: '2027-01-15',   // 0 places
  noRate: '2027-10-15',    // inventory but no rate -> RATE_NOT_FOUND
  noInventory: '2028-01-10',
};

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

// Starts soap-service/src/server.js and waits for its "running" line.
function startSoapService(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/server.js'], {
      cwd: SOAP_DIR,
      env: { ...cleanEnv, SOAP_PORT: String(port), SOAP_LOG_XML: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('SOAP service did not start in 15 s:\n' + output));
    }, 15000);
    const onData = (chunk) => {
      output += chunk;
      if (output.includes('PartnerTravelService (SOAP) running')) {
        clearTimeout(timer);
        resolve(child);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`SOAP service exited (code ${code}):\n${output}`));
    });
  });
}

function stopProcess(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.removeAllListeners('exit');
    child.once('exit', () => resolve());
    child.kill();
  });
}

// Points the backend's SOAP client at a WSDL URL (and forgets the old client).
function useSoapWsdl(url) {
  config.soap.wsdlUrl = url;
  soapClient.resetClient();
}

function startApi() {
  return new Promise((resolve) => {
    const server = createApp().listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}/api` });
    });
  });
}

function makeApi(baseUrl) {
  return async function api(method, urlPath, body, token) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(baseUrl + urlPath, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, body: json, text, headers: res.headers };
  };
}

// ---------- test data tracking / cleanup ----------
const created = { userEmails: [], destinationIds: [], packageIds: [] };

function testEmail(label) {
  const email = `test-${RUN_ID}-${label}@example.test`;
  created.userEmails.push(email);
  return email;
}

async function registerCustomer(api, label) {
  const email = testEmail(label);
  const res = await api('POST', '/auth/register', { fullName: `Test ${label}`, email, password: 'Passw0rd1' });
  if (res.status !== 201) throw new Error('register failed: ' + res.text);
  return { token: res.body.data.token, user: res.body.data.user };
}

async function loginAdmin(api) {
  const res = await api('POST', '/auth/login', {
    email: process.env.ADMIN_SEED_EMAIL,
    password: process.env.ADMIN_SEED_PASSWORD,
  });
  if (res.status !== 200) throw new Error('Admin login failed. Run "npm run seed:admin" first. ' + res.text);
  return res.body.data.token;
}

async function cleanup() {
  if (created.userEmails.length > 0) {
    const marks = created.userEmails.map(() => '?').join(', ');
    await pool.execute(
      `DELETE b FROM bookings b JOIN users u ON u.id = b.user_id WHERE u.email IN (${marks})`,
      created.userEmails
    );
    await pool.execute(`DELETE FROM users WHERE email IN (${marks})`, created.userEmails);
  }
  for (const id of created.packageIds) {
    await pool.execute('DELETE FROM packages WHERE id = ?', [id]); // links cascade
  }
  for (const id of created.destinationIds) {
    await pool.execute('DELETE FROM destinations WHERE id = ?', [id]);
  }
}

module.exports = {
  RUN_ID,
  DATES,
  config,
  pool,
  freePort,
  startSoapService,
  stopProcess,
  useSoapWsdl,
  startApi,
  makeApi,
  created,
  testEmail,
  registerCustomer,
  loginAdmin,
  cleanup,
};
