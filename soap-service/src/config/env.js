// Loads soap-service/.env into process.env once (built into Node 20.12+).
// Every other file just does require('./env') or require('../config/env').

const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

module.exports = {
  port: Number(process.env.SOAP_PORT || 8000),
  // When true, every SOAP request/response XML is printed in the console
  // (useful for the live demo).
  logXml: String(process.env.SOAP_LOG_XML || 'false').toLowerCase() === 'true',
};
