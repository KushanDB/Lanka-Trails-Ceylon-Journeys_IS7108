# Testing Documentation

> All results below are **actual results** from runs on the primary development machine on 2026-12-02
> (Windows 11, Node v24.22.3, MySQL 8.4.13, Microsoft Edge for browser tests).
> Re-run them yourself with the commands in §1; record new results in §5 when you do.

## 1. How to run every test

Start **MySQL** in XAMPP first. The admin account must exist (`cd backend` → `npm run seed:admin`).

| Suite | Command | Needs running servers? | What it covers |
|---|---|---|---|
| Database constraints | `C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -u root --force -t < tests\database\constraint-tests.sql` | No | 14 unique / foreign-key / CHECK constraint tests (rolled back) |
| DB connectivity + separation | `cd backend` → `npm run db:test`; `cd soap-service` → `npm run db:test` | No | Each service reaches only its own database |
| SOAP service | `cd soap-service` → `npm test` | No (starts its own) | 35 tests: WSDL, operations, faults, malformed XML, node-soap client, DB down |
| REST API | `cd backend` → `npm test` | No (starts its own SOAP child process and API) | 59 tests: auth, roles, ownership, validation, catalogue, availability, bookings, status rules, SOAP failures, security |
| Browser end-to-end | `cd tests\e2e` → `npm install` (once) → `npm test` | No (starts an isolated stack on ports 18000 / 15000 / 15173) | 16 tests in a real Edge browser: React → REST → SOAP → MySQL |
| Postman | Import `postman/tourism-platform.postman_collection.json`, start `scripts\start-all.bat`, run folder **REST API (Express)** 1–5, then stop the SOAP window and run folder 6 | Yes | 39 REST requests with test scripts, plus the SOAP folder |
| Dependency audit | `npm audit` in `backend`, `soap-service`, `frontend`, `tests\e2e` | No | Known vulnerabilities in packages |

All automated suites delete the rows they create. Test dates are fixed in `database/partner-seed.sql` (2027-xx-xx, see `database-design.md` §5).

## 2. Summary of results (2026-12-02)

| Suite | Result |
|---|---|
| Database constraints | **14/14** produced the expected error |
| `backend` `npm run db:test` | **4/4** PASS (partner DB access denied) |
| `soap-service` `npm run db:test` | **4/4** PASS (writes and app DB access denied) |
| `soap-service` `npm test` | **35 passed, 0 failed** |
| `backend` `npm test` | **59 passed, 0 failed** |
| `tests/e2e` `npm test` | **16 passed, 0 failed** |
| Postman REST folder | **39/39** requests passed (37 with SOAP running, 2 with SOAP stopped) |
| `npm audit` (4 folders) | **0 vulnerabilities** in each |
| Secret scan (real `.env` values searched in all files git can see) | **0 hits**, no `.env` file visible to git |

## 3. Test cases mapped to the plan (§15)

### 3.1 Authentication (§15.1) – `backend/tests/auth.test.js`

| Case | Expected | Result |
|---|---|---|
| Valid registration | 201, token, bcrypt hash stored, no password in response | Pass |
| `role: "ADMIN"` sent at registration | Ignored, CUSTOMER created | Pass |
| Duplicate email (any letter case) | 409 `EMAIL_TAKEN` | Pass |
| Invalid email / missing password / weak passwords / empty body | 400 `VALIDATION_ERROR` with the right fields | Pass |
| Invalid JSON body | 400 `INVALID_JSON` | Pass |
| Valid login; wrong password; unknown email | 200; 401; 401 with the same message | Pass |
| Disabled account | 403 on login; its old token → 401 | Pass |
| No token / tampered token / expired token | 401 `AUTH_REQUIRED` / `INVALID_TOKEN` / `TOKEN_EXPIRED` | Pass |
| Customer calling admin endpoints | 403 `FORBIDDEN` | Pass |
| Seeded admin login + dashboard | 200 | Pass |
| 5 wrong passwords, then the right one | 6th attempt 429 `TOO_MANY_ATTEMPTS`; other accounts unaffected | Pass |
| Successful login resets the failure counter | Pass | Pass |
| Security headers on success and error responses | `nosniff`, `DENY`, `no-store`, CSP | Pass |
| SQL injection text in login and search | Treated as plain text; no rows changed | Pass |
| Unknown route; CORS header; no `X-Powered-By` | 404 JSON; only `FRONTEND_ORIGIN`; absent | Pass |

### 3.2 Destinations and packages (§15.2) – `backend/tests/catalog.test.js`, e2e

| Case | Result |
|---|---|
| List / search active destinations; missing or non-numeric id → 404 | Pass |
| Create valid / invalid (400 with all field errors) / duplicate slug (409); update; deactivate | Pass |
| Inactive destination hidden from public list and detail, still visible to admin; customers cannot use `includeInactive` | Pass |
| List packages with destinations and numeric prices; filters by destination, price, days, text; invalid filter → 400 | Pass |
| Create package (DECIMAL stored exactly), duplicate code 409, unknown destination 400, update replaces links, deactivate | Pass |
| Inactive package cannot be checked or booked (404) | Pass (`booking.test.js`) |
| Admin edit form saves a package without changing any column (e2e) | Pass |

### 3.3 SOAP (§15.3) – `soap-service/tests`, `backend/tests/booking.test.js`, `backend/tests/soap-failure.test.js`

| Case | Result |
|---|---|
| Valid availability; peak and off-peak prices; capacity 2 of 2 OK; 3 of 2, sold out, no inventory → `available:false` | Pass |
| Unknown service code → 502 `PARTNER_SERVICE_ERROR` (fault text not passed on) | Pass |
| Invalid date / past date / 0, -1, 2.5 travellers → 400 before SOAP is called | Pass |
| Missing rate → 409 `QUOTATION_UNAVAILABLE` | Pass |
| SOAP service stopped → 503; WSDL not loadable → 503; recovers after restart without restarting Express | Pass |
| SOAP hangs (WSDL or operation) → 503 after the timeout (~1 s in tests) | Pass |
| Response fails our checks (total ≠ unit × travellers) → 502, no booking | Pass |
| Fault `INTERNAL_ERROR` → 502; `INVALID_DATE` → 400; HTML error page → 502 | Pass |
| Correct response from a fake partner is accepted (checks are not too strict) | Pass |

### 3.4 Bookings (§15.4) – `backend/tests/booking.test.js`, e2e

| Case | Result |
|---|---|
| Valid booking → 201 PENDING, SOAP price stored (`28000.00` / `56000.00`), browser prices and status ignored | Pass |
| `expectedTotalPrice` matches → 201; differs → 409 `PRICE_CHANGED`, nothing saved | Pass |
| Insufficient capacity / sold out → 409 `NOT_AVAILABLE`; no rate → 409; nothing saved | Pass |
| Unauthenticated → 401; admin → 403; invalid input → 400 | Pass |
| SOAP unavailable → 503, booking count unchanged | Pass |
| Customers see only their own bookings; another customer's booking → 403; admin may view | Pass |
| Owner cancels PENDING (reason + timestamp kept, row not deleted); second cancel → 409 | Pass |
| PENDING→CONFIRMED→COMPLETED; invalid transitions → 409; customer cannot cancel CONFIRMED; admin rejects PENDING and cancels CONFIRMED | Pass |
| Admin list filters (status, text, dates); dashboard counts add up | Pass |

### 3.5 End-to-end in a real browser (§15.5) – `tests/e2e/workflow.test.js`

| # | Case | Result |
|---|---|---|
| 1 | Home page shows destinations and tours from the API | Pass |
| 2 | Package filters are kept in the URL (max 2 days → "2 tours found") | Pass |
| 3 | Destination page lists its tours; unknown package shows "Package not found." | Pass |
| 4 | Signed-out visitor is sent to sign-in for protected pages | Pass |
| 5 | Registration: client-side "passwords do not match", then account created | Pass |
| 6 | Availability + quotation shown from SOAP (LKR 56,000) | Pass |
| 7 | Insufficient capacity shown as "Not available" | Pass |
| 8 | Missing partner rate shows the API's message | Pass |
| 9 | Review → confirm creates a PENDING booking; DB row has the SOAP price | Pass |
| 10 | My bookings → cancel with reason via the confirmation dialog | Pass |
| 11 | Customer opening `/admin` sees "administrators only" | Pass |
| 12 | Sign-out lands on `/`; admin signs in and confirms a booking | Pass |
| 13 | Admin creates a destination, deactivates it, public API no longer lists it | Pass |
| 14 | Admin package edit form round-trip changes nothing | Pass |
| 15 | SOAP stopped → "Partner service unavailable" in the UI, no booking; works again after restart | Pass |
| 16 | Mobile width: menu button opens navigation | Pass |

## 4. Defects found by testing and fixed

| Found by | Defect | Fix |
|---|---|---|
| Backend test (SOAP failure) | node-soap's own WSDL cache meant a "reset" client never re-downloaded the WSDL | `disableCache: true` in the SOAP client |
| Probe of the SOAP client | `xsd:date` values became JavaScript `Date` objects (time-zone risk) | `customDeserializer` keeps the date text |
| Backend test output | Unexpected SOAP errors logged a huge object | One-line log with HTTP status and message |
| Manual run | XML log printed `undefined` when the call failed | Prints `(no response)` |
| Browser test | Signing out on a protected page made the **next** user who signed in land on the previous user's page | Navigate to `/` before clearing the session |
| Seed script review | Empty `ADMIN_SEED_PASSWORD=` line would have been duplicated | Fills the existing line instead |

## 5. Security checklist (§17)

| Requirement | How it is met | Verified by |
|---|---|---|
| Password hashing | bcrypt cost 10 (`bcryptjs`) | auth test checks the stored hash format |
| Secrets in env, not in Git | `.env` ignored; examples have placeholders; admin password only in `backend\.env` | secret scan: 0 hits |
| Server-side validation | `backend/src/validators/*` (frontend checks are only for convenience) | validation tests |
| Parameterized SQL | `?` placeholders everywhere; dynamic parts are fixed strings only | code scan + injection test |
| Role and ownership checks | `requireAuth`, `requireRole`, ownership in `bookingService` | 403 tests |
| CORS | only `FRONTEND_ORIGIN` | auth test |
| No stack traces / internals in responses | central error handler; SOAP fault texts replaced | `soap-failure.test.js` leak checks |
| SOAP timeouts and downtime | `SOAP_TIMEOUT_MS`; 503 without booking | SOAP failure tests + e2e #15 |
| Login brute force | 5 failures per email per 15 min → 429; equal-time check for unknown emails | auth tests |
| Security headers | `nosniff`, `X-Frame-Options: DENY`, CSP, `no-store` | auth test |
| XSS | React escapes text; no `dangerouslySetInnerHTML`; API sends JSON only | code scan |
| Separate least-privilege DB users | app user cannot see partner DB; partner user read-only | `db:test` |
| Dependencies | `npm audit` clean | §2 |

## 6. Known limitations (honest list)

- **JWT logout** is client-side; a copied token stays valid until it expires (2 h). Disabling the user stops it immediately.
- **Login limiter** is in memory (resets on restart) and can be used to lock someone out for 15 minutes by guessing wrong passwords for their email. Acceptable for a demo; production would use a shared store and CAPTCHA.
- **No partner reservation**: two simultaneous bookings for the last places could together exceed the partner's capacity. Admins confirm bookings manually.
- The token is kept in `sessionStorage` (readable by scripts on the page). An HttpOnly cookie would be safer but needs CSRF protection; not done to keep the project simple.
- **Not tested:** MariaDB (only MySQL 8.4), browsers other than Edge (Chromium-based), screen readers, load/performance.
- Fixed test dates in 2027 must be moved forward after those dates pass.
