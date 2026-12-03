// SQL for the bookings table (parameterized queries only).

const pool = require('../config/db');
const { toCents, fromCents } = require('../utils/money');

// Columns returned for every booking, with package and customer names.
const SELECT_BOOKING = `
  SELECT b.*, p.package_code, p.name AS package_name, p.duration_days,
         u.full_name AS customer_name, u.email AS customer_email
    FROM bookings b
    JOIN packages p ON p.id = b.package_id
    JOIN users u    ON u.id = b.user_id`;

function toBooking(row) {
  return {
    id: row.id,
    bookingReference: row.booking_reference,
    status: row.status,
    travelDate: row.travel_date,
    travellerCount: row.traveller_count,
    unitPrice: fromCents(toCents(row.unit_price)),
    totalPrice: fromCents(toCents(row.total_price)),
    currency: row.currency,
    customerNotes: row.customer_notes,
    cancellationReason: row.cancellation_reason,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    package: { id: row.package_id, packageCode: row.package_code, name: row.package_name, durationDays: row.duration_days },
    customer: { id: row.user_id, fullName: row.customer_name, email: row.customer_email },
  };
}

// conn = a connection inside a transaction (see bookingService)
async function insert(conn, b) {
  const [result] = await conn.execute(
    `INSERT INTO bookings
       (booking_reference, user_id, package_id, travel_date, traveller_count,
        unit_price, total_price, currency, status, customer_notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [b.bookingReference, b.userId, b.packageId, b.travelDate, b.travellerCount,
     b.unitPrice, b.totalPrice, b.currency, b.customerNotes]
  );
  return result.insertId;
}

async function findById(id, conn = pool) {
  const [rows] = await conn.execute(`${SELECT_BOOKING} WHERE b.id = ?`, [id]);
  return rows[0] ? toBooking(rows[0]) : null;
}

async function listByUser(userId) {
  const [rows] = await pool.execute(`${SELECT_BOOKING} WHERE b.user_id = ? ORDER BY b.created_at DESC, b.id DESC`, [userId]);
  return rows.map(toBooking);
}

// Admin list. filters: { status, packageId, fromDate, toDate, q }
// Shows the newest 200 matches (enough for this project).
async function listAll(f) {
  const conditions = [];
  const params = [];
  if (f.status) { conditions.push('b.status = ?'); params.push(f.status); }
  if (f.packageId) { conditions.push('b.package_id = ?'); params.push(f.packageId); }
  if (f.fromDate) { conditions.push('b.travel_date >= ?'); params.push(f.fromDate); }
  if (f.toDate) { conditions.push('b.travel_date <= ?'); params.push(f.toDate); }
  if (f.q) {
    conditions.push('(b.booking_reference LIKE ? OR u.email LIKE ? OR u.full_name LIKE ?)');
    const like = `%${f.q}%`;
    params.push(like, like, like);
  }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const [rows] = await pool.execute(`${SELECT_BOOKING} ${where} ORDER BY b.created_at DESC, b.id DESC LIMIT 200`, params);
  return rows.map(toBooking);
}

// Changes the status ONLY if it is still `fromStatus`. If another request
// changed it in the meantime, nothing is updated and we return false.
async function updateStatus(id, fromStatus, toStatus, reason) {
  let result;
  if (toStatus === 'CANCELLED') {
    // cancelled bookings are never deleted: keep the reason and the time
    [result] = await pool.execute(
      `UPDATE bookings SET status = 'CANCELLED', cancellation_reason = ?, cancelled_at = NOW()
        WHERE id = ? AND status = ?`,
      [reason, id, fromStatus]
    );
  } else {
    [result] = await pool.execute(
      'UPDATE bookings SET status = ? WHERE id = ? AND status = ?',
      [toStatus, id, fromStatus]
    );
  }
  return result.affectedRows === 1;
}

async function dashboardStats() {
  const [[counts]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'CUSTOMER')        AS customers,
            (SELECT COUNT(*) FROM destinations WHERE is_active = 1)     AS activeDestinations,
            (SELECT COUNT(*) FROM packages WHERE is_active = 1)         AS activePackages,
            (SELECT COUNT(*) FROM bookings)                             AS totalBookings,
            (SELECT COALESCE(SUM(total_price), 0) FROM bookings
              WHERE status IN ('CONFIRMED', 'COMPLETED'))               AS confirmedRevenue`
  );
  const [byStatus] = await pool.query('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status');
  const [upcoming] = await pool.query(
    `SELECT COUNT(*) AS count FROM bookings
      WHERE status = 'CONFIRMED' AND travel_date >= CURDATE()`
  );

  const bookingsByStatus = { PENDING: 0, CONFIRMED: 0, REJECTED: 0, CANCELLED: 0, COMPLETED: 0 };
  for (const r of byStatus) bookingsByStatus[r.status] = Number(r.count);

  return {
    customers: Number(counts.customers),
    activeDestinations: Number(counts.activeDestinations),
    activePackages: Number(counts.activePackages),
    totalBookings: Number(counts.totalBookings),
    bookingsByStatus,
    upcomingConfirmedBookings: Number(upcoming[0].count),
    confirmedRevenue: fromCents(toCents(counts.confirmedRevenue)),
    currency: 'LKR',
  };
}

module.exports = { insert, findById, listByUser, listAll, updateStatus, dashboardStats };
