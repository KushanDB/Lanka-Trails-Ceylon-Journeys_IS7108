# Architecture Notes

These notes summarise the design in `PROJECT_PLAN.md` sections 5 to 9 and record decisions and open questions. Implemented: databases (Phase 1), SOAP service (Phase 2), Express REST API with SOAP client (Phase 3), React frontend (Phase 4), integration and security (Phases 5–6).

## 1. Components

```text
            Tourist / Admin (browser)
                      |
          React + Vite + Tailwind  (:5173)
                      |  REST, JSON
                      v
          Express REST API  (:5000) ------------> tourism_app_db
           - auth, validation, business rules        (users, destinations, packages,
           - bookings, admin                           package_destinations, bookings)
           - SOAP client
                      |  SOAP 1.1 XML over HTTP, WSDL contract
                      v
          Independent SOAP service (:8000) ------> tourism_partner_db
           - CheckAvailability                       (partner_inventory, partner_rates)
           - GetQuotation
```

| Component | Does | Must not |
|---|---|---|
| React | Show the UI, collect input, call Express, show loading/error states | Touch the DB or SOAP service, calculate authoritative prices, decide booking validity |
| Express | Auth, authorization, validation, rules, read/write `tourism_app_db`, call SOAP, convert XML results to JSON, create bookings in a transaction | Query partner tables, trust prices/availability sent by the browser |
| SOAP service | Separate process/port/`package.json`/`.env`; serve WSDL; read `tourism_partner_db`; return SOAP responses and SOAP faults | Create bookings, or access app tables |

Both databases run on the same local XAMPP MySQL server, but each service has its own DB user, config and connection pool.

## 2. Main workflow

Register/Login → browse destination → select package → choose date and travellers → **Check availability (Express → SOAP)** → **Quotation (Express → SOAP)** → create booking (**Express re-checks via SOAP**, then inserts a `PENDING` booking in a transaction) → view booking.

If the SOAP service is down, Express returns `502/503` with code `SOAP_SERVICE_UNAVAILABLE`, and **no booking is created**.

### 2.0 Booking sequence (as implemented)

```mermaid
sequenceDiagram
    actor C as Customer (browser)
    participant R as React (5173)
    participant E as Express REST API (5000)
    participant A as tourism_app_db
    participant S as SOAP service (8000)
    participant P as tourism_partner_db
    C->>R: choose date + travellers
    R->>E: POST /api/availability/check (JSON + JWT)
    E->>A: SELECT package, partner_service_code
    E->>S: SOAP CheckAvailability (XML)
    S->>P: SELECT available_capacity
    S-->>E: CheckAvailabilityResponse (XML)
    E->>S: SOAP GetQuotation (XML)
    S->>P: SELECT price_per_person
    S-->>E: GetQuotationResponse (XML)
    E-->>R: { available, unitPrice, totalPrice, quoteReference } (JSON)
    C->>R: Confirm booking request
    R->>E: POST /api/bookings (JSON, no stored price from browser)
    E->>S: SOAP CheckAvailability + GetQuotation again
    S-->>E: fresh answers
    E->>A: BEGIN; INSERT booking (PENDING, SOAP prices); COMMIT
    E-->>R: 201 { bookingReference, status: PENDING }
    Note over E,S: SOAP down or timeout -> 503 SOAP_SERVICE_UNAVAILABLE, nothing inserted
```

### 2.0.1 Frontend structure (Phase 4)

`frontend/src/`: `services/api.js` (only place that calls the API), `context/AuthContext.jsx` (signed-in user, token in `sessionStorage`), `hooks/useApi.js`, `components/` (cards, feedback, form field, confirm dialog, protected route, placeholder image), `layouts/` (main + admin), `pages/` (public, customer, `admin/`).

### 2.1 Express backend code map (Phase 3)

A request flows: `routes/index.js` → middleware (`auth.js`) → controller → validator → service → repository (SQL) or `soapClient.js` (SOAP). Errors are thrown as `AppError` and turned into JSON by `middleware/errorHandler.js`.

| File / folder (`backend/src/`) | Responsibility |
|---|---|
| `server.js`, `app.js` | Start-up checks; Express app, CORS (`FRONTEND_ORIGIN` only), JSON body, routes, 404 + error handler |
| `config/env.js`, `config/db.js` | Settings from `backend/.env`; MySQL pool for `tourism_app_db` only |
| `routes/index.js` | Every endpoint with its access rule, in one file |
| `middleware/auth.js` | JWT sign/verify, `requireAuth`, `requireRole`, `optionalAuth` |
| `middleware/errorHandler.js` | Consistent `{ success:false, error:{code,message} }`, no internals |
| `controllers/*.js` | Read the request, call validators/services, send JSON |
| `validators/*.js` | Input rules; collect all field errors into one `VALIDATION_ERROR` |
| `services/soapClient.js` | **SOAP client** built from the WSDL; timeouts; response checks; fault → REST mapping |
| `services/availabilityService.js` | Package lookup → SOAP CheckAvailability → GetQuotation |
| `services/bookingService.js` | SOAP re-check → transaction insert; status transition table |
| `repositories/*.js` | The only SQL in the backend (parameterized) |
| `utils/money.js` | Money in whole cents (no floating-point errors) |

## 3. Environment findings (Phase 0, 2026-12-02)

- Node v24.22.3 LTS, npm 11.19.1, Git 2.44.0.
- XAMPP at `C:\xampp` bundles **MySQL Community Server 8.4.13**, not MariaDB. SQL scripts will stick to syntax that works on both MySQL 8 and MariaDB 10.x, so teammates on MariaDB-based XAMPP can still run them.
- The database root account has **no password** (XAMPP default). Fine for local development; the app should use its own limited DB users (see open question 2).
- Ports 5000, 5173 and 8000 are free; 3306 is in use by XAMPP MySQL.
- On this machine `netstat` / `Get-NetTCPConnection` do not show the MySQL listener to a normal user. Port checks therefore use a real TCP connection attempt.
- Other, unrelated databases (`smenova_*`) exist on the same server. This project must never touch them.
- TCP connections from `127.0.0.1` are seen as `localhost`, and the server does **not** listen on IPv6 `::1`. The `.env` files therefore use `127.0.0.1`, and DB users are created as `@'localhost'`.
- **Phase 1:** MySQL 8.4 logs users in with `caching_sha2_password`. Over a non-TLS connection, `mysql2` 3.26 refuses to fetch the server's RSA key by default (error `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`). Both `db.js` files set `allowPublicKeyRetrieval` **only when the DB host is this machine**, where there is no network path to attack. Root's CLI login hid this at first because its login was already cached.

## 4. Open questions / ambiguities

| # | Question | Proposed default | Decide in |
|---|---|---|---|
| 1 | MySQL 8.4 instead of MariaDB | **Approved:** keep MySQL 8.4; write portable SQL | Done (Phase 1) |
| 2 | DB accounts | **Approved and implemented:** `tourism_app_user` (read/write on app DB only), `tourism_partner_user` (read-only on partner DB only) | Done (Phase 1) |
| 3 | Authentication method | **Approved and implemented:** JWT (HS256, 2 h) in `Authorization: Bearer` header; bcrypt password hashes; admin created by `npm run seed:admin` | Done (Phase 3) |
| 4 | SOAP library | **Done:** `soap` 1.14.2 on Express 5, after a compatibility test (see `soap-documentation.md` §2) | Done (Phase 2) |
| 5 | WSDL URL | **Done:** `http://localhost:8000/partner?wsdl`, endpoint `http://localhost:8000/partner` | Done (Phase 2) |
| 6 | Booking status rules | **Approved and implemented:** `database-design.md` section 6 | Done (Phase 3) |
| 7 | GitHub repository | URL and owner not provided yet; put it in `team-tools/team.cfg` | Student (Phase 7) |
| 8 | Project folder location | **Done:** moved to `D:\IS7108-Web project` | Done (Phase 1) |
| 9 | Demo date | Not recorded | Student |

## 5. Phase checklist

- [x] Phase 0 – Environment inspection and initialization
- [x] Phase 1 – Database implementation
- [x] Phase 2 – Independent SOAP service
- [x] Phase 3 – Express REST backend
- [x] Phase 4 – React frontend
- [x] Phase 5 – Complete integration
- [x] Phase 6 – Testing and security
- [ ] Phase 7 – Group collaboration and integration (tools and assignments prepared; the members' own work, reviews and merges are still to happen)
- [x] Phase 8 – Final documentation and presentation (documents done; rehearsal, member names and real photos still to do)
