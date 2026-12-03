-- =====================================================================
--  Sample data for tourism_partner_db  (SIMULATED partner data)
--
--  Safe to run more than once: existing rows are left unchanged.
--
--  Inventory: one row per service per day, 2026-12-01 .. 2027-12-31.
--    Day number n = days after 2026-12-01 (2026-12-01 is n = 0).
--    - n % 30 = 15  -> capacity 0   (SOLD OUT,  e.g. 2026-12-16, 2027-01-15)
--    - n % 10 = 5   -> capacity 2   (LIMITED,   e.g. 2026-12-06, 2027-01-05)
--    - otherwise    -> normal capacity (20 seats, 10 for the 6-day rail tour)
--    These fixed patterns give predictable test cases for
--    "available", "insufficient capacity" and "sold out".
--
--  Rates (price per person, LKR):
--    - Peak season     2026-12-01 .. 2027-04-30
--    - Off-peak season 2027-05-01 .. 2027-09-30
--    - NO rate for 2027-10-01 .. 2027-12-31 (inventory exists but no
--      rate) -> used to test the "missing rate" SOAP fault.
-- =====================================================================

USE tourism_partner_db;

-- ---------------------------------------------------------------------
-- Inventory.  The three "digits" tables (0-9) are cross-joined to make
-- the numbers 0..999; we keep 0..395 (2026-12-01 .. 2027-12-31).
-- ---------------------------------------------------------------------
INSERT INTO partner_inventory (service_code, service_name, travel_date, available_capacity)
SELECT
  s.service_code,
  s.service_name,
  DATE_ADD('2026-12-01', INTERVAL n.n DAY) AS travel_date,
  CASE
    WHEN n.n % 30 = 15 THEN 0
    WHEN n.n % 10 = 5  THEN 2
    ELSE s.normal_capacity
  END AS available_capacity
FROM (
  SELECT 'SVC-SIG-2D' AS service_code, 'Sigiriya & Dambulla Heritage Tour' AS service_name, 20 AS normal_capacity UNION ALL
  SELECT 'SVC-KDY-2D', 'Kandy Cultural Experience',         20 UNION ALL
  SELECT 'SVC-ELL-3D', 'Ella Hill Country Escape',          20 UNION ALL
  SELECT 'SVC-NUW-3D', 'Nuwara Eliya Tea Country Retreat',  20 UNION ALL
  SELECT 'SVC-STH-4D', 'Galle Fort & Mirissa Coast',        20 UNION ALL
  SELECT 'SVC-HIL-6D', 'Kandy to Ella Scenic Rail Journey', 10
) AS s
CROSS JOIN (
  SELECT ones.d + tens.d * 10 + hundreds.d * 100 AS n
  FROM       (SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
              UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) AS ones
  CROSS JOIN (SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
              UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) AS tens
  CROSS JOIN (SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3) AS hundreds
) AS n
WHERE n.n <= 395
ON DUPLICATE KEY UPDATE id = partner_inventory.id;

-- ---------------------------------------------------------------------
-- Rates: peak and off-peak price per person for each service.
-- ---------------------------------------------------------------------
INSERT INTO partner_rates (service_code, valid_from, valid_to, price_per_person, currency)
VALUES
('SVC-SIG-2D', '2026-12-01', '2027-04-30', 28000.00, 'LKR'),
('SVC-SIG-2D', '2027-05-01', '2027-09-30', 25000.00, 'LKR'),
('SVC-KDY-2D', '2026-12-01', '2027-04-30', 24000.00, 'LKR'),
('SVC-KDY-2D', '2027-05-01', '2027-09-30', 21000.00, 'LKR'),
('SVC-ELL-3D', '2026-12-01', '2027-04-30', 39000.00, 'LKR'),
('SVC-ELL-3D', '2027-05-01', '2027-09-30', 34500.00, 'LKR'),
('SVC-NUW-3D', '2026-12-01', '2027-04-30', 42000.00, 'LKR'),
('SVC-NUW-3D', '2027-05-01', '2027-09-30', 37000.00, 'LKR'),
('SVC-STH-4D', '2026-12-01', '2027-04-30', 58000.00, 'LKR'),
('SVC-STH-4D', '2027-05-01', '2027-09-30', 49000.00, 'LKR'),
('SVC-HIL-6D', '2026-12-01', '2027-04-30', 96000.00, 'LKR'),
('SVC-HIL-6D', '2027-05-01', '2027-09-30', 85000.00, 'LKR')
ON DUPLICATE KEY UPDATE id = partner_rates.id;
