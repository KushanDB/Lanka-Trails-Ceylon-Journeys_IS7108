// Loads backend/.env into process.env (built into Node 20.12+, no dotenv)
// and collects every setting the backend uses in ONE object.
// Other files do:  const config = require('../config/env');

const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const config = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',

  auth: {
    secret: process.env.AUTH_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  },

  soap: {
    // The Express backend builds its SOAP client from this WSDL.
    wsdlUrl: process.env.SOAP_WSDL_URL || 'http://localhost:8000/partner?wsdl',
    timeoutMs: Number(process.env.SOAP_TIMEOUT_MS || 5000),
    // When true, the real SOAP XML sent and received is printed (demo).
    logXml: String(process.env.SOAP_LOG_XML || 'false').toLowerCase() === 'true',
  },
};

// Refuse to sign tokens with a missing or weak secret.
function checkConfig() {
  const problems = [];
  if (config.auth.secret.length < 32 || config.auth.secret.startsWith('replace_with')) {
    problems.push('AUTH_SECRET in backend/.env must be a random value of at least 32 characters.');
  }
  if (!Number.isInteger(config.soap.timeoutMs) || config.soap.timeoutMs <= 0) {
    problems.push('SOAP_TIMEOUT_MS must be a positive whole number of milliseconds.');
  }
  return problems;
}

config.checkConfig = checkConfig;
module.exports = config;
