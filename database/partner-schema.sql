-- =====================================================================
--  tourism_partner_db  -  simulated travel partner (used ONLY by the
--  independent SOAP service; Express must never query these tables)
--
--  Safe to run more than once: it never drops anything.
--  Portable: tested on MySQL 8.4; written to also run on MariaDB 10.4+.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS tourism_partner_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE tourism_partner_db;

-- ---------------------------------------------------------------------
-- partner_inventory: how many seats the partner has left per service
-- per travel date.  One row per (service_code, travel_date).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS partner_inventory (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_code        VARCHAR(30)  NOT NULL,
  service_name        VARCHAR(150) NOT NULL,
  travel_date         DATE NOT NULL,
  available_capacity  SMALLINT UNSIGNED NOT NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_inventory_service_date (service_code, travel_date),
  KEY idx_inventory_date (travel_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- partner_rates: price per person for a service within a date range.
-- The SOAP service picks the active rate where
--   valid_from <= travel_date <= valid_to
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS partner_rates (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_code      VARCHAR(30) NOT NULL,
  valid_from        DATE NOT NULL,
  valid_to          DATE NOT NULL,
  price_per_person  DECIMAL(12,2) NOT NULL,
  currency          CHAR(3) NOT NULL DEFAULT 'LKR',
  is_active         TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rates_service_from (service_code, valid_from),
  KEY idx_rates_lookup (service_code, valid_from, valid_to),
  CONSTRAINT chk_rates_dates CHECK (valid_to >= valid_from),
  CONSTRAINT chk_rates_price CHECK (price_per_person > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
