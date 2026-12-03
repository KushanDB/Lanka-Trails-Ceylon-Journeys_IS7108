// Entry point:  npm start   (inside soap-service/)

const config = require('./config/env');
const pool = require('./config/db');
const { startServer, SOAP_PATH } = require('./app');

async function main() {
  // Check the database first, but keep running even if it is down:
  // requests will then get an INTERNAL_ERROR SOAP fault instead of a crash.
  try {
    await pool.query('SELECT 1');
    console.log('Database: connected to', process.env.PARTNER_DB_NAME || 'tourism_partner_db');
  } catch (err) {
    console.warn('Database: NOT reachable (' + (err.code || err.message) + '). Start MySQL in XAMPP.');
  }

  try {
    const server = await startServer(config.port);
    const port = server.address().port;
    console.log(`PartnerTravelService (SOAP) running`);
    console.log(`  Endpoint : http://localhost:${port}${SOAP_PATH}`);
    console.log(`  WSDL     : http://localhost:${port}${SOAP_PATH}?wsdl`);
    console.log(`  XML log  : ${config.logXml ? 'ON' : 'OFF'} (SOAP_LOG_XML in .env)`);
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${config.port} is already in use. Stop the other program or change SOAP_PORT in .env.`);
    } else {
      console.error('Could not start the SOAP server:', err.message);
    }
    process.exit(1);
  }
}

main();
