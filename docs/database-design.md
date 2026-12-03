# Database Design

> Matches the implemented scripts in `database/` (Phase 1, 2026-12-02).
> Tested on **MySQL 8.4.13** (XAMPP). Scripts avoid MySQL-only features so they also run on MariaDB 10.4+; that has **not been tested yet** on MariaDB.

## 1. Two separate databases, two separate users

| Database | Used by | DB user | Privileges |
|---|---|---|---|
| `tourism_app_db` | Express backend only | `tourism_app_user@localhost` | SELECT, INSERT, UPDATE, DELETE on `tourism_app_db.*` |
| `tourism_partner_db` | SOAP service only | `tourism_partner_user@localhost` | SELECT on `tourism_partner_db.*` (read-only) |

The database server **enforces** the separation. The backend user gets `ER_TABLEACCESS_DENIED_ERROR` if it tries to read partner tables, and the SOAP user gets the same on app tables or on any write (verified by `npm run db:test` in each service).

There are no foreign keys between the two databases. The only link is `packages.partner_service_code` = `partner_inventory.service_code` / `partner_rates.service_code`, and that link is followed **only through SOAP calls**.

## 2. Files

| File | Purpose |
|---|---|
| `database/app-schema.sql` | Creates `tourism_app_db` and its tables |
| `database/app-seed.sql` | 6 destinations, 6 packages, package-destination links |
| `database/partner-schema.sql` | Creates `tourism_partner_db` and its tables |
| `database/partner-seed.sql` | Partner inventory (2026-12-01 .. 2027-12-31) and rates |
| `scripts/setup-database.bat` | Runs the four scripts and creates/updates the two DB users |
| `tests/database/constraint-tests.sql` | 14 constraint tests (rolled back, no data left) |

All scripts are **re-runnable**. They use `CREATE ... IF NOT EXISTS`, seeds skip rows that already exist (`ON DUPLICATE KEY UPDATE id = id`), and nothing is ever dropped.

Portability choices: explicit `utf8mb4_unicode_ci` collation (MySQL 8's default `utf8mb4_0900_ai_ci` does not exist in MariaDB), InnoDB, `TINYINT(1)` for booleans, `DECIMAL(12,2)` for money, and no CTEs or JSON columns. CHECK constraints need MySQL 8.0.16+ or MariaDB 10.2+.

## 3. ER diagram: `tourism_app_db`

```mermaid
erDiagram
    users ||--o{ bookings : "makes"
    packages ||--o{ bookings : "is booked as"
    packages ||--|{ package_destinations : "covers"
    destinations ||--o{ package_destinations : "appears in"

    users {
        int id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        enum role "CUSTOMER | ADMIN"
        tinyint is_active
        datetime created_at
        datetime updated_at
    }
    destinations {
        int id PK
        varchar name
        varchar slug UK
        varchar district
        varchar short_description
        text description
        text highlights "one per line"
        varchar image_url
        tinyint is_active
        datetime created_at
        datetime updated_at
    }
    packages {
        int id PK
        varchar package_code UK
        varchar name
        text description
        smallint duration_days "CHECK > 0"
        decimal base_price "DECIMAL(12,2), 'from' price"
        char currency "LKR"
        smallint max_travellers "CHECK > 0"
        text itinerary "one day per line"
        text included_items
        text excluded_items
        varchar image_url
        varchar partner_service_code
        tinyint is_active
        datetime created_at
        datetime updated_at
    }
    package_destinations {
        int package_id PK,FK
        int destination_id PK,FK
    }
    bookings {
        int id PK
        varchar booking_reference UK
        int user_id FK
        int package_id FK
        date travel_date
        smallint traveller_count "CHECK > 0"
        decimal unit_price "quoted at booking time"
        decimal total_price "quoted at booking time"
        char currency
        enum status "PENDING CONFIRMED REJECTED CANCELLED COMPLETED"
        varchar customer_notes
        varchar cancellation_reason
        datetime cancelled_at
        datetime created_at
        datetime updated_at
    }
```

Foreign-key behaviour:
- `bookings → users` and `bookings → packages` use `ON DELETE RESTRICT`, so a package or user that has bookings cannot be deleted. Deactivate it instead (`is_active = 0`).
- `package_destinations` rows use `ON DELETE CASCADE`, so deleting a package removes its links.

Indexes: unique keys on `email`, `slug`, `package_code` and `booking_reference`; plain indexes on `is_active`, and on `bookings.user_id`, `package_id`, `status` and `travel_date`.

## 4. ER diagram: `tourism_partner_db`

```mermaid
erDiagram
    partner_inventory {
        int id PK
        varchar service_code "UK with travel_date"
        varchar service_name
        date travel_date "UK with service_code"
        smallint available_capacity "unsigned, >= 0"
        tinyint is_active
        datetime created_at
        datetime updated_at
    }
    partner_rates {
        int id PK
        varchar service_code "UK with valid_from"
        date valid_from
        date valid_to "CHECK >= valid_from"
        decimal price_per_person "CHECK > 0"
        char currency
        tinyint is_active
    }
```

The two tables are linked only by `service_code`; there is no FK. The SOAP service finds the rate for a travel date with `valid_from <= travel_date <= valid_to AND is_active = 1`.

## 5. Sample data and built-in test scenarios

**App data:** six destinations (Ella, Sigiriya, Kandy, Galle, Mirissa, Nuwara Eliya) and six packages, all in LKR:

| package_code | Name | Days | Max | base_price | partner_service_code | Destinations |
|---|---|---|---|---|---|---|
| PKG-SIG-2D | Sigiriya & Dambulla Heritage Tour | 2 | 12 | 25,000 | SVC-SIG-2D | Sigiriya |
| PKG-KDY-2D | Kandy Cultural Experience | 2 | 15 | 21,000 | SVC-KDY-2D | Kandy |
| PKG-ELL-3D | Ella Hill Country Escape | 3 | 12 | 34,500 | SVC-ELL-3D | Ella |
| PKG-NUW-3D | Nuwara Eliya Tea Country Retreat | 3 | 10 | 37,000 | SVC-NUW-3D | Nuwara Eliya |
| PKG-STH-4D | Galle Fort & Mirissa Coast | 4 | 12 | 49,000 | SVC-STH-4D | Galle, Mirissa |
| PKG-HIL-6D | Kandy to Ella Scenic Rail Journey | 6 | 8 | 85,000 | SVC-HIL-6D | Kandy, Nuwara Eliya, Ella |

`base_price` is the advertised "from" price (the off-peak rate). **The real quotation always comes from the SOAP service.**

**Partner rates (simulated):**

| Season | Dates | Price per person |
|---|---|---|
| Peak | 2026-12-01 .. 2027-04-30 | higher rate (e.g. SVC-SIG-2D = 28,000) |
| Off-peak | 2027-05-01 .. 2027-09-30 | lower rate (e.g. SVC-SIG-2D = 25,000) |
| *(none)* | 2027-10-01 .. 2027-12-31 | **no rate**, used for the "missing rate" fault |

**Partner inventory:** one row per service per day, 2026-12-01 .. 2027-12-31 (6 × 396 = 2,376 rows). With n = days after 2026-12-01:

| Rule | Capacity | Example dates |
|---|---|---|
| n % 30 = 15 | 0 (sold out) | 2026-12-16, 2027-01-15 |
| n % 10 = 5 | 2 (limited) | 2026-12-06, 2027-01-05, 2027-12-31 |
| otherwise | 20 (10 for SVC-HIL-6D) | 2027-02-15, 2027-06-10 |

Verified lookups for SVC-SIG-2D (Phase 1): 2027-02-15 → capacity 20, rate 28,000. 2027-06-10 → 20, 25,000. 2026-12-16 → 0. 2026-12-06 → 2. 2027-10-15 → 20, rate NULL (missing).

**Administrator account (Phase 3):** not in the SQL seed. It is created by `cd backend` → `npm run seed:admin`, which reads `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` from `backend/.env` (or generates a random password and writes it only there) and stores a bcrypt hash. Re-running it changes nothing.

## 6. Booking status rules (approved 2026-12-02, enforced in `backend/src/services/bookingService.js`)

| From | To | Who |
|---|---|---|
| PENDING | CONFIRMED | Admin |
| PENDING | REJECTED | Admin |
| PENDING | CANCELLED | Owner customer or Admin |
| CONFIRMED | CANCELLED | Admin |
| CONFIRMED | COMPLETED | Admin |

Any other change is rejected with `409`. Cancelled bookings are never deleted. The `status` ENUM already allows these five values; the transitions themselves are enforced in Express. A cancellation stores `cancellation_reason` and `cancelled_at`. Each status update uses `WHERE id = ? AND status = ?`, so two admins cannot overwrite each other's change.

## 7. Differences from `PROJECT_PLAN.md` section 7

| Change | Reason |
|---|---|
| `destinations.highlights` added | §6.2 lists "optional highlights" but §7.1 omitted the column |
| `bookings.cancelled_at` added | §6.7 requires a cancellation timestamp |
| `partner_rates` unique on (`service_code`, `valid_from`) | Prevents duplicate rate rows; makes the seed re-runnable |
| `booking_status_history` **not created** | Optional table (§1.3); add it only after the core flow works |
