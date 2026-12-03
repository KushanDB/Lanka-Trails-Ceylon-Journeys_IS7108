// /api/packages

const AppError = require('../utils/AppError');
const packageRepository = require('../repositories/packageRepository');
const { validatePackage, validateStatusToggle, validatePackageQuery } = require('../validators/catalogValidator');
const { parseId, queryFlag } = require('../validators/common');

const isAdmin = (req) => req.user && req.user.role === 'ADMIN';

function notFound() {
  return new AppError(404, 'PACKAGE_NOT_FOUND', 'Package not found.');
}

// Turns known MySQL constraint errors into clear 409/400 responses.
function mapSaveError(err) {
  if (err.code === 'ER_DUP_ENTRY') {
    return new AppError(409, 'PACKAGE_CODE_TAKEN', 'Another package already uses this package code.');
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return new AppError(400, 'VALIDATION_ERROR', 'Some of the information you sent is not valid.',
      [{ field: 'destinationIds', message: 'One or more destinations do not exist.' }]);
  }
  return err;
}

// GET /packages?q=&destinationId=&minPrice=&maxPrice=&maxDays=
async function list(req, res) {
  const filters = validatePackageQuery(req.query);
  filters.includeInactive = isAdmin(req) && queryFlag(req.query.includeInactive);
  res.json({ success: true, data: await packageRepository.list(filters) });
}

async function getOne(req, res) {
  const pkg = await packageRepository.findById(parseId(req.params.id, 'PACKAGE_NOT_FOUND'));
  if (!pkg || (!pkg.isActive && !isAdmin(req))) throw notFound();
  res.json({ success: true, data: pkg });
}

async function create(req, res) {
  const input = validatePackage(req.body);
  let id;
  try {
    id = await packageRepository.save(null, input);
  } catch (err) {
    throw mapSaveError(err);
  }
  res.status(201).json({ success: true, data: await packageRepository.findById(id) });
}

async function update(req, res) {
  const id = parseId(req.params.id, 'PACKAGE_NOT_FOUND');
  const input = validatePackage(req.body);
  let savedId;
  try {
    savedId = await packageRepository.save(id, input);
  } catch (err) {
    throw mapSaveError(err);
  }
  if (savedId === null) throw notFound();
  res.json({ success: true, data: await packageRepository.findById(id) });
}

async function setStatus(req, res) {
  const id = parseId(req.params.id, 'PACKAGE_NOT_FOUND');
  const isActive = validateStatusToggle(req.body);
  if (!(await packageRepository.setActive(id, isActive))) throw notFound();
  res.json({ success: true, data: await packageRepository.findById(id) });
}

module.exports = { list, getOne, create, update, setStatus };
