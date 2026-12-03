// An error we EXPECT and want to show to the client in a controlled way.
//   throw new AppError(404, 'PACKAGE_NOT_FOUND', 'Package not found.');
// The central error handler turns it into:
//   { "success": false, "error": { "code": "...", "message": "..." } }
// Any other (unexpected) error becomes a generic 500 with no internals.

class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;   // HTTP status code
    this.code = code;       // stable machine-readable code for the frontend
    this.details = details; // optional, e.g. a list of field errors
  }
}

module.exports = AppError;
