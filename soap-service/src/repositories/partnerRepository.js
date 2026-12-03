// All SQL used by the SOAP service. Read-only, parameterized queries
// against tourism_partner_db.

const pool = require('../config/db');

// Is this a service the partner offers at all?
async function serviceExists(serviceCode) {
  const [rows] = await pool.execute(
    'SELECT 1 FROM partner_inventory WHERE service_code = ? LIMIT 1',
    [serviceCode]
  );
  return rows.length > 0;
}

// Inventory row for one service on one date (or null if none).
async function findInventory(serviceCode, travelDate) {
  const [rows] = await pool.execute(
    `SELECT service_code, service_name, travel_date, available_capacity, is_active
       FROM partner_inventory
      WHERE service_code = ? AND travel_date = ?`,
    [serviceCode, travelDate]
  );
  return rows[0] || null;
}

// Active rate whose date range contains the travel date (or null).
async function findRate(serviceCode, travelDate) {
  const [rows] = await pool.execute(
    `SELECT price_per_person, currency
       FROM partner_rates
      WHERE service_code = ?
        AND is_active = 1
        AND ? BETWEEN valid_from AND valid_to
      ORDER BY valid_from DESC
      LIMIT 1`,
    [serviceCode, travelDate]
  );
  return rows[0] || null;
}

module.exports = { serviceExists, findInventory, findRate };
