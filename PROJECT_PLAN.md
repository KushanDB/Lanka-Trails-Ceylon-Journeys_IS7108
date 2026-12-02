# Sri Lanka Tourism & Travel Booking Platform
## Master Project Development Guide

**Course:** IS 7108 – Web Service Technology
**Institution:** Sabaragamuwa University of Sri Lanka – Faculty of Computing
**Project type:** Group assignment (12 members)
**Environment:** Windows
**Approach:** AI-assisted development with Claude (Claude Desktop / Claude Code VS Code extension)
**File:** `PROJECT_PLAN.md`

---

# 0. Current Status (update after every phase)

| Item | Value |
|---|---|
| Current phase | Phases 4–8 implemented in one approved run (student asked on 2026-12-02 to do all remaining phases). Phase 7 is **prepared only**: it needs the real team. |
| Completed phases | Phases 0–6 and 8 (documents) on 2026-12-02. Phase 7: tools + assignments ready; member work, reviews and merges not started |
| Next action | Student: create the GitHub repo, set `REPO_URL` in `team-tools/team.cfg`, fill member names in `docs/team-assignments.md` + `team-tools/members/*.cfg`, commit the baseline, distribute. Add real photos (`frontend/public/images/README.md`), record the demo date, rehearse with `docs/presentation-guide.md` |
| Known blockers | None technical. Phase 7 needs the GitHub URL and member names. Scripts not yet tested on a MariaDB-based XAMPP |
| Deadline / demo date | _TO BE FILLED BY STUDENT_ |
| Node.js version | v24.22.3 (LTS), npm 11.19.1, Git 2.44.0 |
| MariaDB version | Not MariaDB: XAMPP bundles **MySQL Community Server 8.4.13** (approved 2026-12-02; SQL kept portable to MariaDB). `mysql2` 3.26.0 |
| Selected SOAP library | `soap` (node-soap) 1.14.2, hosted on Express 5. WSDL: `http://localhost:8000/partner?wsdl` |
| Authentication approach | JWT (HS256, `jsonwebtoken` 9.0.3, 2 h) in `Authorization: Bearer` header; bcrypt hashes (`bcryptjs` 3.0.3, cost 10); admin via `npm run seed:admin` |
| Booking status rules | Approved: `docs/database-design.md` §6 |
| Backend | Express 5.3.0 + `soap` 1.14.2 client, API `http://localhost:5000/api`, 59 automated tests |
| Frontend | React 19.3 + React Router 7.18 + Vite 8.4 + Tailwind 4.3, `http://localhost:5173`; 16 browser tests (Edge via `playwright-core` 1.65) |

**Rule:** Claude must update this table at the end of every phase, and must not start the next phase until the student approves.

---

# 1. Instructions to the Development Agent (Claude)

You are the lead development assistant for this project. Build a functional, maintainable and demonstrable tourism and travel booking web application by following this document.

This document is the primary source of truth. Do not silently change the agreed architecture, technologies, scope, database approach, API contracts or collaboration strategy. If a requirement is impractical, explain the problem and propose the smallest reasonable change **before** implementing it.

## 1.1 Mandatory development rules

1. Build working functionality, not just static UI screens.
2. Every visible button and form must perform its advertised operation or be clearly disabled.
3. The React frontend must communicate with the Express REST API.
4. The Express backend must communicate with the independently running SOAP service for availability and quotation operations.
5. Implement genuine SOAP using SOAP XML messages and a WSDL contract. Never simulate SOAP with an ordinary REST endpoint.
6. Use MariaDB/MySQL through the existing XAMPP installation. Do not introduce SQL Server.
7. Use `mysql2` for database connectivity.
8. Use parameterized SQL queries.
9. Validate inputs on the backend, enforce authorization, and handle errors consistently.
10. Never commit passwords, API keys, database credentials, auth secrets or personal access tokens.
11. Do not claim a feature or test works unless it has been implemented **and** verified by running it.
12. Keep code understandable to undergraduate developers.
13. Avoid unnecessary dependencies and complicated architectural patterns.
14. Never overwrite or discard existing project files without inspecting them first.
15. Do not fabricate Git contributions, modify Git author identities or create artificial commits.

## 1.2 Development approach: one phase at a time

Do not generate the whole application in one operation.

**Complete one phase, report, and wait for the student's approval before starting the next phase.**

Process:

1. Inspect the environment, project directory and Git repository.
2. Identify installed software and missing prerequisites.
3. Prepare architecture and database design.
4. Implement in controlled phases (Section 14).
5. Test each phase before reporting it done.
6. Keep documentation synchronized with the implementation.

At the end of each phase report:

- Files created or modified.
- Commands executed.
- Functionality implemented.
- Tests performed and their **actual** results.
- Known problems or limitations.
- Recommended next step.

Then update Section 0 (Current Status) and the change log (Section 20.2).

## 1.3 Priorities if time runs short

Core (must work, in this order): database → SOAP service + WSDL → Express REST + SOAP client → booking workflow → React UI for the main workflow.

Optional (do only after the core works): booking status history table, customer profile page, advanced filtering and sorting, separate `tourism_partner_db` hosted on a different server, extra admin statistics, Playwright/frontend automated tests.

Do not spend effort on optional items before the core REST + SOAP flow is demonstrably working.

---

# 2. Project Overview

## 2.1 Concept

A web-based tourism platform where tourists explore selected Sri Lankan destinations, browse tour packages, check availability, receive quotations and make bookings.

**Tourist / Customer:** register and sign in, browse destinations, search packages, view package details and itineraries, check availability for a date, receive quotations, make bookings, view booking history, cancel bookings where permitted.

**Administrator:** sign in securely, manage destinations and tour packages, view customer bookings, update booking statuses, view basic dashboard statistics.

An independent simulated travel-service provider is implemented as a **SOAP service**. The Express backend acts as a SOAP client and calls it for availability and quotations.

## 2.2 Problem addressed

Tourists may need several websites to discover destinations and packages. This platform centralizes exploration of selected Sri Lankan destinations, packages and a simple booking workflow.

## 2.3 Objectives

1. A functional, responsive tourism booking website.
2. RESTful web services with Node.js and Express.
3. An independent SOAP-based travel partner service.
4. Actual REST-to-SOAP integration.
5. JSON for REST, XML for SOAP.
6. A WSDL service contract.
7. Data stored in MariaDB.
8. Authentication, authorization, validation and error handling.
9. A working end-to-end demonstration for the Web Service Technology assignment.

## 2.4 Academic focus (most important)

The most important technical component is integrating two web-service styles. Required flow:

**React → Express REST API → SOAP Client → Independent SOAP Server → MariaDB**

Express must actually send SOAP requests and process SOAP XML responses. A SOAP server that runs but is never invoked by the main application does **not** satisfy the assignment.

## 2.5 Assignment demonstration requirements (from the official guidelines)

The live demo must:

- Show the working website and its main functions.
- Identify the web service technology used and why it was chosen.
- Show the source code where the web service is implemented/consumed.
- Explain the code that sends requests and receives/processes responses.
- Explain the data formats (JSON / XML).
- Explain HTTP methods, SOAP operations and WSDL elements used.
- Show an **actual** request/response during the presentation.
- A demo that only shows the UI is **not** sufficient.
- Every member must be able to explain their own part and the overall design.
- External libraries, APIs and datasets used must be acknowledged. Do not copy an existing project.

Plan the code and documentation so these demo points are easy to show.

---

# 3. Project Scope

## 3.1 Included features

**Customer:** registration, login/logout, destination browsing/search/filter/detail pages, package browsing/search/filter/detail pages with itinerary, date and traveller-count selection, availability check (SOAP), quotation (SOAP), booking creation, booking history and detail, cancellation by rule.

**Administrator:** secure login, dashboard statistics, destination create/edit/activate/deactivate, package create/edit/activate/deactivate with pricing and capacity, booking management (search, filter, status update).

**Web service:** Express REST API with JSON, independent SOAP service with XML, WSDL, Express SOAP client, `CheckAvailability` and `GetQuotation` operations, SOAP fault handling, upstream failure handling.

## 3.2 Excluded features

Real payment gateway, airline tickets, live hotel integrations, GPS tracking, route optimization, drag-and-drop itinerary builder, loyalty systems, multi-vendor marketplace, mobile apps, production cloud deployment, real third-party tourism APIs.

Use sample data and a simulated partner service, and clearly label simulated information in the app and documentation.

## 3.3 Main workflow priority

**Register / Login → Browse Destination → Select Package → Select Date and Travellers → Check Availability → Retrieve Quotation → Create Booking → View Booking**

Complete this workflow before adding anything else.

---

# 4. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React.js + Vite | UI and tooling |
| Styling | Tailwind CSS | Responsive styling |
| Backend | Node.js + Express.js | Main REST API |
| Database | MariaDB / MySQL (XAMPP) | Persistent data |
| DB administration | phpMyAdmin | Inspection |
| DB driver | `mysql2` | Node.js connectivity |
| SOAP provider | Independent Node.js SOAP server | Partner service |
| REST format | JSON | Frontend/backend |
| SOAP format | XML | SOAP messages |
| SOAP contract | WSDL | Service description |
| API testing | Postman | REST and SOAP tests |
| Version control | Git + GitHub | Collaboration |
| Development assistant | Claude | AI-assisted development |

## 4.1 Database decision

Use the existing XAMPP installation. XAMPP usually bundles MariaDB (the control panel may call it "MySQL"). Verify the actual version, connect with `mysql2`, and use phpMyAdmin for inspection. Apache/PHP are not needed to run the app. Do not install SQL Server.

## 4.2 Runtime decisions

Before implementing, check Node.js, npm, Git, XAMPP/MariaDB versions and port availability. Prefer a supported Node.js LTS release and maintained compatible dependency versions. Record actual versions in the README. Install no unnecessary global npm packages.

## 4.3 SOAP library selection

Choose the SOAP library after a small compatibility test. It must support: an independent SOAP server, exposed operations, serving/generating WSDL, SOAP XML requests/responses, SOAP faults, and use as a SOAP client from Express. `soap` / `node-soap` is a candidate. Verify it can implement the required WSDL and operations before building the full service.

---

# 5. System Architecture

## 5.1 High-level architecture

```text
              TOURIST / ADMIN
                     |
                     v
        REACT + TAILWIND FRONTEND
                     |
               REST / JSON
                     |
                     v
        NODE.JS + EXPRESS BACKEND
                     |
       +-------------+-------------+
       |             |             |
       v             v             v
   AUTH/API       BOOKING       SOAP CLIENT
       |           LOGIC            |
       |                            | SOAP/XML
       v                            v
 TOURISM_APP_DB          INDEPENDENT SOAP SERVER
                                    |
                                    v
                           TOURISM_PARTNER_DB
                         (partner inventory and rates)
```

Both schemas may live on the same local XAMPP MariaDB server, but the Express backend and SOAP service must have separate responsibilities, separate configuration and separate connection pools.

## 5.2 React frontend responsibilities

Display customer/admin interfaces, collect input, call Express via REST/JSON, show loading/success/validation/error states, show destinations, packages, availability, quotations and bookings.

The frontend must **not**: connect to MariaDB, connect to the SOAP server, decide booking validity, calculate authoritative prices, or bypass backend authorization.

## 5.3 Express backend responsibilities

REST endpoints, authentication, authorization, request validation, business rules, reading/writing `tourism_app_db`, SOAP communication, converting SOAP responses into JSON, handling SOAP faults and timeouts, creating bookings, enforcing booking ownership.

## 5.4 Independent SOAP server responsibilities

Run as a separate Node.js process with its own startup command, endpoint, `package.json` and configuration. Expose a WSDL. Implement availability and quotation operations by reading `tourism_partner_db`. Return genuine SOAP XML responses and SOAP faults for invalid requests/service errors.

It must **not** create or update application bookings, and must **not** access the Express application's booking tables.

## 5.5 Database separation

| Database | Responsibility |
|---|---|
| `tourism_app_db` | Main application data |
| `tourism_partner_db` | Simulated partner inventory and rates |

Express accesses only `tourism_app_db`. The SOAP server accesses only `tourism_partner_db`. Express must **not** query partner inventory/rates directly; it gets that data through SOAP.

## 5.6 Suggested local ports

| Service | Default |
|---|---|
| React/Vite | `http://localhost:5173` |
| Express REST | `http://localhost:5000` |
| SOAP service | `http://localhost:8000` |
| MariaDB | `localhost:3306` |
| phpMyAdmin | `http://localhost/phpmyadmin` |

Check for port conflicts first. Document the real SOAP endpoint and WSDL URL after testing the library; do not assume a WSDL route.

## 5.7 Main service interaction sequence

1. Customer selects a package, travel date and traveller count.
2. React sends a JSON request to Express.
3. Express authenticates the customer and validates input.
4. Express reads the package and its partner service code from `tourism_app_db`.
5. Express builds a SOAP request and sends it to the SOAP server.
6. SOAP server validates the request, checks partner inventory and rates, and returns a SOAP XML response.
7. Express processes and validates the response and returns JSON to React.
8. React shows availability and quotation.
9. When the customer proceeds, Express **rechecks** availability and quotation.
10. Express creates the booking in `tourism_app_db`.
11. React shows the booking reference and status.

Never trust a price or availability value supplied by the browser.

## 5.8 SOAP failure behaviour

If the SOAP server is unavailable: Express returns a controlled error, React shows a useful message, **no booking is created from fabricated availability**, server logs have useful diagnostics, and no stack traces, credentials or internal paths reach the customer.

---

# 6. Functional Requirements and Workflows

## 6.1 Registration and authentication

Registration fields: full name, email, password, password confirmation (frontend validation).

Backend: validate required fields and email format, reject duplicate emails, hash passwords, create the customer account.

Login: verify credentials, establish an authenticated session or token (approach chosen in Phase 3 and recorded in Section 0), protect customer and admin routes, ensure customers cannot access other customers' bookings or admin functions.

Create the initial administrator with a controlled seed script. No public admin registration. No plain-text passwords.

## 6.2 Destinations

Fields: ID, name, slug, district/region, short description, detailed description, image URL/local reference, optional highlights, active status, timestamps.

Use a small curated set: **Ella, Sigiriya, Kandy, Galle, Mirissa, Nuwara Eliya**, with accurate descriptions.

## 6.3 Tour packages

Fields: ID, unique package code, name, description, destination(s), duration in days, base price per traveller, currency (LKR), maximum group size, itinerary, included services, excluded services, image reference, partner service code, active status.

`partner_service_code` links a package to the simulated partner service. Use LKR consistently.

## 6.4 Availability checking

Customer input: package ID, travel date, traveller count.

Express validates: authentication, package exists and is active, valid travel date not in the past, positive integer traveller count within package limit, partner service code exists.

SOAP service validates: service code, travel date, traveller count, partner inventory, available capacity, applicable rate.

Return whether the package is available. **No hardcoded availability responses.**

## 6.5 Quotation

```text
Total Price = Price Per Traveller × Number of Travellers
```

Example: LKR 25,000 × 2 travellers = LKR 50,000.

The SOAP service provides the rate. Express validates the returned price and returns the final JSON quotation. Use DECIMAL types for money. If seasonal pricing or fees are added, document and test the rule.

## 6.6 Booking creation

1. Customer requests availability; SOAP returns availability and quotation.
2. Customer reviews the quotation and proceeds.
3. Express rechecks availability and price.
4. Express creates the booking in a **database transaction**.
5. A unique booking reference is generated; status is `PENDING`.
6. Admin can confirm or reject.

Store: booking reference, customer ID, package ID, travel date, traveller count, quoted unit price, quoted total, currency, status, creation timestamp. Quoted prices are stored so later package price changes don't alter history.

**Important:** the SOAP service only provides availability and quotations. Unless a reservation operation is actually implemented, do not claim the partner confirmed a reservation. A `PENDING` application booking is not a confirmed partner reservation.

## 6.7 Cancellation

- Customers may cancel their own bookings while status is `PENDING`.
- Admins update permitted statuses; invalid transitions are rejected.
- Cancelled records are never deleted; store cancellation timestamp and optional reason.

---

# 7. Database Design

The final ER diagram and SQL scripts must match the implemented schema.

## 7.1 `tourism_app_db`

**`users`**: `id`, `full_name`, `email` (unique), `password_hash`, `role` (CUSTOMER/ADMIN), `is_active`, `created_at`, `updated_at`.

**`destinations`**: `id`, `name`, `slug` (unique), `district`, `short_description`, `description`, `image_url`, `is_active`, `created_at`, `updated_at`.

**`packages`**: `id`, `package_code` (unique), `name`, `description`, `duration_days`, `base_price` (DECIMAL), `currency`, `max_travellers`, `itinerary`, `included_items`, `excluded_items`, `image_url`, `partner_service_code`, `is_active`, `created_at`, `updated_at`.

**`package_destinations`** (junction): `package_id`, `destination_id`; composite primary key or unique constraint.

**`bookings`**: `id`, `booking_reference` (unique), `user_id`, `package_id`, `travel_date`, `traveller_count`, `unit_price`, `total_price`, `currency`, `status`, `customer_notes`, `cancellation_reason`, `created_at`, `updated_at`.

**`booking_status_history`** *(optional, recommended)*: `id`, `booking_id`, `old_status`, `new_status`, `changed_by`, `note`, `created_at`.

## 7.2 `tourism_partner_db`

**`partner_inventory`**: `id`, `service_code`, `service_name`, `travel_date`, `available_capacity`, `is_active`, `created_at`, `updated_at`; unique on service code + date.

**`partner_rates`**: `id`, `service_code`, `valid_from`, `valid_to`, `price_per_person` (DECIMAL), `currency`, `is_active`.

The SOAP service owns these tables. Express must not query them.

## 7.3 Database files

```text
database/
├── app-schema.sql
├── app-seed.sql
├── partner-schema.sql
└── partner-seed.sql
```

Use primary keys, foreign keys, unique constraints, suitable indexes, DECIMAL for money, transactions for bookings and parameterized SQL. Provide setup instructions and sample data. No destructive reset commands in normal startup scripts. Update the ER diagram on every approved schema change.

---

# 8. REST API Specification

Base URL: `http://localhost:5000/api` (JSON only).

## 8.1 Authentication

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/auth/register` | Register customer | Public |
| POST | `/auth/login` | Sign in | Public |
| POST | `/auth/logout` | Sign out | Authenticated |
| GET | `/auth/me` | Current user | Authenticated |

Logout must match the chosen authentication approach.

## 8.2 Destinations

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/destinations` | List/search | Public |
| GET | `/destinations/:id` | Details | Public |
| POST | `/destinations` | Create | Admin |
| PUT | `/destinations/:id` | Update | Admin |
| PATCH | `/destinations/:id/status` | Activate/deactivate | Admin |

## 8.3 Packages

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/packages` | List/search/filter | Public |
| GET | `/packages/:id` | Details | Public |
| POST | `/packages` | Create | Admin |
| PUT | `/packages/:id` | Update | Admin |
| PATCH | `/packages/:id/status` | Activate/deactivate | Admin |

## 8.4 Availability

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/availability/check` | Availability + quotation via SOAP | Authenticated |

Example request:

```json
{
  "packageId": 3,
  "travelDate": "2027-02-15",
  "travellerCount": 2
}
```

Illustrative response (never hardcode the values; the quote reference must come from the running service):

```json
{
  "success": true,
  "data": {
    "available": true,
    "packageId": 3,
    "travelDate": "2027-02-15",
    "travellerCount": 2,
    "unitPrice": 25000.00,
    "totalPrice": 50000.00,
    "currency": "LKR",
    "quoteReference": "Q-EXAMPLE"
  }
}
```

## 8.5 Bookings

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/bookings` | Create after rechecking availability | Customer |
| GET | `/bookings/my` | Current customer's bookings | Customer |
| GET | `/bookings/:id` | Details | Owner/Admin |
| PATCH | `/bookings/:id/cancel` | Request cancellation | Eligible owner |
| GET | `/admin/bookings` | List/filter | Admin |
| PATCH | `/admin/bookings/:id/status` | Update status | Admin |

## 8.6 Admin dashboard

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/admin/dashboard` | Basic statistics | Admin |

## 8.7 HTTP status conventions

200 success, 201 created, 400 invalid request, 401 authentication required, 403 permission denied, 404 not found, 409 conflict, 422 validation failure (if consistently used), 500 unexpected error, 502/503 SOAP/upstream failure.

Error format:

```json
{
  "success": false,
  "error": {
    "code": "SOAP_SERVICE_UNAVAILABLE",
    "message": "Availability cannot be checked right now."
  }
}
```

Never expose SQL errors, stack traces, credentials or internal paths.

---

# 9. Independent SOAP Service Specification

## 9.1 Purpose

A separate Node.js SOAP service simulating an external travel provider, consumed by Express as a SOAP client. This separation is a mandatory requirement.

## 9.2 Operations

**`CheckAvailability`**: input `serviceCode`, `travelDate`, `travellerCount`; output `available`, `availableCapacity`, `serviceCode`, `travelDate`, `message`.

**`GetQuotation`**: input `serviceCode`, `travelDate`, `travellerCount`; output `quoteReference`, `unitPrice`, `totalPrice`, `currency`, `validUntil` (or another documented validity indicator).

Keep the operations separate; it makes the service easier to explain in the demo. If the library forces a different structure, document why and get approval before changing the contract.

## 9.3 WSDL requirements

A real WSDL describing the actual running service: service name, endpoint, operations, input/output parameters, XML types, SOAP binding, messages. It must be reachable at the documented URL, be consumable by the Express SOAP client, match the implementation, and stay synchronized with the documentation.

## 9.4 SOAP communication

Use real SOAP XML envelopes. Capture real request and response examples from the running service and use them in the final documentation. Implement SOAP faults for: unknown service code, invalid date, invalid traveller count, missing rate, invalid request, internal errors.

## 9.5 Independent execution

Separate process, port, `package.json`, startup command, environment config, connection to `tourism_partner_db`, WSDL and operation tests. Stopping the SOAP server must not stop Express; availability/quotation requests should fail safely.

## 9.6 Genuine REST-to-SOAP integration

Express must: read the partner service code from the main DB, build the SOAP request, send it to the SOAP server, receive and process the XML response, validate the returned values, and convert the result to JSON.

The Postman collection must include: direct SOAP availability request, direct SOAP quotation request, REST availability request that invokes SOAP, and a SOAP failure test with the SOAP process stopped.

---

# 10. Frontend Requirements

## 10.1 Design direction

A polished, modern Sri Lankan tourism website: destination imagery, travel-oriented design, consistent typography, clear navigation, attractive package cards, readable and responsive layouts, consistent buttons and forms. It should not look like a generic admin template. Use Tailwind consistently and build reusable React components.

## 10.2 Pages

**Public:** home, destination list, destination detail, package list, package detail, registration, login.

**Customer:** availability and quotation form, booking review/confirmation, my bookings, booking detail, profile (if time permits).

**Admin:** dashboard, destination management, create/edit destination, package management, create/edit package, booking management and status updates.

## 10.3 UI behaviour

Every page: loading states, useful validation errors, success/failure notifications, empty states, working navigation, forms submitted to real REST endpoints, confirmation for consequential actions, handling of an unavailable backend, protected admin pages. Frontend restrictions never replace backend authorization.

## 10.4 Images and content

Use locally managed assets or stable, permitted image sources. If you cannot reliably obtain real photos, use clearly named local placeholder images in `frontend/src/assets/` and tell the student which real images to drop in. Never use broken URLs, unrelated random images or misleading content. Keep sample package information and prices consistent.

---

# 11. Suggested Project Structure

```text
sri-lanka-tourism-platform/
├── frontend/
│   ├── src/ (assets, components, layouts, pages, services, hooks, context, utils)
│   └── package.json
├── backend/
│   ├── src/ (config, controllers, middleware, routes, services/soapClient,
│   │         repositories, validators, utils, app.js)
│   └── package.json
├── soap-service/
│   ├── src/ (config, operations, repositories, server.js)
│   ├── wsdl/
│   └── package.json
├── database/
├── docs/
│   ├── architecture.md
│   ├── database-design.md
│   ├── api-documentation.md
│   ├── soap-documentation.md
│   ├── testing-documentation.md
│   ├── contribution-guide.md
│   └── presentation-guide.md
├── tests/
├── postman/tourism-platform.postman_collection.json
├── scripts/ (check-environment.bat, setup.bat, start-all.bat,
│             start-frontend.bat, start-backend.bat, start-soap.bat)
├── team-tools/          (created in Phase 7)
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── CLAUDE.md
└── PROJECT_PLAN.md
```

The structure can be refined, but frontend, REST backend, SOAP provider and database scripts must stay clearly separated.

---

# 12. Development Environment and Setup

## 12.1 Primary machine

Windows 10/11, XAMPP with MariaDB, Node.js LTS, npm, Git for Windows, Claude Desktop or VS Code with the Claude extension, Postman, VS Code. Develop and test the baseline here before distributing it.

## 12.2 Other members' machines

Git, a GitHub account, repository access, and the tools needed for their task. Members who run the whole app need Node.js and a database too. A ZIP file does not install software or configure the database.

## 12.3 Environment configuration

Separate env files for backend and SOAP service. Example keys (placeholders only):

```env
# backend/.env
PORT=5000
NODE_ENV=development
APP_DB_HOST=localhost
APP_DB_PORT=3306
APP_DB_USER=your_local_user
APP_DB_PASSWORD=your_local_password
APP_DB_NAME=tourism_app_db
AUTH_SECRET=replace_with_a_long_random_secret
SOAP_SERVICE_URL=http://localhost:8000
```

```env
# soap-service/.env
SOAP_PORT=8000
PARTNER_DB_HOST=localhost
PARTNER_DB_PORT=3306
PARTNER_DB_USER=your_local_user
PARTNER_DB_PASSWORD=your_local_password
PARTNER_DB_NAME=tourism_partner_db
```

Provide `.env.example` files with placeholders. Never commit real `.env` files, and never ask the student to paste real passwords into chat.

## 12.4 Startup scripts

Windows BAT scripts that: check Node.js, npm and Git, check database connectivity, start the SOAP service, Express backend and React frontend (separate terminal windows), and report failures. Scripts must not silently install software, change system settings or expose credentials. The README must also give manual terminal commands.

---

# 13. Group Collaboration (summary only)

Twelve members will contribute through GitHub branches and pull requests after the baseline works. Details (responsibility table, branch names, helper BAT scripts, ZIP guidance, integrity rules) are in `docs/contribution-guide.md`.

**Ignore that file until Phase 7.** The key rule that always applies: never fabricate commits, change Git identities or commit on behalf of other members.

---

# 14. Development Phases and Acceptance Criteria

Remember: **one phase at a time; report and wait for approval.**

## Phase 0 – Environment inspection and initialization

Tasks: inspect the machine (Node, npm, Git, XAMPP, MariaDB, ports), inspect the project directory, create the structure, initialize Git if appropriate, create `.gitignore`, README and env examples.

Acceptance: versions documented, DB connectivity verified, structure established, no secrets tracked.

## Phase 1 – Database implementation

Tasks: create both databases and all tables, add keys/constraints/indexes, insert sample destinations, packages, partner inventory and rates, test connectivity.

Acceptance: both databases initialize from SQL scripts, seeds run, constraints work, backend and SOAP service can connect to their own schemas.

## Phase 2 – Independent SOAP service

Tasks: select and verify the SOAP library, implement the server, `CheckAvailability`, `GetQuotation`, DB connection, WSDL; test valid and invalid requests, insufficient capacity, missing rates, SOAP faults.

Acceptance: starts independently, WSDL reachable, operations match WSDL, real SOAP XML, faults handled.

## Phase 3 – Express REST backend

Tasks: Express setup, DB connection, authentication, authorization middleware, destination, package, availability, booking and admin endpoints, SOAP client, validation, central error handling.

Acceptance: endpoints work in Postman, auth works, availability actually invokes SOAP, bookings persist, SOAP failures return controlled errors.

## Phase 4 – React frontend

Tasks: React + Vite + Tailwind, reusable components, layouts, destination/package/auth pages, customer booking workflow, admin pages, connect to REST.

Acceptance: main customer workflow works in the UI, admin operations work, no inert buttons, responsive, loading and error states work.

## Phase 5 – Complete integration

Tasks: run all processes, verify React→REST, REST→SOAP, SOAP responses and persistence, test booking, cancellation, admin status updates, SOAP downtime and recovery.

Acceptance: full workflow works, SOAP request/response demonstrable, downtime creates no fake booking, app and partner data stay separate.

## Phase 6 – Testing and security

Tasks: unit, API integration, SOAP, database, authentication, authorization and booking-rule tests, frontend tests where practical, Postman collection, regression testing.

Acceptance: critical tests pass, results documented, no secrets exposed, limitations documented honestly.

## Phase 7 – Group collaboration and integration

Tasks: freeze baseline, assign 12 member tasks with acceptance criteria, prepare helper BAT files, distribute, review branches and PRs, resolve conflicts, regression test. (Use `docs/contribution-guide.md`.)

Acceptance: each member has a genuine contribution, changes are reviewable, `main` stays runnable, Git history reflects real work.

## Phase 8 – Final documentation and presentation

Tasks: finalize architecture and ER diagrams, document REST and SOAP, capture real SOAP XML, setup instructions, Postman collection, demo script (following the flow in Section 2.5), individual explanation notes.

Acceptance: another member can set up the app from the README, the demo uses the real application, demonstrated features match the code, all members can explain the architecture and their part.

---

# 15. Testing Strategy

## 15.1 Authentication

Valid registration, duplicate email, invalid email, missing password, weak password, valid login, invalid login, protected route without auth, customer attempting an admin operation, customer accessing another customer's booking.

## 15.2 Destinations and packages

List/search active destinations, missing destination, create valid/invalid, update, deactivate; list/search packages, missing package, create, update, deactivate; inactive packages cannot be booked.

## 15.3 SOAP

Valid availability, unknown service code, invalid date, zero and negative traveller count, sufficient and insufficient capacity, valid quotation, missing rate, invalid SOAP request, SOAP server unavailable.

## 15.4 Bookings

Valid booking, unauthenticated attempt, invalid date, invalid traveller count, missing/inactive package, insufficient capacity, SOAP unavailable, correct total, correct stored quotation, customers see only their own bookings, invalid status transition rejected, cancellation rules enforced.

## 15.5 End-to-end demo test

1. Start XAMPP MariaDB, SOAP service, Express backend, React frontend.
2. Sign in as a customer, browse a destination, open a package.
3. Select date and traveller count, request availability.
4. Show the REST JSON request, the SOAP XML request, the SOAP XML response.
5. Explain how Express processes the response; show the quotation.
6. Create a booking; show the reference and the stored MariaDB record.
7. Sign in as admin, update the booking status.
8. Demonstrate an error case (insufficient capacity or stopped SOAP server).

All demonstrations use actual running services and persisted records.

---

# 16. Documentation Deliverables

| File | Purpose |
|---|---|
| `README.md` | Overview, prerequisites, setup, startup |
| `PROJECT_PLAN.md` | This guide and approved changes |
| `docs/architecture.md` | Architecture and service interactions |
| `docs/database-design.md` | ER diagram, tables, relationships |
| `docs/api-documentation.md` | REST endpoints and JSON examples |
| `docs/soap-documentation.md` | SOAP operations, WSDL, XML examples |
| `docs/testing-documentation.md` | Test cases and actual results |
| `docs/contribution-guide.md` | Git workflow and responsibilities |
| `docs/presentation-guide.md` | Demo sequence and explanations |
| `postman/tourism-platform.postman_collection.json` | REST and SOAP requests |

Documentation must match the implementation. Never present example endpoints, sample data or XML as real test results.

---

# 17. Security and Quality Requirements

Hash passwords with a suitable algorithm; keep secrets in env variables and `.env` out of Git; validate all input on the server; parameterized SQL; role-based authorization and booking ownership checks; CORS limited to the frontend origin; no stack traces exposed; sensible SOAP timeouts; safe handling of unavailable services; avoid storing unnecessary personal data; DECIMAL for money; business logic in the backend; consistent API responses; tests for critical business rules; no unnecessary architecture or dependencies; keep the project understandable.

---

# 18. Definition of Done

*(Ticked items were verified by running them on 2026-12-02; see `docs/testing-documentation.md`.)*

- [x] React frontend, Express backend and SOAP service all start successfully
- [x] Both databases initialize from SQL scripts
- [x] Customer registration and login work
- [x] Destination browsing and management work
- [x] Package browsing and management work
- [x] Availability checking and quotation invoke the actual SOAP service
- [x] WSDL describes the actual SOAP operations
- [x] Booking creation works and persists correctly
- [x] Customer booking history works
- [x] Admin booking management works; status transitions validated
- [x] Cancellation rules work
- [x] Input validation, authentication and authorization work
- [x] SOAP failure is handled safely
- [x] Postman collection has working requests
- [x] Setup documentation is accurate; testing documentation has actual results (setup tested on the primary machine only)
- [x] No critical secrets committed (nothing is committed yet; secret scan of all files git can see: 0 hits)
- [ ] Group members have genuine contributions
- [ ] Complete demo rehearsed; all members can explain the system and their part

---

# 19. How Claude Should Begin

Do not generate the whole application. Start with:

1. **Inspect the environment:** Windows version, Node, npm, Git, XAMPP, MariaDB version, available ports.
2. **Inspect the workspace:** does the project folder exist, is there existing work, is Git initialized, is a remote configured? Never overwrite existing work.
3. **Summarize your understanding** of: architecture, frontend/backend/SOAP responsibilities, database separation, customer and admin workflows.
4. **List technical ambiguities** to verify: MariaDB version, authentication method, SOAP library compatibility, WSDL endpoint, final constraints, booking status policy, GitHub repository.
5. **Prepare initial documentation:** structure, architecture notes, initial database design and ER diagram, setup plan, phase checklist.
6. **Stop and report.** Begin Phase 1 only after the student approves.

At every stage: explain what you are implementing, show changed files, run commands, report actual test results, flag unresolved issues, and never claim unfinished functionality is complete.

---

# 20. Project Decisions and Change Log

## 20.1 Baseline decisions

| Area | Decision |
|---|---|
| Project | Sri Lanka Tourism & Travel Booking Platform |
| Course | IS 7108 – Web Service Technology |
| Team | 12 members |
| Frontend | React + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Database | MariaDB/MySQL via XAMPP, `mysql2`, phpMyAdmin |
| Main API | REST + JSON |
| Partner service | Independent SOAP service (XML + WSDL) |
| Databases | `tourism_app_db`, `tourism_partner_db` |
| Version control | Git + GitHub, branches and pull requests |
| API testing | Postman |
| Dev machine | One primary Windows machine |
| Dev assistant | Claude |

## 20.2 To be finalized during implementation

GitHub repository URL, member names and GitHub usernames, member file assignments, admin seed account, final package list and prices, exact dependency versions, authentication details, final SOAP library, exact WSDL endpoint, final booking status transition rules.

## 20.3 Change log

| Date | Change | Reason | Affected sections |
|---|---|---|---|
| Initial baseline | React, Express, XAMPP MariaDB and independent SOAP architecture | Project planning | Entire document |
| 2026-12-02 | Retargeted from Codex to Claude; added Current Status, phase-gate rule, priorities, assignment demo requirements; moved collaboration details to `docs/contribution-guide.md`; added `CLAUDE.md` | Prepare guide for Claude Desktop / VS Code extension | 0, 1, 2.5, 4, 10.4, 13, 19 |
| 2026-12-02 | Phase 0 done: environment inspected; folder structure, `.gitignore`, README, per-service `.env.example`, `scripts/check-environment.bat`, draft `docs/architecture.md` and `docs/database-design.md` created; `contribution-guide.md` moved into `docs/`; `git init` (no commits). Found MySQL 8.4.13 instead of MariaDB, so SQL will be kept portable to both. Env examples are per service (`backend/`, `soap-service/`) rather than one root `.env.example`, matching §12.3. | Phase 0 | 0, 4.1, 11 |
| 2026-12-02 | Phase 1 done. Student approved MySQL 8.4 (portable SQL) and two limited DB users. Project moved from `Downloads\files` to `D:\IS7108-Web project`. Added `database/` schema+seed scripts (re-runnable, nothing dropped), `scripts/setup-database.bat` (reads DB user passwords from each service's `.env`), `tests/database/constraint-tests.sql`, minimal `backend/` and `soap-service/` `package.json` + `src/config/db.js` + `npm run db:test`. Schema additions: `destinations.highlights`, `bookings.cancelled_at`, unique (`service_code`,`valid_from`) on `partner_rates`; `booking_status_history` deferred (optional). Admin seed deferred to Phase 3 (needs password hashing). `mysql2` uses `allowPublicKeyRetrieval` only for a local DB host (MySQL 8.4 `caching_sha2_password`). | Phase 1 | 0, 7, 12.3 |
| 2026-12-02 | Phase 2 done. Chose `soap` 1.14.2 after a compatibility test; SOAP service hosted on Express 5 so a request guard (strict `sax` XML parse) can reject malformed/non-SOAP requests before node-soap (node-soap otherwise returned stack traces with file paths). Hand-written WSDL (document/literal, SOAP 1.1, namespace `urn:is7108:tourism-partner`) with `CheckAvailability`, `GetQuotation` and a typed `PartnerFault`; faults use HTTP 500. Outputs add echoed `serviceCode`/`travelDate`/`travellerCount` to the §9.2 fields; `validUntil` = issue time + 15 min. Quotes are not stored (read-only partner DB user). Node minimum raised to 20.19 (required by `soap`). Backend `.env` key `SOAP_SERVICE_URL` replaced by `SOAP_WSDL_URL`. Added `scripts/start-soap.bat`, 35 automated tests, sample XML requests, Postman SOAP folder, `docs/soap-documentation.md` with real captured XML. | Phase 2 | 0, 9, 12.3 |
| 2026-12-02 | Phase 3 done. Student approved JWT Bearer auth, the booking status rules in `database-design.md` §6, and a controlled admin seed (`npm run seed:admin`, password read from or generated into `backend/.env` only). Express 5 REST API with every endpoint of §8 plus `GET /api/health`; SOAP client built from the WSDL (`backend/src/services/soapClient.js`) with WSDL + call timeouts (`SOAP_TIMEOUT_MS`), response checks (echoed values, capacity, total = unit × travellers in cents, LKR) and fault mapping (down/timeout → 503 `SOAP_SERVICE_UNAVAILABLE`; `RATE_NOT_FOUND` → 409; invalid date/count → 400; other faults/bad responses → 502 `PARTNER_SERVICE_ERROR`). Bookings re-check availability and price via SOAP, then insert `PENDING` in a transaction. Additions beyond the plan: optional `expectedTotalPrice` on `POST /bookings` (only compared, 409 `PRICE_CHANGED`), `SOAP_LOG_XML` on the backend, 400 `VALIDATION_ERROR` with field `details`. Validation errors use 400 (422 not used). New `.env` keys `JWT_EXPIRES_IN`, `SOAP_LOG_XML`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`. Added `scripts/start-backend.bat`, 55 backend tests (`node:test`, real SOAP child process), Postman REST folder (39 requests), `docs/api-documentation.md`. Known limitations: JWT logout is client-side only; no partner reservation (simultaneous bookings could exceed partner capacity). | Phase 3 | 0, 6, 8, 12.3 |
| 2026-12-02 | Student approved doing all remaining phases in one run ("implement the rest of the other all phases"). | Student instruction | 1.2 |
| 2026-12-02 | Phase 4 done. React + Vite + Tailwind frontend ("Lanka Trails"): all §10.2 pages except the optional profile page (assigned to member 05); REST client in `src/services/api.js`; JWT kept in `sessionStorage`; confirmation dialogs; loading/error/empty states; responsive layout; labelled placeholder images when photos are missing (no broken or unrelated images). `scripts/start-frontend.bat`, `start-all.bat`, `setup.bat` added. | Phase 4 | 10, 11, 12.4 |
| 2026-12-02 | Phase 5 done. Browser end-to-end tests (`tests/e2e`, Edge via `playwright-core`) on an isolated stack (ports 18000/15000/15173): full customer workflow, admin operations, SOAP downtime + recovery, mobile layout — 16/16 pass. Found and fixed: signing out on a protected page sent the next user to the previous user's page. | Phase 5 | 14, 15.5 |
| 2026-12-02 | Phase 6 done. Security headers, login attempt limit (5 per email / 15 min → 429), equal-time login check, injection test; `npm audit` clean in all folders; all `.bat` files converted to CRLF + `.gitattributes`; `docs/testing-documentation.md` with actual results (DB 14/14, SOAP 35/35, backend 59/59, e2e 16/16, Postman 39/39). | Phase 6 | 15, 17 |
| 2026-12-02 | Phase 7 prepared (not completed): `docs/team-assignments.md` (12 real open tasks with files, acceptance criteria, merge order), `team-tools/member-helper.bat` + 12 member configs + `team.cfg` (tested against a throwaway local repository). `team-tools/` is tracked in Git. No commits were made and no identities were touched. Member names, GitHub URL, real contributions, PR reviews and merges are the team's work. | Phase 7 | 13, `docs/contribution-guide.md` |
| 2026-12-02 | Phase 8 documents done: `docs/presentation-guide.md` (demo script with code line references), `docs/explanation-notes.md` (per-area notes), booking sequence diagram in `architecture.md`; ER diagrams in `database-design.md` still match the schema (no schema changes after Phase 1). Rehearsal, demo date and real photos remain for the team. | Phase 8 | 14, 16 |

---

# Final Instruction

Build a **complete, working and demonstrable tourism booking platform**, not just an attractive website. The key academic requirement is real REST and SOAP integration:

**React Frontend → Express REST API → Independent SOAP Server → Partner MariaDB Database**

The SOAP-backed result is returned through Express as JSON and lets the customer complete a booking. The result must be understandable to all 12 group members, maintainable, testable and suitable for the live demonstration.

**End of Master Project Development Guide.**
