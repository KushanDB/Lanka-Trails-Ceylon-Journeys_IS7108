# Explanation Notes (for every team member)

> Short notes so each member can explain the **overall design** and **their own area** in the demo.
> Read §1 completely, then the section for your area. Each section ends with likely examiner questions.

## 1. The whole system in one minute (everyone)

1. The **React** website (`frontend/`) shows pages and sends **JSON over HTTP** to the Express API. It never talks to a database or to the SOAP service.
2. The **Express REST API** (`backend/`) checks who you are (JWT), validates input, reads/writes `tourism_app_db`, and for availability and prices acts as a **SOAP client**.
3. The **SOAP partner service** (`soap-service/`) is a separate program on its own port with its own **WSDL**. It reads `tourism_partner_db` (inventory and rates) and answers with **SOAP XML**, or a **SOAP fault**.
4. Booking: Express asks the partner again (availability + price) and only then saves a `PENDING` booking in a database transaction. An admin confirms it later.

```text
Browser --JSON--> Express :5000 --SOAP XML--> SOAP service :8000
                    |                              |
              tourism_app_db              tourism_partner_db
         (users, destinations,          (partner_inventory,
          packages, bookings)             partner_rates)
```

Common questions: *Why two databases?* Each service owns its data, like a real external partner; the DB users enforce it. *Why not call the SOAP service from React?* The browser must not be trusted with prices or partner access; Express validates and decides.

## 2. Frontend (members 02, 04, 09; also 05, 07 for their pages)

- `src/main.jsx` → `App.jsx` (all routes) → layouts (`MainLayout`, `AdminLayout`) → pages.
- `src/services/api.js` is the **only** place that calls the backend. `request()` adds the token, parses JSON, and turns errors into `ApiError` with `code` and `message`.
- `src/context/AuthContext.jsx` keeps the signed-in user; the token is in `sessionStorage`.
- `src/hooks/useApi.js` loads data and tracks loading / error state; pages show `Loading`, `ErrorAlert`, `EmptyState`.
- `ProtectedRoute` hides pages from the wrong role, **but the backend is the real protection**.
- Styling: Tailwind classes; shared classes like `btn-primary`, `card`, `input` in `src/index.css`.

Questions: *What happens if the backend is down?* `fetch` fails → `NETWORK_ERROR` message. *Can a customer open admin pages by typing the URL?* The page says "administrators only", and every admin API call returns 403 anyway.

## 3. Authentication and security (member 05)

- Register: validate → bcrypt hash (cost 10) → insert user with role CUSTOMER → return JWT.
- Login: same message for wrong email or password; 5 wrong attempts per email in 15 min → 429; equal-time check for unknown emails.
- JWT: signed with `AUTH_SECRET` (HS256), contains user id and role, valid 2 h. `requireAuth` verifies it **and reloads the user**, `requireRole('ADMIN')` checks the role.
- Other protections: security headers, CORS limited to the frontend, body size limit, no stack traces, parameterized SQL.

Questions: *Where is the password stored?* Only its bcrypt hash. *How does logout work?* The client deletes the token (JWT is stateless).

## 4. Destinations and packages (members 01, 03)

- Route → controller → validator → repository (SQL). Example: `PUT /api/packages/:id` → `packageController.update` → `validatePackage` → `packageRepository.save` (transaction: update package, replace destination links).
- Inactive records are hidden from the public; admins add `includeInactive=true`.
- `base_price` is only the advertised "from" price; real prices come from the partner.

Questions: *How do you prevent SQL injection?* `?` placeholders; filters only add fixed SQL text. *Why deactivate instead of delete?* Bookings reference packages (foreign key `ON DELETE RESTRICT`).

## 5. SOAP service and WSDL (member 06)

- `src/app.js` loads the WSDL, `src/soap/partnerService.js` maps each WSDL operation to a JavaScript function, `src/operations/*` implement them, `src/repositories/partnerRepository.js` holds the read-only SQL.
- `src/soap/requestGuard.js` rejects broken or non-SOAP XML before node-soap; faults always have HTTP 500 and a `PartnerFault` with an `errorCode`.
- WSDL parts: types, message, portType, binding (document/literal, SOAP 1.1), service (endpoint address).

Questions: *What is a SOAP fault?* The standard error element in the SOAP Body (`faultcode`, `faultstring`, `detail`). *Is "not available" a fault?* No, it is a normal response with `available=false`.

## 6. REST-to-SOAP integration (member 07)

- `backend/src/services/soapClient.js`: `createClientAsync(WSDL URL)` builds a client; `client.CheckAvailabilityAsync(args, { timeout })` sends the XML and returns parsed values.
- Every response is checked (echoed values, capacity, price > 0, total = unit × travellers in cents, LKR).
- Failures: unreachable/timeout → 503 `SOAP_SERVICE_UNAVAILABLE`; `RATE_NOT_FOUND` → 409; invalid date/count → 400; anything else → 502. A failed client is not cached, so Express recovers when SOAP restarts.

Questions: *Show where the XML is sent.* `soapClient.js` `callOperation`. *How do you see the XML?* `SOAP_LOG_XML=true`.

## 7. Availability and quotation (member 08)

- `availabilityService.checkTrip`: package must exist and be active, travellers ≤ `max_travellers`, then SOAP `CheckAvailability`, and only if available SOAP `GetQuotation`.
- The quote reference and validity come from the partner; quotes are not stored.

Questions: *Where does 28,000 come from?* `partner_rates` peak season, via SOAP. *Why two operations?* The plan keeps them separate so each is easy to explain.

## 8. Bookings (members 09, 10)

- `bookingService.createBooking`: re-check via SOAP → optional `PRICE_CHANGED` check → transaction → insert with a random unique reference `BK-YYYYMMDD-XXXXXX` and the **SOAP** prices.
- `changeStatus`: allowed transitions table; customers may only cancel their own PENDING bookings; the update uses `WHERE id = ? AND status = ?` so two admins cannot overwrite each other.
- Cancelled bookings are kept with reason and time.

Questions: *Why re-check at booking time?* Availability and prices may have changed; never trust the browser. *Is a PENDING booking reserved at the partner?* No; the partner only provides availability and prices.

## 9. Database (member 11)

- Two databases, two users: `tourism_app_user` (read/write app DB only), `tourism_partner_user` (read-only partner DB).
- Keys and constraints: unique email/slug/code/reference, foreign keys, CHECK constraints, DECIMAL(12,2) for money, `dateStrings` so dates are never shifted by time zones.
- Scripts are re-runnable and never drop data (`scripts\setup-database.bat`).

Questions: *Show a constraint working.* Run `tests/database/constraint-tests.sql`. *Why DECIMAL and cents?* Floating point cannot store money exactly.

## 10. Testing (member 12)

- SOAP service 35 tests, backend 59 tests, browser 16 tests (Edge), Postman 39 requests, DB constraints 14. All suites clean up their data.
- The backend tests start the real SOAP service as a separate process and also a fake misbehaving SOAP server to test faults and timeouts.
- Results and the security checklist: `docs/testing-documentation.md`.

Questions: *How do you test SOAP downtime?* The tests stop the SOAP process and expect 503 with no new booking, then restart it and expect success.
