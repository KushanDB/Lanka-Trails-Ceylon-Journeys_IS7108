// Creates the first administrator account (there is NO public admin sign-up).
//   Run:  npm run seed:admin      (inside backend/)
//
// Reads ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD from backend/.env.
// If ADMIN_SEED_PASSWORD is missing, a random password is generated and
// written ONLY to backend/.env (it is never printed).
// Safe to run again: an existing admin is left unchanged.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db'); // also loads backend/.env
const userRepository = require('../src/repositories/userRepository');
const { validateRegister } = require('../src/validators/authValidator');

const ENV_FILE = path.join(__dirname, '..', '.env');
const DEFAULT_EMAIL = 'admin@tourism-platform.test'; // ".test" is reserved, never a real mailbox

// Writes KEY=value lines into backend/.env: fills in an existing empty
// "KEY=" line (as in .env.example), otherwise adds the line at the end.
function saveToEnvFile(lines, envFile = ENV_FILE) {
  let text = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
  const toAppend = [];
  for (const line of lines) {
    const key = line.split('=')[0];
    const emptyLine = new RegExp(`^${key}=[ \\t]*$`, 'm');
    if (emptyLine.test(text)) text = text.replace(emptyLine, line);
    else toAppend.push(line);
  }
  if (toAppend.length > 0) {
    if (text !== '' && !text.endsWith('\n')) text += '\n';
    text += '\n# Administrator account created by npm run seed:admin\n' + toAppend.join('\n') + '\n';
  }
  fs.writeFileSync(envFile, text);
}

async function main() {
  const email = (process.env.ADMIN_SEED_EMAIL || DEFAULT_EMAIL).trim().toLowerCase();
  let password = process.env.ADMIN_SEED_PASSWORD;

  const existing = await userRepository.findByEmailWithHash(email);
  if (existing) {
    if (existing.role === 'ADMIN') {
      console.log(`Admin ${email} already exists. Nothing changed.`);
      return 0;
    }
    console.error(`${email} belongs to a CUSTOMER account. Choose another ADMIN_SEED_EMAIL in backend\\.env.`);
    return 1;
  }

  const newLines = [];
  if (!process.env.ADMIN_SEED_EMAIL) newLines.push(`ADMIN_SEED_EMAIL=${email}`);
  if (!password) {
    // 18 random bytes -> 24 URL-safe characters; the "A1" suffix guarantees
    // a letter and a digit so it passes our password rules.
    password = crypto.randomBytes(18).toString('base64url') + 'A1';
    newLines.push(`ADMIN_SEED_PASSWORD=${password}`);
  }

  // Same rules as customer registration (valid email, 8+ chars, letter + digit).
  try {
    validateRegister({ fullName: 'Administrator', email, password });
  } catch (err) {
    err.details.forEach((d) => console.error(`ADMIN_SEED_${d.field === 'email' ? 'EMAIL' : 'PASSWORD'}: ${d.message}`));
    return 1;
  }

  // Save a generated password to .env BEFORE creating the account, so the
  // password can never be lost (a re-run would simply reuse it).
  if (newLines.length > 0) saveToEnvFile(newLines);

  const passwordHash = await bcrypt.hash(password, 10);
  await userRepository.create({ fullName: 'Administrator', email, passwordHash, role: 'ADMIN' });

  console.log(`Admin account created: ${email}`);
  if (newLines.some((l) => l.startsWith('ADMIN_SEED_PASSWORD='))) {
    console.log('A random password was generated and saved in backend\\.env (ADMIN_SEED_PASSWORD).');
  } else {
    console.log('Password: the ADMIN_SEED_PASSWORD value from backend\\.env.');
  }
  return 0;
}

if (require.main === module) {
  main()
    .then((code) => { process.exitCode = code; })
    .catch((err) => {
      console.error('Could not create the admin account:', err.code || err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { saveToEnvFile }; // exported only so it can be tested
