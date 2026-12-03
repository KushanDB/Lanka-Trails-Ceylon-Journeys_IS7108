// Starts an ISOLATED copy of the whole application for browser tests:
//   SOAP service  -> http://127.0.0.1:18000/partner   (soap-service, own .env)
//   Express API   -> http://localhost:15000/api       (backend, own .env)
//   React (Vite)  -> http://localhost:15173            (frontend)
// Different ports from the normal dev servers, so both can run at once.
// The same MySQL databases are used; tests delete the rows they create.

const path = require('path');
const util = require('util');
const fs = require('fs');
const { spawn } = require('child_process');

// Environment as it was before anything loaded a .env file, so one service
// never inherits another service's database credentials.
const CLEAN_ENV = { ...process.env };

const ROOT = path.join(__dirname, '..', '..');
const PORTS = { soap: 18000, api: 15000, web: 15173 };
const URLS = {
  wsdl: `http://127.0.0.1:${PORTS.soap}/partner?wsdl`,
  api: `http://localhost:${PORTS.api}/api`,
  web: `http://localhost:${PORTS.web}`,
};

// Admin login for the tests: read from backend/.env, kept in memory only.
function adminCredentials() {
  const env = util.parseEnv(fs.readFileSync(path.join(ROOT, 'backend', '.env'), 'utf8'));
  if (!env.ADMIN_SEED_EMAIL || !env.ADMIN_SEED_PASSWORD) {
    throw new Error('Run "npm run seed:admin" in backend/ first.');
  }
  return { email: env.ADMIN_SEED_EMAIL, password: env.ADMIN_SEED_PASSWORD };
}

function startProcess(name, cwd, args, env) {
  const child = spawn(process.execPath, args, {
    cwd: path.join(ROOT, cwd),
    env: { ...CLEAN_ENV, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.log = '';
  const collect = (chunk) => { child.log += chunk; };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  child.processName = name;
  return child;
}

async function waitForUrl(url, child, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (child && child.exitCode !== null) throw new Error(`${child.processName} exited:\n${child.log}`);
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}\n${child ? child.log : ''}`);
}

function stopProcess(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.once('exit', () => resolve());
    child.kill();
  });
}

async function startSoap() {
  const soap = startProcess('SOAP service', 'soap-service', ['src/server.js'], { SOAP_PORT: String(PORTS.soap), SOAP_LOG_XML: 'false' });
  await waitForUrl(URLS.wsdl, soap);
  return soap;
}

async function startStack() {
  const stack = {};
  try {
    stack.soap = await startSoap();
    stack.api = startProcess('Express API', 'backend', ['src/server.js'], {
      PORT: String(PORTS.api),
      FRONTEND_ORIGIN: URLS.web,
      SOAP_WSDL_URL: URLS.wsdl,
      SOAP_TIMEOUT_MS: '3000',
      SOAP_LOG_XML: 'false',
    });
    await waitForUrl(`${URLS.api}/health`, stack.api);
    stack.web = startProcess('Vite', 'frontend', ['node_modules/vite/bin/vite.js', '--port', String(PORTS.web), '--strictPort', '--bypass-lock'], {
      VITE_API_BASE_URL: URLS.api,
    });
    await waitForUrl(URLS.web, stack.web);
    return stack;
  } catch (err) {
    await stopStack(stack);
    throw err;
  }
}

async function stopStack(stack) {
  await Promise.all([stopProcess(stack.web), stopProcess(stack.api), stopProcess(stack.soap)]);
}

module.exports = { ROOT, PORTS, URLS, adminCredentials, startStack, stopStack, startSoap, stopProcess };
