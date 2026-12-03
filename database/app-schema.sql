-- =====================================================================
--  tourism_app_db  -  main application database (used ONLY by Express)
--
--  Safe to run more than once: it never drops anything.
--  Portable: tested on MySQL 8.4; written to also run on MariaDB 10.4+.
--  (explicit utf8mb4_unicode_ci collation, InnoDB, TINYINT(1) booleans)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS tourism_app_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE tourism_app_db;

-- ---------------------------------------------------------------------
-- users: customers and administrators
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,          -- never a plain-text password
  role           ENUM('CUSTOMER','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  is_active      TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- destinations: places in Sri Lanka
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS destinations (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name               VARCHAR(100) NOT NULL,
  slug               VARCHAR(100) NOT NULL,      -- used in URLs, e.g. 'nuwara-eliya'
  district           VARCHAR(100) NOT NULL,
  short_description  VARCHAR(255) NOT NULL,
  description        TEXT NOT NULL,
  highlights         TEXT NULL,                  -- one highlight per line
  image_url          VARCHAR(255) NULL,
  is_active          TINYINT(1) NOT NULL DEFAULT 1,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_destinations_slug (slug),
  KEY idx_destinations_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- packages: tour packages sold on the website
--   base_price = advertised "from" price per traveller.
--   The real quotation always comes from the SOAP partner service.
--   partner_service_code links to the partner's inventory/rates
--   (in the OTHER database, only reachable through SOAP).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS packages (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  package_code          VARCHAR(30)  NOT NULL,
  name                  VARCHAR(150) NOT NULL,
  description           TEXT NOT NULL,
  duration_days         SMALLINT UNSIGNED NOT NULL,
  base_price            DECIMAL(12,2) NOT NULL,
  currency              CHAR(3) NOT NULL DEFAULT 'LKR',
  max_travellers        SMALLINT UNSIGNED NOT NULL,
  itinerary             TEXT NOT NULL,           -- one day per line
  included_items        TEXT NULL,               -- one item per line
  excluded_items        TEXT NULL,               -- one item per line
  image_url             VARCHAR(255) NULL,
  partner_service_code  VARCHAR(30)  NOT NULL,
  is_active             TINYINT(1) NOT NULL DEFAULT 1,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_packages_code (package_code),
  KEY idx_packages_active (is_active),
  CONSTRAINT chk_packages_duration CHECK (duration_days > 0),
  CONSTRAINT chk_packages_price    CHECK (base_price >= 0),
  CONSTRAINT chk_packages_max      CHECK (max_travellers > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- package_destinations: a package can visit several destinations
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS package_destinations (
  package_id      INT UNSIGNED NOT NULL,
  destination_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (package_id, destination_id),
  KEY idx_pd_destination (destination_id),
  CONSTRAINT fk_pd_package FOREIGN KEY (package_id)
    REFERENCES packages (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pd_destination FOREIGN KEY (destination_id)
    REFERENCES destinations (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- bookings: created by Express AFTER re-checking availability via SOAP.
--   unit_price / total_price store the quotation at booking time, so a
--   later price change does not alter booking history.
--   Status transition rules are enforced by Express (decided in Phase 3).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_reference    VARCHAR(20) NOT NULL,
  user_id              INT UNSIGNED NOT NULL,
  package_id           INT UNSIGNED NOT NULL,
  travel_date          DATE NOT NULL,
  traveller_count      SMALLINT UNSIGNED NOT NULL,
  unit_price           DECIMAL(12,2) NOT NULL,
  total_price          DECIMAL(12,2) NOT NULL,
  currency             CHAR(3) NOT NULL DEFAULT 'LKR',
  status               ENUM('PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED')
                         NOT NULL DEFAULT 'PENDING',
  customer_notes       VARCHAR(500) NULL,
  cancellation_reason  VARCHAR(255) NULL,
  cancelled_at         DATETIME NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bookings_reference (booking_reference),
  KEY idx_bookings_user (user_id),
  KEY idx_bookings_package (package_id),
  KEY idx_bookings_status (status),
  KEY idx_bookings_travel_date (travel_date),
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_bookings_package FOREIGN KEY (package_id)
    REFERENCES packages (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_bookings_travellers CHECK (traveller_count > 0),
  CONSTRAINT chk_bookings_unit_price CHECK (unit_price >= 0),
  CONSTRAINT chk_bookings_total      CHECK (total_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
