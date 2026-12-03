# Team Assignments (Phase 7)

> Prepared on 2026-12-02 from the tested baseline. **The integration lead fills in the names and
> GitHub usernames** (table below and `NAME=` in `team-tools/members/member-NN.cfg`).
> Nothing here was done on anyone's behalf: every task below is still open and must be
> implemented, tested and committed by the member it is assigned to, with their own Git identity.

## 1. Rules for everyone (from `contribution-guide.md`)

- Work only on your branch; open a Pull Request (PR) into `main`; never push to `main`.
- Use **your own** GitHub account and Git identity. Never commit for someone else.
- Before opening a PR run the tests of every part you touched (commands in `docs/testing-documentation.md` §1) and paste the result summary into the PR description.
- Keep the existing rules: parameterized SQL, backend validation, consistent JSON errors, no prices or availability trusted from the browser, Express never reads partner tables.
- Never commit `.env` files. `team-tools\member-helper.bat` refuses them.
- If your change touches a file listed for another member, agree on it in the team chat first.
- You must be able to explain your change in the demo.

## 2. Members

| # | Name | GitHub username | Branch |
|---|---|---|---|
| 01 | | | `member-01/destination-management` |
| 02 | | | `member-02/destination-ui` |
| 03 | | | `member-03/package-management` |
| 04 | | | `member-04/package-discovery` |
| 05 | | | `member-05/auth-security` |
| 06 | | | `member-06/soap-service` |
| 07 | | | `member-07/soap-integration` |
| 08 | | | `member-08/availability-quotation` |
| 09 | | | `member-09/customer-booking-ui` |
| 10 | | | `member-10/booking-api` |
| 11 | | | `member-11/database` |
| 12 | | | `member-12/testing-documentation` |

## 3. Tasks and acceptance criteria

Each task is a real improvement that is **not yet implemented**. Sizes are chosen so each member has a comparable, explainable piece of work.

### 01 – Destination management (API)
Files: `backend/src/controllers/destinationController.js`, `backend/src/repositories/destinationRepository.js`, destination part of `backend/src/validators/catalogValidator.js`, `backend/tests/catalog.test.js`.
- Add `sort=name|district` to `GET /api/destinations` (default `name`), using a fixed whitelist (never put the query text into SQL).
- `imageUrl` must start with `/images/` or `https://`; otherwise 400 `VALIDATION_ERROR`.
- **Done when:** new tests for both rules pass, `npm test` in `backend` passes, `docs/api-documentation.md` updated.

### 02 – Destination browsing UI
Files: `frontend/src/pages/DestinationsPage.jsx`, `frontend/src/pages/DestinationDetailPage.jsx`, `DestinationCard` in `frontend/src/components/Cards.jsx`.
- District drop-down filter (uses the existing `district` query parameter), kept in the URL.
- Show the first two highlights on each destination card.
- **Done when:** works at 390 px and 1280 px width, the e2e suite still passes, screenshots attached to the PR.

### 03 – Package management (API)
Files: `backend/src/controllers/packageController.js`, `backend/src/repositories/packageRepository.js`, package part of `catalogValidator.js`, `backend/tests/catalog.test.js`.
- Paging for `GET /api/packages`: `page` (≥1) and `pageSize` (1–50, default 12); response adds `meta: { page, pageSize, total }` without breaking `data`.
- **Done when:** tests for first page, last page, invalid values (400) pass; API docs updated; tell member 04 about the new `meta`.

### 04 – Package discovery UI
Files: `frontend/src/pages/PackagesPage.jsx`, `PackageCard` in `Cards.jsx`.
- Sort by price (low/high) and duration; add a "Min price" filter (API already supports `minPrice`).
- **Done when:** sorting and filters are kept in the URL, empty state still shown, e2e suite passes.

### 05 – Authentication and security
Files: `backend/src/controllers/authController.js`, auth lines in `backend/src/routes/index.js`, `backend/src/validators/authValidator.js`, new `frontend/src/pages/ProfilePage.jsx`, `backend/tests/auth.test.js`.
- `PATCH /api/auth/password` (current + new password, same strength rules) and a Profile page (plan §10.2 "profile, if time permits").
- **Done when:** wrong current password → 401; weak new password → 400; success → old password no longer works; tests added.

### 06 – SOAP service and WSDL
Files: `soap-service/wsdl/partner-service.wsdl`, `soap-service/src/validation.js`, `soap-service/tests/soap-service.test.js`, `docs/soap-documentation.md`.
- Add `<wsdl:documentation>` / `<xsd:annotation>` explaining every operation and field.
- Add tests for boundary dates: 29 Feb in a leap year (2028-02-29 valid) and non-leap year (2027-02-29 invalid), travellerCount 100 (valid) and 101 (invalid).
- **Done when:** WSDL still loads in the backend client (backend `npm test` passes) and SOAP `npm test` passes.

### 07 – REST-to-SOAP integration
Files: `backend/src/services/soapClient.js`, one admin line in `routes/index.js`, new `frontend/src/pages/admin/AdminSoapLogPage.jsx`, `backend/tests/soap-failure.test.js`.
- Keep the last 20 SOAP request/response XML pairs in memory (only when `SOAP_LOG_XML=true`) and show them on an admin-only page. Great for the live demo.
- **Done when:** admin-only (403 for customers), no data when logging is off, test added.

### 08 – Availability and quotation
Files: `backend/src/services/availabilityService.js`, `backend/src/controllers/availabilityController.js`, `AvailabilityPanel` in `frontend/src/pages/PackageDetailPage.jsx`, `backend/tests/booking.test.js`.
- When a date is not available, suggest up to 3 available dates within ±3 days (each check is a real SOAP call; stop early when 3 are found).
- **Done when:** test with 2027-01-15 (sold out) returns alternatives; SOAP down still returns 503; UI shows clickable suggestions.

### 09 – Customer booking UI
Files: `frontend/src/pages/MyBookingsPage.jsx`, `BookingDetailPage.jsx`, `BookingReviewPage.jsx`.
- Status filter tabs on "My bookings"; a print-friendly booking confirmation (`@media print` styles, "Print" button).
- **Done when:** works on mobile, e2e suite passes, screenshot of print preview in the PR.

### 10 – Booking API
Files: new `database/app-migration-001-status-history.sql`, `backend/src/services/bookingService.js`, `backend/src/repositories/bookingRepository.js`, `backend/tests/booking.test.js`.
- Implement the optional `booking_status_history` table (plan §7.1) and write a row in the **same transaction** as every status change; include the history in `GET /bookings/:id` for admins.
- **Done when:** migration is re-runnable (`CREATE TABLE IF NOT EXISTS`), tests prove a history row per change, coordinate the SQL with member 11.

### 11 – Database and sample data
Files: `database/app-seed.sql`, `database/partner-seed.sql`, `docs/database-design.md`, `tests/database/constraint-tests.sql`.
- Add two destinations (e.g. Trincomalee, Anuradhapura) with one package each, matching partner inventory and rates; keep seeds re-runnable.
- If possible, test all scripts on a MariaDB-based XAMPP and record the result.
- **Done when:** `scripts\setup-database.bat` runs twice without errors, availability works for the new packages, ER diagram/doc updated.

### 12 – Integration testing and documentation
Files: `tests/e2e/workflow.test.js`, `postman/tourism-platform.postman_collection.json`, `docs/testing-documentation.md`, `docs/presentation-guide.md`.
- Add e2e tests for admin package creation and the "price changed" message; keep Postman in sync with new endpoints from other members.
- Rehearse the demo with the team and update the presentation guide timings.
- **Done when:** all suites pass after the other PRs are merged; results recorded in `testing-documentation.md`.

## 4. Merge order (to avoid conflicts)

1. 11 (seed data), 06 (SOAP), 01, 03, 05 (backend only) – independent.
2. 10 (after 11), 07, 08.
3. Frontend: 02, 04, 09, then 05 and 07 frontend parts.
4. 12 last: tests and documentation for everything merged.

After **every** merge the integration lead runs all test suites on `main` (regression testing, plan Phase 7).
