# Sri Lanka Tourism & Travel Booking Platform

IS 7108 – Web Service Technology group project, Faculty of Computing, Sabaragamuwa University of Sri Lanka.

A tourism booking website where customers browse Sri Lankan destinations and tour packages, check availability, get a quotation and make a booking. The key point is **REST and SOAP working together**:

```text
React frontend --REST/JSON--> Express API --SOAP/XML--> Independent SOAP partner service
                                   |                              |
                             tourism_app_db               tourism_partner_db
```

The partner service is **simulated** (sample data). There are no real payments or third-party bookings.

> **Status:** Phases 0–6 done and tested: databases, independent SOAP partner service, Express REST API with SOAP client, React website, browser end-to-end tests and security hardening. Phase 7 (group collaboration) is prepared and waits for the team; Phase 8 documents are in `docs/`.
> See [PROJECT_PLAN.md](PROJECT_PLAN.md) section 0 for the current phase.

## Repository layout

| Folder | Contents | Built in |
|---|---|---|
| `frontend/` | React + Vite + Tailwind CSS | Phase 4 |
| `backend/` | Node.js + Express REST API and SOAP client | Phase 3 |
| `soap-service/` | Independent Node.js SOAP server + WSDL | Phase 2 |
| `database/` | SQL schema and seed scripts for both databases | Phase 1 |
| `docs/` | Architecture, database, API, SOAP, testing docs | Ongoing |
| `postman/` | Postman collection (REST and SOAP requests) | Phase 3–6 |
| `scripts/` | Windows `.bat` helper scripts | Ongoing |
| `tests/` | Database constraint tests and browser end-to-end tests (`tests/e2e`) | Phases 1, 5–6 |
| `team-tools/` | Helper scripts for the 12 team members | Phase 7 |

## Prerequisites (verified on the primary dev machine, 2026-12-02)

| Tool | Version found | Notes |
|---|---|---|
| Windows | 11 Home (10.0.26300) | |
| Node.js | v24.22.3 (LTS "Krypton") | |
| npm | 11.19.1 | |
| Git | 2.44.0.windows.1 | |
| XAMPP database | **MySQL Community Server 8.4.13** | This XAMPP ships MySQL, not MariaDB. `mysql2` works with it. |
| `mysql2` driver | 3.26.0 | Installed in `backend/` and `soap-service/` |
| Postman | not checked | Needed to use the collection in `postman/`; curl works too |
| Microsoft Edge | installed with Windows | Only for the browser tests in `tests/e2e` (driven by `playwright-core`, no browser download) |

Default ports: React 5173, Express 5000, SOAP 8000, database 3306.

## Check your environment

Start **MySQL** in the XAMPP Control Panel, then run from the project folder:

```bat
scripts\check-environment.bat
```

It only reads. It does not install anything or change settings. It checks Node, npm, Git, the XAMPP MySQL client, the ports and the database connection. The database step uses the XAMPP default login (root with no password). If you set a root password, that step will fail, which is expected.

Node.js **20.19 or newer** is required: the `soap` library needs 20.19+, and `.env` files are loaded with Node's built-in `process.loadEnvFile`.

## 1. Environment files

Each service has its own config file. Copy the examples:

```bat
copy backend\.env.example backend\.env
copy soap-service\.env.example soap-service\.env
```

Then open each `.env` and replace `change_me_letters_digits_only` with a password **you choose**. Use letters, digits and `_` only. These passwords are for the two database users that the setup script creates. Use different passwords for the two files.

Also replace `AUTH_SECRET` in `backend\.env` with a long random string (at least 32 characters; the backend refuses to start otherwise). You can generate one with:

```bat
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Leave `ADMIN_SEED_PASSWORD` empty unless you want to choose the admin password yourself (see step 3).

Never commit `.env` files (they are in `.gitignore`), and never paste real passwords into chat or into issues.

## 2. Database setup

1. Start **MySQL** in the XAMPP Control Panel.
2. From the project folder run:

   ```bat
   scripts\setup-database.bat
   ```

   This creates `tourism_app_db` and `tourism_partner_db` with tables and sample data. It also creates two limited database users, using the names and passwords from your `.env` files. You can run it again at any time: it never deletes data. If you change a password in `.env`, run it again to apply the change.
   If your XAMPP root account has a password, first run `set DB_ROOT_PASSWORD=yourRootPassword` in the same window.

3. Check that each service can reach **only its own** database:

   ```bat
   cd backend
   npm install
   npm run db:test
   cd ..\soap-service
   npm install
   npm run db:test
   ```

   Both should end with `Result: all checks passed`.

4. Optional: run the constraint tests (all changes are rolled back):

   ```bat
   C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -u root --force -t < tests\database\constraint-tests.sql
   ```

   Every test labelled `EXPECT ERROR ...` should show that error.

Details of tables, sample data and test dates: [docs/database-design.md](docs/database-design.md).

## 3. Starting the app

### SOAP partner service (port 8000)

```bat
cd soap-service
npm install
cd ..
scripts\start-soap.bat
```

(or `cd soap-service` then `npm start`). The window shows the endpoint and WSDL:

- Endpoint: `http://localhost:8000/partner`
- WSDL: `http://localhost:8000/partner?wsdl`

Run its tests with `cd soap-service` then `npm test` (MySQL must be running). Operations, faults and real XML examples are in [docs/soap-documentation.md](docs/soap-documentation.md). Ready-made requests are in `postman/tourism-platform.postman_collection.json`.

### Administrator account (once)

```bat
cd backend
npm install
npm run seed:admin
```

This creates the admin login (there is no public admin sign-up). It uses `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` from `backend\.env`. If the password is empty, a random one is generated and saved **only** in `backend\.env`; open that file to read it. Running the command again changes nothing.

### Express REST API (port 5000)

```bat
scripts\start-backend.bat
```

(or `cd backend` then `npm start`). The API is at `http://localhost:5000/api` (try `http://localhost:5000/api/health`). Start the SOAP service too: without it, availability and booking requests return `503 SOAP_SERVICE_UNAVAILABLE` (on purpose), while everything else keeps working.

- Set `SOAP_LOG_XML=true` in `backend\.env` to print the real SOAP XML that Express sends and receives (useful for the demo).
- Tests: `cd backend` then `npm test` (59 tests; MySQL must be running and `npm run seed:admin` must have been run). The tests start their own copy of the SOAP service on a free port and delete the data they create.
- Endpoints, JSON examples and error codes: [docs/api-documentation.md](docs/api-documentation.md).
- Postman: import the collection, set the variables `adminEmail` / `adminPassword` (Current value only, never save the real password into the file), then run folder **REST API (Express)** folders 1–5 in order.

### React website (port 5173)

```bat
cd frontend
npm install
cd ..
scripts\start-frontend.bat
```

Open `http://localhost:5173`. Register a customer account, open a tour, pick a date (e.g. 15 Feb 2027) and check availability. Sign in with the admin account to reach `/admin`.

Photos: until real photos are added, the site shows clearly labelled placeholders. See `frontend/public/images/README.md` for the file names.

### Everything at once

After the one-time setup, `scripts\start-all.bat` checks that MySQL is running and opens three windows (SOAP, API, website).

`scripts\setup.bat` does the one-time setup on a new machine (environment check, `npm install` in each folder, databases, admin account), asking before each step. Create the two `.env` files first (step 1).

## 4. Tests

See [docs/testing-documentation.md](docs/testing-documentation.md) for every test case and the actual results.

```bat
cd soap-service & npm test
cd ..\backend & npm test
cd ..\tests\e2e & npm install & npm test
```

The browser tests start their own copy of all three services on ports 18000, 15000 and 15173, so they can run while your normal servers are running.

## Acknowledgements

| Library | Used for | License |
|---|---|---|
| [mysql2](https://github.com/sidorares/node-mysql2) | MySQL/MariaDB driver for Node.js | MIT |
| [soap](https://github.com/vpulim/node-soap) (node-soap) | SOAP server (WSDL, XML envelopes, faults) and SOAP client | MIT |
| [Express](https://expressjs.com/) | REST API, and HTTP server hosting the SOAP endpoint | MIT |
| [sax](https://github.com/isaacs/sax-js) | Strict XML parser used to reject malformed SOAP requests | BlueOak-1.0.0 |
| [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) | Signing and verifying login tokens (JWT) | MIT |
| [bcryptjs](https://github.com/dcodeIO/bcrypt.js) | Password hashing (pure JavaScript bcrypt) | BSD-3-Clause |
| [cors](https://github.com/expressjs/cors) | Allowing only the frontend origin to call the API | MIT |
| [React](https://react.dev/) + react-dom | User interface | MIT |
| [React Router](https://reactrouter.com/) | Page navigation | MIT |
| [Vite](https://vite.dev/) + @vitejs/plugin-react | Frontend dev server and build | MIT |
| [Tailwind CSS](https://tailwindcss.com/) + @tailwindcss/vite | Styling | MIT |
| [playwright-core](https://playwright.dev/) | Driving Microsoft Edge in the browser tests | Apache-2.0 |

### Photography Acknowledgements (Wikimedia Commons)

| Image | Source File | Licence |
|---|---|---|
| `destinations/sigiriya.jpg` | `File:Sigiriya Rock Fortress View from Pidurangala Rock.jpg` | CC BY-SA 4.0 |
| `destinations/ella.jpg` | `File:Nine arch Sri Lanka.jpg` | CC BY-SA 4.0 |
| `destinations/kandy.jpg` | `File:Kandy Lake and the Temple of the Sacred Tooth Relic, Kandy.jpg` | CC BY-SA 4.0 |
| `destinations/galle.jpg` | `File:Lighthouse Galle, Sri Lanka.jpg` | CC BY-SA 4.0 |
| `destinations/mirissa.jpg` | `File:Mirissa Beach Coconut Tree hills.jpg` | CC BY-SA 4.0 |
| `destinations/nuwara-eliya.jpg` | `File:Sri Lanka, Tea plantations, Nuwara Eliya.jpg` | CC BY 4.0 |
| `packages/sigiriya-dambulla.jpg` | `File:Sigiriya, Rock Fortress.jpg` | CC BY-SA 4.0 |
| `packages/kandy-culture.jpg` | `File:SL Kandy asv2020-01 img34 Sacred Tooth Temple.jpg` | Free Art License |
| `packages/ella-escape.jpg` | `File:SL Ella asv2020-01 img08 Little Adams Peak.jpg` | Free Art License |
| `packages/nuwara-eliya-tea.jpg` | `File:Misty Worlds end in horton plains.jpg` | CC BY-SA 4.0 |
| `packages/galle-mirissa.jpg` | `File:Calm seas of mirissa.jpg` | CC BY-SA 4.0 |
| `packages/hill-country-rail.jpg` | `File:SL Demodara near Ella asv2020-01 img02.jpg` | Free Art License |
| `hero/sri-lanka-hero.jpg` | `File:Breathtaking view of mirissa.jpg` | CC BY-SA 4.0 |
| `hero/sri-lanka-coast.jpg` | `File:Galle Fort, Sri Lanka.JPG` | CC BY-SA 4.0 |

Destination descriptions were written for this project from general public knowledge. All package prices, inventory and partner rates are **sample data**.
