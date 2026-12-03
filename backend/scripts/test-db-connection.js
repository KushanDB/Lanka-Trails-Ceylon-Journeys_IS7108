// Checks that the backend can use tourism_app_db and is BLOCKED from
// tourism_partner_db.   Run:  npm run db:test   (inside backend/)

const pool = require('../src/config/db');

let failures = 0;
function pass(msg) { console.log('  PASS  ' + msg); }
function fail(msg) { console.log('  FAIL  ' + msg); failures++; }

async function main() {
  console.log('Backend database check (user: ' + process.env.APP_DB_USER + ')');

  // 1. Can connect and read its own database
  const [[info]] = await pool.query('SELECT DATABASE() AS db, CURRENT_USER() AS user');
  pass('connected to ' + info.db + ' as ' + info.user);

  const [counts] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM destinations) AS destinations,
            (SELECT COUNT(*) FROM packages)     AS packages`
  );
  pass('read own tables: ' + JSON.stringify(counts[0]));

  // 2. Parameterized query (the ? placeholder is filled in safely by mysql2)
  const [rows] = await pool.execute(
    'SELECT package_code, base_price, currency FROM packages WHERE package_code = ?',
    ['PKG-SIG-2D']
  );
  if (rows.length === 1) pass('parameterized query: ' + JSON.stringify(rows[0]));
  else fail('parameterized query returned ' + rows.length + ' rows');

  // 3. Must NOT be able to read the partner database
  try {
    await pool.query('SELECT COUNT(*) FROM tourism_partner_db.partner_rates');
    fail('backend user could read tourism_partner_db (should be denied)');
  } catch (err) {
    if (err.code === 'ER_TABLEACCESS_DENIED_ERROR' || err.code === 'ER_DBACCESS_DENIED_ERROR') {
      pass('access to tourism_partner_db denied (' + err.code + ')');
    } else {
      fail('unexpected error: ' + err.code);
    }
  }
}

main()
  .catch((err) => { fail('connection error: ' + err.code + ' ' + err.message); })
  .finally(async () => {
    await pool.end();
    console.log(failures === 0 ? 'Result: all checks passed' : 'Result: ' + failures + ' check(s) failed');
    process.exitCode = failures === 0 ? 0 : 1;
  });
