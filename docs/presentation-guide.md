# Presentation and Demo Guide

> Follows the assignment's demo requirements (`PROJECT_PLAN.md` §2.5) and the end-to-end demo (§15.5).
> Every step uses the **real running application**. Line numbers refer to the code on 2026-12-02;
> re-check them after merging team changes (`grep -n` or VS Code "Go to Symbol").

## 1. Before the presentation (15 minutes before)

1. Start **MySQL** in the XAMPP Control Panel.
2. In `backend\.env` set `SOAP_LOG_XML=true` (shows the SOAP XML in the backend window).
   `soap-service\.env` can also have `SOAP_LOG_XML=true`.
3. Run `scripts\start-all.bat`. Three windows open: SOAP (8000), API (5000), website (5173).
4. Check: `http://localhost:8000/partner?wsdl`, `http://localhost:5000/api/health`, `http://localhost:5173`.
5. Open Postman with the collection; set `adminEmail` / `adminPassword` as **current values** only.
6. Open phpMyAdmin (`http://localhost/phpmyadmin`) on `tourism_app_db.bookings`.
7. Open VS Code with the files listed in §3. Make the font large.
8. Know the demo dates: **15 Feb 2027** (available, peak price 28,000), **5 Jan 2027** (only 2 places), **15 Oct 2027** (no partner price).

Never type a real password on a shared screen. Sign in as admin from a prepared browser tab or have the admin type it privately.

## 2. Demo script (about 15 minutes)

| # | Time | Who | What to do | What to say |
|---|---|---|---|---|
| 1 | 1 min | Lead | Show the architecture diagram (`docs/architecture.md` §1) | React → REST/JSON → Express → SOAP/XML → independent SOAP service → partner DB. Two separate databases, two DB users. |
| 2 | 1 min | Member 02/04 | Home page, destinations, package list with filters | The React app only calls the REST API (`frontend/src/services/api.js`). |
| 3 | 1 min | Member 05 | Register a new customer, sign in | Passwords hashed with bcrypt; login returns a JWT sent as `Authorization: Bearer`. |
| 4 | 2 min | Member 07/08 | Open *Sigiriya & Dambulla*, pick 15 Feb 2027, 2 travellers, **Check availability** | Show the **backend window**: the real SOAP request and response XML. The price 28,000 comes from the partner (peak rate), not from the browser or the "from" price 25,000. |
| 5 | 2 min | Member 06 | Show the WSDL in the browser and `soap-service/wsdl/partner-service.wsdl` | Explain the five WSDL parts (§4.3 below). |
| 6 | 1 min | Member 08 | Try 5 Jan 2027 with 3 travellers → "Not available"; 15 Oct 2027 → no price | Normal "not available" response vs. SOAP fault `RATE_NOT_FOUND` mapped to HTTP 409. |
| 7 | 2 min | Member 09/10 | Continue to booking → Confirm → reference `BK-…` | Express **re-checks** availability and price via SOAP, then saves `PENDING` in a transaction. Show the new row in phpMyAdmin (`unit_price`, `total_price`). |
| 8 | 1 min | Member 09 | My bookings → open it | Customers see only their own bookings (ownership check). |
| 9 | 2 min | Member 01/03 | Sign in as admin → Dashboard → Bookings → **Confirm** the booking | Status rules: PENDING→CONFIRMED/REJECTED/CANCELLED, CONFIRMED→COMPLETED/CANCELLED; anything else 409. |
| 10 | 1 min | Member 07 | Close the SOAP window, check availability again | UI shows "Partner service unavailable"; API returns 503 `SOAP_SERVICE_UNAVAILABLE`; no booking created. Restart `start-soap.bat`, check again → works without restarting Express. |
| 11 | 1 min | Member 12 | Postman: run "Check availability + quotation (invokes SOAP)" and "SOAP partner service (direct) → GetQuotation" | Same operation seen as JSON (REST) and as XML (SOAP). |
| 12 | 1 min | Member 11/12 | Show `docs/testing-documentation.md` summary and run `npm test` in `backend` | 59 + 35 + 16 automated tests with real results. |

## 3. Where the web services are in the code (show these files)

| Topic | File : line |
|---|---|
| All REST routes and their access rules | `backend/src/routes/index.js` (availability: line 42, bookings: line 45) |
| REST client in React (one function per endpoint) | `frontend/src/services/api.js:38` (`request`), `:109` (`checkAvailability`) |
| React sends the availability request | `frontend/src/pages/PackageDetailPage.jsx:57` |
| React sends the booking request | `frontend/src/pages/BookingReviewPage.jsx:28` |
| **SOAP client built from the WSDL** | `backend/src/services/soapClient.js:23` (`getClient`, `createClientAsync` at :26) |
| **Sending the SOAP request / receiving the response** | `backend/src/services/soapClient.js:154` (`client[operation + 'Async'](query, { timeout })`) |
| Checking the SOAP response (never trust it blindly) | `soapClient.js:164` (`checkAvailability`), `:181` (`getQuotation`), total re-calculated at `:189` |
| SOAP fault → REST status code | `soapClient.js:82` (`FAULT_MAP`), `:99` (`mapSoapError`) |
| REST → SOAP flow (package → service code → two SOAP calls) | `backend/src/services/availabilityService.js:13`, calls at `:30`–`:31` |
| Booking: re-check via SOAP, then transaction | `backend/src/services/bookingService.js:36`, re-check `:40`, `PRICE_CHANGED` `:51`, transaction `:58` |
| Status transition rules | `bookingService.js:16` (`TRANSITIONS`), `:103` (`changeStatus`) |
| Authentication / authorization | `backend/src/middleware/auth.js:47` (`requireAuth`), `:53` (`requireRole`) |
| SOAP server: operation → JavaScript function | `soap-service/src/soap/partnerService.js:26`–`27` |
| WSDL | `soap-service/wsdl/partner-service.wsdl` (types :18, messages :78, portType :95, binding :111, service :128) |

## 4. Explanations to prepare

### 4.1 Why REST for the website and SOAP for the partner?
- **REST + JSON** (Express): simple resource URLs and HTTP methods, light JSON that React uses directly, easy to test in a browser or Postman.
- **SOAP + XML + WSDL** (partner): typical for business-to-business integrations. The WSDL is a formal, machine-readable contract: the backend's SOAP client is generated from it, types are defined in XML Schema, and errors are standard SOAP faults. The partner is a separate process with its own database, as an external supplier would be.

### 4.2 Data formats
- REST request: `POST /api/availability/check` with JSON `{"packageId":1,"travelDate":"2027-02-15","travellerCount":2}`.
- REST response: `{"success":true,"data":{...,"unitPrice":28000,"totalPrice":56000,"quoteReference":"Q-..."}}`. Errors: `{"success":false,"error":{"code":"...","message":"..."}}`.
- SOAP request: XML `Envelope` → `Body` → `CheckAvailabilityRequest` with `serviceCode`, `travelDate`, `travellerCount`, sent as HTTP POST with a `SOAPAction` header.
- SOAP response: `CheckAvailabilityResponse` / `GetQuotationResponse`, or a `Fault` with `<detail><PartnerFault><errorCode>`.
- Real captured examples: `docs/soap-documentation.md` §5 and `docs/api-documentation.md` §5.

### 4.3 WSDL elements
`types` (XML Schema of every message), `message` (input/output/fault parts), `portType` (the two operations as an abstract interface), `binding` (SOAP 1.1 over HTTP, document/literal, `soapAction`), `service` (the real endpoint address `http://localhost:8000/partner`).

### 4.4 HTTP methods used
`GET` read (lists, details), `POST` create or perform an action (register, login, availability check, booking), `PUT` replace a destination/package, `PATCH` change one thing (status, cancel). SOAP always uses `POST` to one endpoint; the operation is chosen by the XML body and `SOAPAction`.

### 4.5 Safety points examiners may ask about
- The browser never sends a price that is stored; Express re-checks via SOAP (`bookingService.js:40`).
- SOAP down → 503, no booking; timeouts of 5 s.
- Parameterized SQL, server-side validation, role and ownership checks, CORS only for the frontend, security headers, login attempt limit, no stack traces in responses.
- Express cannot read partner tables at all: its DB user has no permission (`npm run db:test` proves it).
- Honest limits: simulated partner, no payment, PENDING ≠ partner reservation, JWT logout is client-side (see `testing-documentation.md` §6).

## 5. If something goes wrong during the demo

| Problem | Fix |
|---|---|
| "Partner service unavailable" when not intended | SOAP window closed or crashed → run `scripts\start-soap.bat` again |
| "Cannot reach the server" in the website | Backend window closed → `scripts\start-backend.bat` |
| Port already in use | Another copy is running; close the old window |
| Database errors | MySQL not started in XAMPP |
| Admin password unknown | It is `ADMIN_SEED_PASSWORD` in `backend\.env` (open it privately) |
| Date shows "not available" unexpectedly | Use 15 Feb 2027 (see §1) |

## 6. Acknowledgements to state

Libraries: Express, node-soap (`soap`), mysql2, sax, jsonwebtoken, bcryptjs, cors, React, React Router, Vite, Tailwind CSS, playwright-core (see README). Partner data, prices and inventory are **simulated sample data**. Claude (AI assistant) was used during development; every member must be able to explain the code they present.
