// Checks that the SOAP service can READ tourism_partner_db, cannot write
// to it, and is BLOCKED from tourism_app_db.
// Run:  npm run db:test   (inside soap-service/)

const pool = require('../src/config/db');

let failures = 0;
function pass(msg) { console.log('  PASS  ' + msg); }
function fail(msg) { console.log('  FAIL  ' + msg); failures++; }

async function expectDenied(label, sql) {
  try {
    await pool.query(sql);
    fail(label + ' was allowed (should be denied)');
  } catch (err) {
    if (/DENIED/.test(err.code)) pass(label + ' denied (' + err.code + ')');
    else fail(label + ' failed with unexpected error ' + err.code);
  }
}

async function main() {
  console.log('SOAP service database check (user: ' + process.env.PARTNER_DB_USER + ')');

  // 1. Can connect and read its own database
  const [[info]] = await pool.query('SELECT DATABASE() AS db, CURRENT_USER() AS user');
  pass('connected to ' + info.db + ' as ' + info.user);

  // 2. Parameterized lookup like the one CheckAvailability/GetQuotation will need
  const [rows] = await pool.execute(
    `SELECT i.available_capacity, r.price_per_person, r.currency
       FROM partner_inventory i
       JOIN partner_rates r
         ON r.service_code = i.service_code
        AND i.travel_date BETWEEN r.valid_from AND r.valid_to
        AND r.is_active = 1
      WHERE i.service_code = ? AND i.travel_date = ? AND i.is_active = 1`,
    ['SVC-SIG-2D', '2027-02-15']
  );
  if (rows.length === 1) pass('parameterized lookup SVC-SIG-2D on 2027-02-15: ' + JSON.stringify(rows[0]));
  else fail('lookup returned ' + rows.length + ' rows');

  // 3. Read-only user: writes must be denied
  await expectDenied('UPDATE partner_inventory', 'UPDATE partner_inventory SET available_capacity = 99 WHERE id = 1');

  // 4. Must NOT be able to read the application database
  await expectDenied('SELECT from tourism_app_db.bookings', 'SELECT COUNT(*) FROM tourism_app_db.bookings');
}

main()
  .catch((err) => { fail('connection error: ' + err.code + ' ' + err.message); })
  .finally(async () => {
    await pool.end();
    console.log(failures === 0 ? 'Result: all checks passed' : 'Result: ' + failures + ' check(s) failed');
    process.exitCode = failures === 0 ? 0 : 1;
  });
