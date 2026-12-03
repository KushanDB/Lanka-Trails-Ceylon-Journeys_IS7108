// Authentication (who are you?) and authorization (are you allowed?).
//
// The client sends the JWT it got from POST /api/auth/login in a header:
//     Authorization: Bearer <token>
// requireAuth checks the signature and expiry, then loads the user from
// the database, so a deactivated user (or a changed role) takes effect
// immediately, even if their token has not expired yet.

const jwt = require('jsonwebtoken');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const userRepository = require('../repositories/userRepository');

function signToken(user) {
  // Payload: user id ("sub" = subject) and role. Never put secrets in it:
  // a JWT is signed, not encrypted, so anyone can read the payload.
  return jwt.sign({ sub: String(user.id), role: user.role }, config.auth.secret, {
    algorithm: 'HS256',
    expiresIn: config.auth.expiresIn,
  });
}

// Reads and checks the token; returns the user or throws a 401 AppError.
async function authenticate(req) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.auth.secret, { algorithms: ['HS256'] });
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    throw new AppError(401, expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
      expired ? 'Your session has expired. Please sign in again.' : 'Your sign-in is not valid. Please sign in again.');
  }

  const user = await userRepository.findById(Number(payload.sub));
  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_TOKEN', 'Your sign-in is not valid. Please sign in again.');
  }
  return user;
}

async function requireAuth(req, res, next) {
  req.user = await authenticate(req); // available to every later handler
  next();
}

// Use AFTER requireAuth, e.g.  router.post('/', requireAuth, requireRole('ADMIN'), ...)
function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.');
    }
    next();
  };
}

// For public routes that behave differently for admins (e.g. ?includeInactive).
// Never fails: an invalid or missing token just means "not signed in".
async function optionalAuth(req, res, next) {
  try {
    req.user = await authenticate(req);
  } catch {
    req.user = undefined;
  }
  next();
}

module.exports = { signToken, requireAuth, requireRole, optionalAuth };
