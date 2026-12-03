# Project Setup Guide — Lanka Trails Ceylon Journeys

How to clone, configure and run the Sri Lanka Tourism & Travel Booking Platform on your local machine.

---

## Prerequisites

| Software | Download | Version |
|---|---|---|
| **Node.js** | https://nodejs.org | LTS (v20 or above) |
| **Git** | https://git-scm.com/download/win | Latest |
| **XAMPP** | https://www.apachefriends.org | Latest (we only need MySQL/MariaDB) |

---

## Step 1 — Clone the repository

Open Command Prompt or PowerShell:

```
cd /d D:\
git clone https://github.com/KushanDB/Lanka-Trails-Ceylon-Journeys_IS7108.git "IS7108-Web project"
cd "D:\IS7108-Web project"
```

---

## Step 2 — Start XAMPP MySQL

1. Open **XAMPP Control Panel**
2. Click **Start** next to **MySQL**
3. Wait until it turns green

---

## Step 3 — Create the databases

Open a browser and go to **http://localhost/phpmyadmin**

Click the **SQL** tab at the top and run these commands **one block at a time**:

### Block 1 — Create database users

```sql
CREATE USER IF NOT EXISTS 'tourism_app_user'@'127.0.0.1'
  IDENTIFIED BY 'AppPass123';

CREATE USER IF NOT EXISTS 'tourism_partner_user'@'127.0.0.1'
  IDENTIFIED BY 'PartnerPass123';
```

### Block 2 — Create databases and grant permissions

```sql
CREATE DATABASE IF NOT EXISTS tourism_app_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS tourism_partner_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

GRANT ALL PRIVILEGES ON tourism_app_db.* TO 'tourism_app_user'@'127.0.0.1';
GRANT ALL PRIVILEGES ON tourism_partner_db.* TO 'tourism_partner_user'@'127.0.0.1';

FLUSH PRIVILEGES;
```

### Block 3 — Import the schema files

In phpMyAdmin:

1. Select **tourism_app_db** from the left sidebar
2. Click **Import** tab
3. Choose file: `D:\IS7108-Web project\database\app-schema.sql`
4. Click **Go**

Then:

1. Select **tourism_partner_db** from the left sidebar
2. Click **Import** tab
3. Choose file: `D:\IS7108-Web project\database\partner-schema.sql`
4. Click **Go**

### Block 4 — Import the seed data

Same process using the Import tab:

1. Select **tourism_app_db** → Import → `D:\IS7108-Web project\database\app-seed.sql` → Go
2. Select **tourism_partner_db** → Import → `D:\IS7108-Web project\database\partner-seed.sql` → Go

---

## Step 4 — Create the .env files

### Backend .env

Create the file `backend\.env` (copy from `backend\.env.example`):

```
PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:5173

APP_DB_HOST=127.0.0.1
APP_DB_PORT=3306
APP_DB_USER=tourism_app_user
APP_DB_PASSWORD=AppPass123
APP_DB_NAME=tourism_app_db

AUTH_SECRET=replace_this_with_a_long_random_string_at_least_32_chars
JWT_EXPIRES_IN=2h

SOAP_WSDL_URL=http://localhost:8000/partner?wsdl
SOAP_TIMEOUT_MS=5000
SOAP_LOG_XML=false

ADMIN_SEED_EMAIL=admin@tourism-platform.test
ADMIN_SEED_PASSWORD=
```

### SOAP service .env

Create the file `soap-service\.env` (copy from `soap-service\.env.example`):

```
SOAP_PORT=8000
SOAP_LOG_XML=true

PARTNER_DB_HOST=127.0.0.1
PARTNER_DB_PORT=3306
PARTNER_DB_USER=tourism_partner_user
PARTNER_DB_PASSWORD=PartnerPass123
PARTNER_DB_NAME=tourism_partner_db
```

### Frontend .env (optional)

Only needed if your backend runs on a non-default address. Create `frontend\.env`:

```
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Step 5 — Install dependencies

Open **3 separate terminals** and run:

**Terminal 1 — Backend:**

```
cd "D:\IS7108-Web project\backend"
npm install
```

**Terminal 2 — SOAP Service:**

```
cd "D:\IS7108-Web project\soap-service"
npm install
```

**Terminal 3 — Frontend:**

```
cd "D:\IS7108-Web project\frontend"
npm install
```

---

## Step 6 — Seed the admin account

In the backend terminal:

```
cd "D:\IS7108-Web project\backend"
npm run seed:admin
```

This creates the admin login. The generated password is saved in `backend\.env` under `ADMIN_SEED_PASSWORD`. Open that file to see it.

---

## Step 7 — Start all 3 services (in order)

**Terminal 1 — Start SOAP service FIRST:**

```
cd "D:\IS7108-Web project\soap-service"
npm start
```

You should see: `SOAP service listening on port 8000`

**Terminal 2 — Start Backend:**

```
cd "D:\IS7108-Web project\backend"
npm start
```

You should see: `Server listening on port 5000`

**Terminal 3 — Start Frontend:**

```
cd "D:\IS7108-Web project\frontend"
npm run dev
```

You should see: `Local: http://localhost:5173`

---

## Step 8 — Open in browser

Go to **http://localhost:5173**

- **Customer login:** Register a new account from the signup page
- **Admin login:** Use the credentials from `backend\.env`:
  - Email: `admin@tourism-platform.test`
  - Password: check `ADMIN_SEED_PASSWORD` in `backend\.env`

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `ECONNREFUSED 127.0.0.1:3306` | XAMPP MySQL is not running — start it |
| `Access denied for user` | DB password in `.env` doesn't match what you set in phpMyAdmin |
| `ECONNREFUSED 127.0.0.1:8000` | SOAP service is not running — start it before the backend |
| `npm install` fails | Make sure Node.js v20+ is installed: `node --version` |
| Frontend shows blank page | Check browser console (F12) — backend might not be running |
