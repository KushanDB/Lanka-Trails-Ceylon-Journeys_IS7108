// Connection pool for tourism_partner_db (the simulated partner database).
// The SOAP service must ONLY connect to tourism_partner_db and never to
// the application's booking tables. Its database user is read-only.

require('./env'); // loads soap-service/.env
const mysql = require('mysql2/promise');

// MySQL 8.x logs users in with 'caching_sha2_password'. Without TLS, the
// driver must fetch the server's RSA public key, which mysql2 blocks by
// default because a man-in-the-middle could swap the key. We only allow it
// when the database is on THIS machine, where there is no network path to
// attack. (MariaDB does not use this login method, so it is ignored there.)
const dbHost = process.env.PARTNER_DB_HOST || '127.0.0.1';
const isLocalDb = ['127.0.0.1', 'localhost', '::1'].includes(dbHost);

const pool = mysql.createPool({
  host: dbHost,
  port: Number(process.env.PARTNER_DB_PORT || 3306),
  user: process.env.PARTNER_DB_USER,
  password: process.env.PARTNER_DB_PASSWORD,
  database: process.env.PARTNER_DB_NAME || 'tourism_partner_db',
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 5000, // fail fast (5 s) if MySQL is not running
  allowPublicKeyRetrieval: isLocalDb,
  // Return DATE columns as 'YYYY-MM-DD' strings (no time-zone shifting).
  dateStrings: true,
});

module.exports = pool;
