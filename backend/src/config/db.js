// Connection pool for tourism_app_db (the main application database).
// The backend must ONLY connect to tourism_app_db. Partner data
// (inventory and rates) is obtained through the SOAP service.

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Load backend/.env into process.env (built into Node 20.12+, no extra package).
const envFile = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// MySQL 8.x logs users in with 'caching_sha2_password'. Without TLS, the
// driver must fetch the server's RSA public key, which mysql2 blocks by
// default because a man-in-the-middle could swap the key. We only allow it
// when the database is on THIS machine, where there is no network path to
// attack. (MariaDB does not use this login method, so it is ignored there.)
const dbHost = process.env.APP_DB_HOST || '127.0.0.1';
const isLocalDb = ['127.0.0.1', 'localhost', '::1'].includes(dbHost);

const pool = mysql.createPool({
  host: dbHost,
  port: Number(process.env.APP_DB_PORT || 3306),
  user: process.env.APP_DB_USER,
  password: process.env.APP_DB_PASSWORD,
  database: process.env.APP_DB_NAME || 'tourism_app_db',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: isLocalDb,
  // Return DATE columns as 'YYYY-MM-DD' strings so travel dates are never
  // shifted by time-zone conversion.
  dateStrings: true,
});

module.exports = pool;
