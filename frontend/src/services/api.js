// =====================================================================
//  REST client: the ONLY place where the frontend talks to the backend.
//  Every call sends/receives JSON to the Express API.
//  The browser never talks to the database or the SOAP service.
// =====================================================================

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// An error returned by the API: { status, code, message, details }
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
  }

  // { email: 'A valid email address is required.', ... } for forms
  fieldErrors() {
    const result = {};
    for (const d of this.details) if (!result[d.field]) result[d.field] = d.message;
    return result;
  }
}

let authToken = null;
let onUnauthorized = () => {};

export function setAuthToken(token) {
  authToken = token;
}

// AuthContext registers a callback so an expired token logs the user out.
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch only throws when there is no HTTP response at all
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Please check that the backend is running and try again.');
  }

  let json = null;
  try {
    json = await response.json();
  } catch {
    // not JSON (should not happen with our API)
  }

  if (!response.ok || !json || json.success !== true) {
    const error = (json && json.error) || {};
    const apiError = new ApiError(
      response.status,
      error.code || 'UNEXPECTED_RESPONSE',
      error.message || 'Something went wrong. Please try again.',
      error.details
    );
    if (response.status === 401 && authToken) onUnauthorized(apiError);
    throw apiError;
  }
  return json.data;
}

// Builds "?a=1&b=x" from an object, skipping empty values.
export function toQuery(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

// One function per endpoint, so pages read like the API documentation.
export const api = {
  // auth
  register: (data) => request('POST', '/auth/register', data),
  login: (data) => request('POST', '/auth/login', data),
  logout: () => request('POST', '/auth/logout'),
  me: () => request('GET', '/auth/me'),

  // destinations
  listDestinations: (params) => request('GET', '/destinations' + toQuery(params)),
  getDestination: (id) => request('GET', `/destinations/${encodeURIComponent(id)}`),
  createDestination: (data) => request('POST', '/destinations', data),
  updateDestination: (id, data) => request('PUT', `/destinations/${id}`, data),
  setDestinationStatus: (id, isActive) => request('PATCH', `/destinations/${id}/status`, { isActive }),

  // packages
  listPackages: (params) => request('GET', '/packages' + toQuery(params)),
  getPackage: (id) => request('GET', `/packages/${encodeURIComponent(id)}`),
  createPackage: (data) => request('POST', '/packages', data),
  updatePackage: (id, data) => request('PUT', `/packages/${id}`, data),
  setPackageStatus: (id, isActive) => request('PATCH', `/packages/${id}/status`, { isActive }),

  // availability (Express calls the SOAP service) and bookings
  checkAvailability: (data) => request('POST', '/availability/check', data),
  createBooking: (data) => request('POST', '/bookings', data),
  myBookings: () => request('GET', '/bookings/my'),
  getBooking: (id) => request('GET', `/bookings/${encodeURIComponent(id)}`),
  cancelBooking: (id, reason) => request('PATCH', `/bookings/${id}/cancel`, { reason }),

  // admin
  adminBookings: (params) => request('GET', '/admin/bookings' + toQuery(params)),
  adminSetBookingStatus: (id, status, reason) => request('PATCH', `/admin/bookings/${id}/status`, { status, reason }),
  adminDashboard: () => request('GET', '/admin/dashboard'),
};
