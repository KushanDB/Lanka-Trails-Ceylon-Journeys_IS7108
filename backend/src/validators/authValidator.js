const { createErrors, isNonEmptyString } = require('./common');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegister(body = {}) {
  const errors = createErrors();
  const { fullName, email, password } = body;

  if (!isNonEmptyString(fullName, 100)) errors.add('fullName', 'Full name is required (max 100 characters).');
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim()) || email.trim().length > 150) {
    errors.add('email', 'A valid email address is required.');
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    // bcrypt only uses the first 72 BYTES, so we cap the length there.
    errors.add('password', 'Password must be at least 8 characters (max 72 bytes).');
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.add('password', 'Password must contain at least one letter and one number.');
  }
  errors.throwIfAny();

  return { fullName: fullName.trim(), email: email.trim().toLowerCase(), password };
}

function validateLogin(body = {}) {
  const errors = createErrors();
  const { email, password } = body;
  if (typeof email !== 'string' || email.trim() === '') errors.add('email', 'Email is required.');
  if (typeof password !== 'string' || password === '') errors.add('password', 'Password is required.');
  errors.throwIfAny();
  return { email: email.trim().toLowerCase(), password };
}

module.exports = { validateRegister, validateLogin };
