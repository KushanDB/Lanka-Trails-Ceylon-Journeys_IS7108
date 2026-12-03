// Central error handling. Every error response has the same shape:
//   { "success": false, "error": { "code": "...", "message": "..." } }
// Details (stack traces, SQL errors, file paths) are logged on the server
// and NEVER sent to the client.

const AppError = require('../utils/AppError');

// No route matched -> 404 in the same JSON format
function notFound(req, res, next) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `No API endpoint ${req.method} ${req.path}.`));
}

// Express recognises an error handler by its FOUR parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on the server. Please try again later.';
  let details;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err.type === 'entity.parse.failed') {
    // body sent by the client is not valid JSON (from express.json())
    status = 400; code = 'INVALID_JSON'; message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'The request body is too large.';
  } else {
    // Unexpected: log everything for the developers, tell the client nothing.
    console.error(`[ERROR] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
