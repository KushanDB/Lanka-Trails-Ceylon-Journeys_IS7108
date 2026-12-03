// SQL for packages and package_destinations (parameterized queries only).
// Note: partner inventory and rates are NOT here. They live in another
// database and are only reachable through the SOAP service.

const pool = require('../config/db');
const { toCents, fromCents, centsToDecimalString } = require('../utils/money');

const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);

function toPackage(row, destinations = []) {
  return {
    id: row.id,
    packageCode: row.package_code,
    name: row.name,
    description: row.description,
    durationDays: row.duration_days,
    basePrice: fromCents(toCents(row.base_price)), // "25000.00" -> 25000
    currency: row.currency,
    maxTravellers: row.max_travellers,
    itinerary: lines(row.itinerary),
    includedItems: lines(row.included_items),
    excludedItems: lines(row.excluded_items),
    imageUrl: row.image_url,
    partnerServiceCode: row.partner_service_code,
    isActive: row.is_active === 1,
    destinations,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Loads the destinations of several packages in ONE query.
// Returns { packageId: [ {id, name, slug}, ... ] }
async function destinationsFor(packageIds) {
  const result = {};
  if (packageIds.length === 0) return result;
  const placeholders = packageIds.map(() => '?').join(', ');
  const [rows] = await pool.execute(
    `SELECT pd.package_id, d.id, d.name, d.slug
       FROM package_destinations pd
       JOIN destinations d ON d.id = pd.destination_id
      WHERE pd.package_id IN (${placeholders})
      ORDER BY d.name`,
    packageIds
  );
  for (const r of rows) {
    (result[r.package_id] ||= []).push({ id: r.id, name: r.name, slug: r.slug });
  }
  return result;
}

// filters: { q, destinationId, minPriceCents, maxPriceCents, maxDays, includeInactive }
async function list(f) {
  const conditions = [];
  const params = [];
  if (!f.includeInactive) conditions.push('p.is_active = 1');
  if (f.q) {
    conditions.push('(p.name LIKE ? OR p.description LIKE ? OR p.package_code LIKE ?)');
    const like = `%${f.q}%`;
    params.push(like, like, like);
  }
  if (f.destinationId) {
    conditions.push('p.id IN (SELECT package_id FROM package_destinations WHERE destination_id = ?)');
    params.push(f.destinationId);
  }
  if (f.minPriceCents !== null && f.minPriceCents !== undefined) {
    conditions.push('p.base_price >= ?');
    params.push(centsToDecimalString(f.minPriceCents));
  }
  if (f.maxPriceCents !== null && f.maxPriceCents !== undefined) {
    conditions.push('p.base_price <= ?');
    params.push(centsToDecimalString(f.maxPriceCents));
  }
  if (f.maxDays) {
    conditions.push('p.duration_days <= ?');
    params.push(f.maxDays);
  }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const [rows] = await pool.execute(`SELECT p.* FROM packages p ${where} ORDER BY p.base_price, p.name`, params);

  const destinations = await destinationsFor(rows.map((r) => r.id));
  return rows.map((r) => toPackage(r, destinations[r.id] || []));
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM packages WHERE id = ?', [id]);
  if (!rows[0]) return null;
  const destinations = await destinationsFor([id]);
  return toPackage(rows[0], destinations[id] || []);
}

// Writes the package columns + its destination links in ONE transaction,
// so we never end up with a package that has half of its links.
async function save(id, p) {
  const values = [
    p.packageCode, p.name, p.description, p.durationDays, centsToDecimalString(p.basePriceCents),
    p.currency, p.maxTravellers, p.itinerary, p.includedItems, p.excludedItems, p.imageUrl,
    p.partnerServiceCode, p.isActive ? 1 : 0,
  ];
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let packageId = id;
    if (id === null) {
      const [result] = await conn.execute(
        `INSERT INTO packages
           (package_code, name, description, duration_days, base_price, currency, max_travellers,
            itinerary, included_items, excluded_items, image_url, partner_service_code, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values
      );
      packageId = result.insertId;
    } else {
      const [result] = await conn.execute(
        `UPDATE packages
            SET package_code = ?, name = ?, description = ?, duration_days = ?, base_price = ?,
                currency = ?, max_travellers = ?, itinerary = ?, included_items = ?,
                excluded_items = ?, image_url = ?, partner_service_code = ?, is_active = ?
          WHERE id = ?`,
        [...values, id]
      );
      if (result.affectedRows === 0) {
        await conn.rollback();
        return null; // no such package
      }
      await conn.execute('DELETE FROM package_destinations WHERE package_id = ?', [id]);
    }
    for (const destinationId of p.destinationIds) {
      await conn.execute('INSERT INTO package_destinations (package_id, destination_id) VALUES (?, ?)', [packageId, destinationId]);
    }
    await conn.commit();
    return packageId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function setActive(id, isActive) {
  const [result] = await pool.execute('UPDATE packages SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return result.affectedRows === 1;
}

module.exports = { list, findById, save, setActive };
