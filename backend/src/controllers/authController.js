// POST /api/auth/register, /login, /logout   GET /api/auth/me

const bcrypt = require('bcryptjs');
const AppError = require('../utils/AppError');
const userRepository = require('../repositories/userRepository');
const { validateRegister, validateLogin } = require('../validators/authValidator');
const { signToken } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/security');

const BCRYPT_ROUNDS = 10; // cost factor: higher = slower to brute-force

async function register(req, res) {
  const input = validateRegister(req.body);

  if (await userRepository.findByEmailWithHash(input.email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
  }

  // Only the bcrypt HASH is stored, never the password itself.
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  let user;
  try {
    // Public registration always creates a CUSTOMER (no admin sign-up).
    user = await userRepository.create({ fullName: input.fullName, email: input.email, passwordHash, role: 'CUSTOMER' });
  } catch (err) {
    // Two sign-ups with the same email at the same moment: the UNIQUE key wins.
    if (err.code === 'ER_DUP_ENTRY') throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    throw err;
  }

  res.status(201).json({ success: true, data: { user, token: signToken(user) } });
}

// A real bcrypt hash of a random value. Comparing against it when the email
// is unknown makes both cases take the same time, so the response time does
// not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync(require('crypto').randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

async function login(req, res) {
  const { email, password } = validateLogin(req.body);
  loginLimiter.check(email); // 429 after too many wrong passwords

  const row = await userRepository.findByEmailWithHash(email);
  const passwordOk = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !passwordOk) {
    loginLimiter.recordFailure(email);
    // Same message for "unknown email" and "wrong password", so the
    // response does not reveal which emails are registered.
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  loginLimiter.reset(email);
  if (row.is_active !== 1) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been disabled.');
  }

  const user = userRepository.toUser(row);
  res.json({ success: true, data: { user, token: signToken(user) } });
}

// With JWT the server keeps no session, so "logout" means the client
// deletes its token. The token itself stays valid until it expires
// (JWT_EXPIRES_IN, default 2 hours). This is documented as a limitation.
async function logout(req, res) {
  res.json({ success: true, data: { message: 'Signed out. Please delete the token on the client.' } });
}

async function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, logout, me };
