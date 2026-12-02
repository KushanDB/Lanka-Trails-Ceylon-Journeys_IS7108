// Builds the Express application (no listening here, so tests can reuse it).

const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { securityHeaders } = require('./middleware/security');

function createApp() {
  const app = express();

  app.disable('x-powered-by'); // do not advertise the framework
  app.use(securityHeaders);

  // Only the React frontend's origin may call this API from a browser.
  app.use(cors({ origin: config.frontendOrigin }));

  // Parse JSON request bodies (max 100 kB).
  app.use(express.json({ limit: '100kb' }));

  // Small health check, handy for the demo and the start scripts.
  app.get('/api/health', (req, res) => {
    res.json({ success: true, data: { status: 'ok', service: 'tourism-backend' } });
  });

  app.use('/api', routes);

  app.use(notFound);      // unknown route -> 404 JSON
  app.use(errorHandler);  // every error  -> consistent JSON
  return app;
}

module.exports = { createApp };
