// All REST routes in one place, so the whole API can be read at a glance.
// Base URL: /api   (see docs/api-documentation.md)
//
// Middleware order matters:
//   requireAuth        -> 401 if there is no valid token
//   requireRole(...)   -> 403 if the user has the wrong role
//   optionalAuth       -> public route that knows whether an admin is asking

const express = require('express');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/auth');
const auth = require('../controllers/authController');
const destinations = require('../controllers/destinationController');
const packages = require('../controllers/packageController');
const availability = require('../controllers/availabilityController');
const bookings = require('../controllers/bookingController');

const router = express.Router();
const admin = [requireAuth, requireRole('ADMIN')];
const customer = [requireAuth, requireRole('CUSTOMER')];

// ---- Authentication ----
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/logout', requireAuth, auth.logout);
router.get('/auth/me', requireAuth, auth.me);

// ---- Destinations ----
router.get('/destinations', optionalAuth, destinations.list);
router.get('/destinations/:id', optionalAuth, destinations.getOne);
router.post('/destinations', admin, destinations.create);
router.put('/destinations/:id', admin, destinations.update);
router.patch('/destinations/:id/status', admin, destinations.setStatus);

// ---- Packages ----
router.get('/packages', optionalAuth, packages.list);
router.get('/packages/:id', optionalAuth, packages.getOne);
router.post('/packages', admin, packages.create);
router.put('/packages/:id', admin, packages.update);
router.patch('/packages/:id/status', admin, packages.setStatus);

// ---- Availability + quotation (calls the SOAP service) ----
router.post('/availability/check', requireAuth, availability.check);

// ---- Bookings (customer) ----
router.post('/bookings', customer, bookings.create);
router.get('/bookings/my', customer, bookings.listMine);
router.get('/bookings/:id', requireAuth, bookings.getOne);           // owner or admin
router.patch('/bookings/:id/cancel', requireAuth, bookings.cancel);  // owner (PENDING) or admin

// ---- Admin ----
router.get('/admin/bookings', admin, bookings.adminList);
router.patch('/admin/bookings/:id/status', admin, bookings.adminUpdateStatus);
router.get('/admin/dashboard', admin, bookings.dashboard);

module.exports = router;
