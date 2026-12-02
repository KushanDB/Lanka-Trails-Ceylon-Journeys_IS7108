// Entry point:  npm start   (inside backend/)

const config = require('./config/env');
const pool = require('./config/db');
const { createApp } = require('./app');

async function main() {
  const problems = config.checkConfig();
  if (problems.length > 0) {
    problems.forEach((p) => console.error('Config error: ' + p));
    process.exit(1);
  }

  // Check the database, but keep running if it is down: requests will
  // then get a controlled 500 error instead of the server crashing.
  try {
    await pool.query('SELECT 1');
    console.log('Database: connected to', process.env.APP_DB_NAME || 'tourism_app_db');
  } catch (err) {
    console.warn('Database: NOT reachable (' + (err.code || err.message) + '). Start MySQL in XAMPP.');
  }

  // The SOAP service does NOT have to be running for Express to start.
  // Availability requests fail safely (503) until it is started.
  const server = createApp().listen(config.port, () => {
    console.log('Tourism REST API running');
    console.log(`  API      : http://localhost:${config.port}/api`);
    console.log(`  CORS     : ${config.frontendOrigin}`);
    console.log(`  SOAP WSDL: ${config.soap.wsdlUrl} (timeout ${config.soap.timeoutMs} ms)`);
    console.log(`  XML log  : ${config.soap.logXml ? 'ON' : 'OFF'} (SOAP_LOG_XML in .env)`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${config.port} is already in use. Stop the other program or change PORT in .env.`);
    } else {
      console.error('Could not start the server:', err.message);
    }
    process.exit(1);
  });
}

main();
