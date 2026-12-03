// /api/destinations

const AppError = require('../utils/AppError');
const destinationRepository = require('../repositories/destinationRepository');
const { validateDestination, validateStatusToggle } = require('../validators/catalogValidator');
const { parseId, optionalText, queryFlag } = require('../validators/common');

const isAdmin = (req) => req.user && req.user.role === 'ADMIN';

function notFound() {
  return new AppError(404, 'DESTINATION_NOT_FOUND', 'Destination not found.');
}

function slugTaken(err) {
  if (err.code === 'ER_DUP_ENTRY') return new AppError(409, 'SLUG_TAKEN', 'Another destination already uses this slug.');
  return err;
}

// GET /destinations?q=&district=   (admins may add &includeInactive=true)
async function list(req, res) {
  const q = optionalText(req.query.q);
  if (q && q.length > 100) throw new AppError(400, 'VALIDATION_ERROR', 'Search text is too long (max 100 characters).');
  const destinations = await destinationRepository.list({
    q,
    district: optionalText(req.query.district),
    includeInactive: isAdmin(req) && queryFlag(req.query.includeInactive),
  });
  res.json({ success: true, data: destinations });
}

// GET /destinations/:id   (inactive ones are hidden from non-admins)
async function getOne(req, res) {
  const destination = await destinationRepository.findById(parseId(req.params.id, 'DESTINATION_NOT_FOUND'));
  if (!destination || (!destination.isActive && !isAdmin(req))) throw notFound();
  res.json({ success: true, data: destination });
}

async function create(req, res) {
  const input = validateDestination(req.body);
  try {
    const destination = await destinationRepository.create(input);
    res.status(201).json({ success: true, data: destination });
  } catch (err) {
    throw slugTaken(err);
  }
}

async function update(req, res) {
  const id = parseId(req.params.id, 'DESTINATION_NOT_FOUND');
  const input = validateDestination(req.body);
  try {
    if (!(await destinationRepository.update(id, input))) throw notFound();
  } catch (err) {
    throw slugTaken(err);
  }
  res.json({ success: true, data: await destinationRepository.findById(id) });
}

// PATCH /destinations/:id/status   body: { "isActive": false }
async function setStatus(req, res) {
  const id = parseId(req.params.id, 'DESTINATION_NOT_FOUND');
  const isActive = validateStatusToggle(req.body);
  if (!(await destinationRepository.setActive(id, isActive))) throw notFound();
  res.json({ success: true, data: await destinationRepository.findById(id) });
}

module.exports = { list, getOne, create, update, setStatus };
