// SQL for the users table. Every query uses ? placeholders (parameterized).

const pool = require('../config/db');

// DB row -> JSON shape used by the API (never includes password_hash)
function toUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

// Returns the raw row INCLUDING password_hash (only used for login).
async function findByEmailWithHash(email) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0] ? toUser(rows[0]) : null;
}

async function create({ fullName, email, passwordHash, role = 'CUSTOMER' }) {
  const [result] = await pool.execute(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [fullName, email, passwordHash, role]
  );
  return findById(result.insertId);
}

module.exports = { toUser, findByEmailWithHash, findById, create };
