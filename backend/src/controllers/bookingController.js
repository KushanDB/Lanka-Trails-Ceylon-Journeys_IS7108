// /api/bookings (customer)  and  /api/admin/... (administrator)

const bookingService = require('../services/bookingService');
const bookingRepository = require('../repositories/bookingRepository');
const {
  validateCreateBooking, validateCancel, validateStatusUpdate, validateAdminBookingQuery,
} = require('../validators/bookingValidator');
const { parseId } = require('../validators/common');

// POST /bookings  - re-checks availability and price via SOAP, then saves PENDING
async function create(req, res) {
  const input = validateCreateBooking(req.body);
  const { booking, quoteReference } = await bookingService.createBooking(req.user, input);
  res.status(201).json({
    success: true,
    data: {
      ...booking,
      quoteReference,
      // Honest wording: the partner only gave a quotation; nothing is reserved yet.
      note: 'Booking request received. It is PENDING until our team confirms it with the travel partner.',
    },
  });
}

// GET /bookings/my
async function listMine(req, res) {
  res.json({ success: true, data: await bookingRepository.listByUser(req.user.id) });
}

// GET /bookings/:id   (owner or admin)
async function getOne(req, res) {
  const id = parseId(req.params.id, 'BOOKING_NOT_FOUND');
  res.json({ success: true, data: await bookingService.getBookingFor(req.user, id) });
}

// PATCH /bookings/:id/cancel   body: { "reason": "optional" }
async function cancel(req, res) {
  const id = parseId(req.params.id, 'BOOKING_NOT_FOUND');
  const { reason } = validateCancel(req.body);
  res.json({ success: true, data: await bookingService.changeStatus(req.user, id, 'CANCELLED', reason) });
}

// GET /admin/bookings?status=&packageId=&fromDate=&toDate=&q=
async function adminList(req, res) {
  const filters = validateAdminBookingQuery(req.query);
  res.json({ success: true, data: await bookingRepository.listAll(filters) });
}

// PATCH /admin/bookings/:id/status   body: { "status": "CONFIRMED", "reason": "optional" }
async function adminUpdateStatus(req, res) {
  const id = parseId(req.params.id, 'BOOKING_NOT_FOUND');
  const { status, reason } = validateStatusUpdate(req.body);
  res.json({ success: true, data: await bookingService.changeStatus(req.user, id, status, reason) });
}

// GET /admin/dashboard
async function dashboard(req, res) {
  res.json({ success: true, data: await bookingRepository.dashboardStats() });
}

module.exports = { create, listMine, getOne, cancel, adminList, adminUpdateStatus, dashboard };
