# REST API Documentation (Express backend)

> Implemented in Phase 3 (2026-12-02). Every example response below was produced by the running API.
> Generated values (ids, references, timestamps, tokens) will differ on your machine.

## 1. Quick facts

| Item | Value |
|---|---|
| Base URL | `http://localhost:5000/api` (port = `PORT` in `backend/.env`) |
| Format | JSON in, JSON out (`Content-Type: application/json`) |
| Authentication | JWT in the header `Authorization: Bearer <token>` (from `POST /auth/login` or `/auth/register`), valid for `JWT_EXPIRES_IN` (default 2 h) |
| Roles | `CUSTOMER` (public registration), `ADMIN` (created only by `npm run seed:admin`) |
| CORS | only `FRONTEND_ORIGIN` (default `http://localhost:5173`) |
| Start | `scripts\start-backend.bat`, or `cd backend` → `npm start` |
| Tests | `cd backend` → `npm test` (59 automated tests; MySQL must be running) |
| Security headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: default-src 'none'`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` |
| Postman | folder **REST API (Express)** in `postman/tourism-platform.postman_collection.json` |

## 2. Response format

Success:

```json
{ "success": true, "data": { ... } }
```

Error (same shape everywhere, plan §8.7). Stack traces, SQL errors, file paths and SOAP fault texts are **never** sent; they are logged on the server only.

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some of the information you sent is not valid.",
    "details": [ { "field": "email", "message": "A valid email address is required." } ]
  }
}
```

`details` is only present for `VALIDATION_ERROR`; it lists every invalid field at once.

### 2.1 Status codes and error codes

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body/query (with `details`) |
| 400 | `INVALID_JSON` | Body is not valid JSON |
| 400 | `TOO_MANY_TRAVELLERS` | More travellers than the package's `maxTravellers` |
| 400 | `INVALID_TRAVEL_DATE` / `INVALID_TRAVELLER_COUNT` | SOAP fault `INVALID_DATE` / `INVALID_TRAVELLER_COUNT` (normally caught by Express validation first) |
| 401 | `AUTH_REQUIRED` | No `Authorization: Bearer` header |
| 401 | `INVALID_TOKEN` / `TOKEN_EXPIRED` | Bad/tampered token, deleted or disabled user / token expired |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password (same message for both) |
| 403 | `FORBIDDEN` | Wrong role, or another customer's booking |
| 403 | `ACCOUNT_DISABLED` | Login to a deactivated account |
| 404 | `ROUTE_NOT_FOUND`, `DESTINATION_NOT_FOUND`, `PACKAGE_NOT_FOUND`, `BOOKING_NOT_FOUND` | Not found (inactive records count as not found for non-admins) |
| 409 | `EMAIL_TAKEN`, `SLUG_TAKEN`, `PACKAGE_CODE_TAKEN` | Unique value already used |
| 409 | `NOT_AVAILABLE` | Booking: partner has too few places |
| 409 | `QUOTATION_UNAVAILABLE` | SOAP fault `RATE_NOT_FOUND` (no partner price for that date) |
| 409 | `PRICE_CHANGED` | Booking: `expectedTotalPrice` differs from the fresh SOAP quotation |
| 409 | `INVALID_STATUS_TRANSITION`, `CANCELLATION_NOT_ALLOWED`, `BOOKING_CHANGED` | Booking status rules (§6) |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 kB |
| 429 | `TOO_MANY_ATTEMPTS` | 5 wrong passwords for one email within 15 minutes (login blocked for the rest of that time) |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details in the server log only) |
| 502 | `PARTNER_SERVICE_ERROR` | SOAP fault `INTERNAL_ERROR`/`INVALID_REQUEST`/`UNKNOWN_SERVICE_CODE`, an HTTP error page, or a SOAP response that fails our checks |
| 503 | `SOAP_SERVICE_UNAVAILABLE` | SOAP service stopped, unreachable, or no answer within `SOAP_TIMEOUT_MS` |

## 3. Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Is the API running? |
| POST | `/auth/register` | Public | Create a CUSTOMER account, returns user + token |
| POST | `/auth/login` | Public | Returns user + token |
| POST | `/auth/logout` | Signed in | Client should delete its token (see §7) |
| GET | `/auth/me` | Signed in | Current user |
| GET | `/destinations` | Public | List active destinations. Query: `q`, `district`; admin: `includeInactive=true` |
| GET | `/destinations/:id` | Public | Details (inactive: admin only) |
| POST | `/destinations` | Admin | Create |
| PUT | `/destinations/:id` | Admin | Replace all fields |
| PATCH | `/destinations/:id/status` | Admin | `{ "isActive": false }` |
| GET | `/packages` | Public | List active packages. Query: `q`, `destinationId`, `minPrice`, `maxPrice`, `maxDays`; admin: `includeInactive=true` |
| GET | `/packages/:id` | Public | Details with itinerary and destinations |
| POST | `/packages` | Admin | Create (with `destinationIds`) |
| PUT | `/packages/:id` | Admin | Replace all fields and destination links |
| PATCH | `/packages/:id/status` | Admin | `{ "isActive": false }` |
| POST | `/availability/check` | Signed in | **Calls SOAP** `CheckAvailability` + `GetQuotation` |
| POST | `/bookings` | Customer | **Re-checks via SOAP**, saves a `PENDING` booking |
| GET | `/bookings/my` | Customer | Own bookings, newest first |
| GET | `/bookings/:id` | Owner or admin | Booking details |
| PATCH | `/bookings/:id/cancel` | Owner (PENDING) or admin | Cancel, optional `{ "reason": "..." }` |
| GET | `/admin/bookings` | Admin | List (newest 200). Query: `status`, `packageId`, `fromDate`, `toDate`, `q` (reference, email or name) |
| PATCH | `/admin/bookings/:id/status` | Admin | `{ "status": "CONFIRMED", "reason": "optional" }` |
| GET | `/admin/dashboard` | Admin | Counts and confirmed revenue |

## 4. Authentication

### POST /auth/register

Rules: `fullName` 1–100 chars; valid `email` (stored lower-case, unique); `password` at least 8 characters (max 72 bytes) with at least one letter and one digit. Any `role` field is ignored: registration always creates a `CUSTOMER`. Passwords are stored as bcrypt hashes (cost 10).

```http
POST /api/auth/register
Content-Type: application/json

{ "fullName": "Smoke Tester", "email": "smoke1796207227465@example.test", "password": "Passw0rd!" }
```

Response `201`:

```json
{
  "success": true,
  "data": {
    "user": { "id": 4, "fullName": "Smoke Tester", "email": "smoke1796207227465@example.test",
              "role": "CUSTOMER", "isActive": true, "createdAt": "2026-12-02 15:57:07" },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0Iiwicm9sZSI6IkNVU1RPTUVSIiwiaWF0IjoxNzk2MjA3MjI3LCJleHAiOjE3OTYyMTQ0Mjd9.…"
  }
}
```

The token payload is `{ "sub": "<user id>", "role": "CUSTOMER", "iat": …, "exp": … }`, signed with HS256 and `AUTH_SECRET`. On every request `requireAuth` verifies the signature and expiry **and reloads the user from the database**, so disabling a user takes effect immediately.

### POST /auth/login

`{ "email": "...", "password": "..." }` → `200` with the same `{ user, token }` shape. Wrong password and unknown email both give `401 INVALID_CREDENTIALS` with the same message.

## 5. Availability and quotation (REST → SOAP)

### POST /availability/check

```http
POST /api/availability/check
Authorization: Bearer <token>
Content-Type: application/json

{ "packageId": 1, "travelDate": "2027-02-15", "travellerCount": 2 }
```

What Express does (`backend/src/services/availabilityService.js`, `soapClient.js`):

1. Validates the body (real `YYYY-MM-DD` date, not in the past; whole number of travellers ≥ 1).
2. Reads the package from `tourism_app_db`: it must exist and be active; `travellerCount` ≤ `maxTravellers`.
3. Sends SOAP `CheckAvailability` with the package's `partner_service_code` (e.g. `SVC-SIG-2D`).
4. If available, sends SOAP `GetQuotation`.
5. Checks the SOAP responses (echoed values match, capacity is a whole number, `available` agrees with the capacity, price > 0, `totalPrice` = `unitPrice × travellerCount` re-calculated in cents, currency `LKR`), then returns JSON.

Response `200` (real, 2026-12-02):

```json
{
  "success": true,
  "data": {
    "available": true,
    "packageId": 1,
    "packageName": "Sigiriya & Dambulla Heritage Tour",
    "travelDate": "2027-02-15",
    "travellerCount": 2,
    "availableCapacity": 20,
    "partnerMessage": "20 place(s) available on 2027-02-15.",
    "unitPrice": 28000,
    "totalPrice": 56000,
    "currency": "LKR",
    "quoteReference": "Q-20261202-96051D",
    "validUntil": "2026-12-02T10:42:07.657Z"
  }
}
```

Note `unitPrice` 28,000 is the partner's **peak** rate from SOAP, not the package's advertised "from" price (25,000).

Not enough places is a normal `200` with `available: false` and no price fields:

```json
{ "success": true, "data": { "available": false, "packageId": 1, "packageName": "Sigiriya & Dambulla Heritage Tour",
  "travelDate": "2027-01-05", "travellerCount": 3, "availableCapacity": 2,
  "partnerMessage": "Only 2 place(s) left on 2027-01-05; 3 requested." } }
```

The SOAP XML behind this call (printed by the backend when `SOAP_LOG_XML=true`):

```xml
[SOAP request -> partner]
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" ... xmlns:tns="urn:is7108:tourism-partner">
<soap:Body>
<CheckAvailabilityRequest xmlns="urn:is7108:tourism-partner">
<serviceCode>SVC-SIG-2D</serviceCode>
<travelDate>2027-02-15</travelDate>
<travellerCount>2</travellerCount>
</CheckAvailabilityRequest>
</soap:Body>
</soap:Envelope>
[SOAP response <- partner]
...
<CheckAvailabilityResponse xmlns="urn:is7108:tourism-partner">
<available>true</available>
<availableCapacity>20</availableCapacity>
...
```

### 5.1 How SOAP problems become REST errors

| SOAP side | REST response |
|---|---|
| Service stopped (`ECONNREFUSED`) or WSDL cannot be downloaded | `503 SOAP_SERVICE_UNAVAILABLE` |
| No answer within `SOAP_TIMEOUT_MS` (WSDL or operation) | `503 SOAP_SERVICE_UNAVAILABLE` |
| Fault `RATE_NOT_FOUND` | `409 QUOTATION_UNAVAILABLE` |
| Fault `INVALID_DATE` / `INVALID_TRAVELLER_COUNT` | `400 INVALID_TRAVEL_DATE` / `INVALID_TRAVELLER_COUNT` |
| Fault `UNKNOWN_SERVICE_CODE` (our package is misconfigured) | `502 PARTNER_SERVICE_ERROR` |
| Fault `INTERNAL_ERROR`, `INVALID_REQUEST`, unknown fault, HTML error page, or a response failing the checks above | `502 PARTNER_SERVICE_ERROR` |

Real response with the SOAP service stopped:

```json
{ "success": false, "error": { "code": "SOAP_SERVICE_UNAVAILABLE",
  "message": "Availability cannot be checked right now. Please try again later." } }
```

Express does **not** need the SOAP service to start, and it recovers by itself: a failed WSDL download is not cached, so the next request after the SOAP service starts again succeeds (tested).

## 6. Bookings

### POST /bookings (customer)

```json
{ "packageId": 1, "travelDate": "2027-02-15", "travellerCount": 2,
  "customerNotes": "optional, max 500 chars", "expectedTotalPrice": 56000 }
```

1. Same validation and package checks as `/availability/check`.
2. **Re-checks availability and price via SOAP.** Any price, status or availability sent by the browser is ignored.
3. Not available → `409 NOT_AVAILABLE`; no rate → `409 QUOTATION_UNAVAILABLE`; SOAP down → `503`. Nothing is saved in any of these cases.
4. `expectedTotalPrice` (optional) is the total the customer saw. It is only **compared** with the fresh quotation: if different → `409 PRICE_CHANGED` and nothing is saved.
5. Inserts the booking in a **database transaction** with status `PENDING`, a reference `BK-YYYYMMDD-XXXXXX` and the **SOAP** unit and total price.

Response `201` (real):

```json
{
  "success": true,
  "data": {
    "id": 4, "bookingReference": "BK-20261202-3DF933", "status": "PENDING",
    "travelDate": "2027-02-15", "travellerCount": 2,
    "unitPrice": 28000, "totalPrice": 56000, "currency": "LKR",
    "customerNotes": null, "cancellationReason": null, "cancelledAt": null,
    "createdAt": "2026-12-02 15:57:07", "updatedAt": "2026-12-02 15:57:07",
    "package": { "id": 1, "packageCode": "PKG-SIG-2D", "name": "Sigiriya & Dambulla Heritage Tour", "durationDays": 2 },
    "customer": { "id": 4, "fullName": "Smoke Tester", "email": "smoke1796207227465@example.test" },
    "quoteReference": "Q-20261202-ACB1E2",
    "note": "Booking request received. It is PENDING until our team confirms it with the travel partner."
  }
}
```

A `PENDING` booking is **not** a confirmed partner reservation: the SOAP service only gives availability and prices (plan §6.6).

### Status rules (approved in Phase 3)

| From | To | Who | Endpoint |
|---|---|---|---|
| PENDING | CONFIRMED | Admin | `PATCH /admin/bookings/:id/status` |
| PENDING | REJECTED | Admin | `PATCH /admin/bookings/:id/status` |
| PENDING | CANCELLED | Owner customer or admin | `PATCH /bookings/:id/cancel` or the admin endpoint |
| CONFIRMED | CANCELLED | Admin | `PATCH /admin/bookings/:id/status` |
| CONFIRMED | COMPLETED | Admin | `PATCH /admin/bookings/:id/status` |

Anything else → `409 INVALID_STATUS_TRANSITION`. A customer cancelling a CONFIRMED booking → `409 CANCELLATION_NOT_ALLOWED`. Cancelled bookings are never deleted; `cancellation_reason` and `cancelled_at` are stored. The update only applies if the status is still the one that was read (`WHERE id = ? AND status = ?`); otherwise `409 BOOKING_CHANGED`.

## 7. Admin dashboard

`GET /admin/dashboard` → `200` (real):

```json
{ "success": true, "data": {
  "customers": 1, "activeDestinations": 6, "activePackages": 6, "totalBookings": 1,
  "bookingsByStatus": { "PENDING": 0, "CONFIRMED": 1, "REJECTED": 0, "CANCELLED": 0, "COMPLETED": 0 },
  "upcomingConfirmedBookings": 1, "confirmedRevenue": 56000, "currency": "LKR" } }
```

`confirmedRevenue` = sum of `total_price` for CONFIRMED and COMPLETED bookings (sample data, no real payments).

## 8. Request bodies for admin create/update

Destination (`POST /destinations`, `PUT /destinations/:id`):

```json
{ "name": "Demo Place", "slug": "demo-place", "district": "Badulla",
  "shortDescription": "max 255 chars", "description": "text",
  "highlights": "one per line\nsecond", "imageUrl": "/images/x.jpg", "isActive": true }
```

Package (`POST /packages`, `PUT /packages/:id`):

```json
{ "packageCode": "PKG-DEMO-1", "name": "Demo Package", "description": "text",
  "durationDays": 2, "basePrice": 25000, "currency": "LKR", "maxTravellers": 10,
  "itinerary": "Day 1: ...\nDay 2: ...", "includedItems": "Hotel\nBreakfast", "excludedItems": "Lunch",
  "imageUrl": null, "partnerServiceCode": "SVC-SIG-2D", "destinationIds": [1], "isActive": true }
```

`basePrice` is the advertised "from" price only; bookings always use the SOAP quotation. `maxTravellers` is 1–100 (the SOAP service's limit). `partnerServiceCode` must be a code the partner knows, otherwise availability checks return `502 PARTNER_SERVICE_ERROR`.

## 9. Known limitations

- **Logout with JWT:** the server keeps no sessions, so `POST /auth/logout` cannot revoke a token. The client deletes it; the token would stay valid until it expires (2 h). A token stops working at once if the user is disabled.
- **No partner reservation:** the SOAP service has no reserve operation, so two customers booking the last places at the same moment could together exceed the partner's capacity. Admins confirm bookings manually.
- **Quote reference:** stored nowhere and not enforced; the booking always uses a fresh quotation (with the optional `PRICE_CHANGED` check).
- **Admin booking list:** returns the newest 200 matches; no paging.
- Login limiting is in memory: it resets when the server restarts, and someone could lock an account for 15 minutes by entering wrong passwords for it.
- Test dates are fixed in `database/partner-seed.sql` (2027). After those dates pass, the seed data and tests need new dates.
