// SQL for the destinations table (parameterized queries only).

const pool = require('../config/db');

function toDestination(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    district: row.district,
    shortDescription: row.short_description,
    description: row.description,
    // stored one per line -> returned as a list
    highlights: row.highlights ? row.highlights.split('\n').filter(Boolean) : [],
    imageUrl: row.image_url,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// filters: { q, district, includeInactive }
async function list({ q, district, includeInactive }) {
  const conditions = [];
  const params = [];
  if (!includeInactive) conditions.push('is_active = 1');
  if (q) {
    conditions.push('(name LIKE ? OR district LIKE ? OR short_description LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (district) {
    conditions.push('district = ?');
    params.push(district);
  }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const [rows] = await pool.execute(`SELECT * FROM destinations ${where} ORDER BY name`, params);
  return rows.map(toDestination);
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM destinations WHERE id = ?', [id]);
  return rows[0] ? toDestination(rows[0]) : null;
}

async function create(d) {
  const [result] = await pool.execute(
    `INSERT INTO destinations
       (name, slug, district, short_description, description, highlights, image_url, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.name, d.slug, d.district, d.shortDescription, d.description, d.highlights, d.imageUrl, d.isActive ? 1 : 0]
  );
  return findById(result.insertId);
}

// Returns false if no row has that id.
async function update(id, d) {
  const [result] = await pool.execute(
    `UPDATE destinations
        SET name = ?, slug = ?, district = ?, short_description = ?, description = ?,
            highlights = ?, image_url = ?, is_active = ?
      WHERE id = ?`,
    [d.name, d.slug, d.district, d.shortDescription, d.description, d.highlights, d.imageUrl, d.isActive ? 1 : 0, id]
  );
  return result.affectedRows === 1;
}

async function setActive(id, isActive) {
  const [result] = await pool.execute('UPDATE destinations SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return result.affectedRows === 1;
}

module.exports = { list, findById, create, update, setActive };
