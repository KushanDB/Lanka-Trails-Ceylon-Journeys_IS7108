-- =====================================================================
--  Constraint tests for both databases.
--  Run as root with --force so the script continues after each
--  (expected) error.  Everything is inside transactions that are
--  ROLLED BACK at the end, so no test data is left behind.
--
--    C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -u root --force -t < tests\database\constraint-tests.sql
--
--  Each "EXPECT" label says which error should appear right after it.
-- =====================================================================

USE tourism_app_db;
START TRANSACTION;

SELECT 'SETUP: valid customer + valid booking (should succeed)' AS test;
INSERT INTO users (full_name, email, password_hash) VALUES ('Test Customer', 'test.customer@example.com', 'not-a-real-hash');
SET @uid = LAST_INSERT_ID();
SET @pid = (SELECT id FROM packages WHERE package_code = 'PKG-SIG-2D');
INSERT INTO bookings (booking_reference, user_id, package_id, travel_date, traveller_count, unit_price, total_price)
VALUES ('TEST-0001', @uid, @pid, '2027-02-15', 2, 28000.00, 56000.00);
SELECT booking_reference, status, total_price FROM bookings WHERE booking_reference = 'TEST-0001';

SELECT 'T1 EXPECT ERROR 1062 duplicate email' AS test;
INSERT INTO users (full_name, email, password_hash) VALUES ('Someone Else', 'test.customer@example.com', 'x');

SELECT 'T2 EXPECT ERROR 1062 duplicate destination slug' AS test;
INSERT INTO destinations (name, slug, district, short_description, description) VALUES ('Ella 2', 'ella', 'Badulla', 's', 'd');

SELECT 'T3 EXPECT ERROR 1062 duplicate package_code' AS test;
INSERT INTO packages (package_code, name, description, duration_days, base_price, max_travellers, itinerary, partner_service_code)
VALUES ('PKG-SIG-2D', 'Copy', 'd', 2, 1000, 5, 'Day 1', 'SVC-SIG-2D');

SELECT 'T4 EXPECT CHECK constraint error: duration_days = 0' AS test;
INSERT INTO packages (package_code, name, description, duration_days, base_price, max_travellers, itinerary, partner_service_code)
VALUES ('PKG-TEST-0D', 'Bad', 'd', 0, 1000, 5, 'Day 1', 'SVC-X');

SELECT 'T5 EXPECT CHECK constraint error: traveller_count = 0' AS test;
INSERT INTO bookings (booking_reference, user_id, package_id, travel_date, traveller_count, unit_price, total_price)
VALUES ('TEST-0002', @uid, @pid, '2027-02-15', 0, 28000.00, 0);

SELECT 'T6 EXPECT ERROR 1452 foreign key: package does not exist' AS test;
INSERT INTO bookings (booking_reference, user_id, package_id, travel_date, traveller_count, unit_price, total_price)
VALUES ('TEST-0003', @uid, 999999, '2027-02-15', 1, 28000.00, 28000.00);

SELECT 'T7 EXPECT ERROR 1062 duplicate booking_reference' AS test;
INSERT INTO bookings (booking_reference, user_id, package_id, travel_date, traveller_count, unit_price, total_price)
VALUES ('TEST-0001', @uid, @pid, '2027-02-16', 1, 28000.00, 28000.00);

SELECT 'T8 EXPECT ERROR 1265 invalid booking status (strict mode)' AS test;
INSERT INTO bookings (booking_reference, user_id, package_id, travel_date, traveller_count, unit_price, total_price, status)
VALUES ('TEST-0004', @uid, @pid, '2027-02-15', 1, 28000.00, 28000.00, 'APPROVED');

SELECT 'T9 EXPECT ERROR 1451 cannot delete a package that has bookings' AS test;
DELETE FROM packages WHERE id = @pid;

SELECT 'T10 EXPECT ERROR 1048 email cannot be NULL' AS test;
INSERT INTO users (full_name, email, password_hash) VALUES ('No Email', NULL, 'x');

ROLLBACK;

USE tourism_partner_db;
START TRANSACTION;

SELECT 'T11 EXPECT ERROR 1062 duplicate inventory (service_code + travel_date)' AS test;
INSERT INTO partner_inventory (service_code, service_name, travel_date, available_capacity)
VALUES ('SVC-SIG-2D', 'Duplicate', '2027-02-15', 5);

SELECT 'T12 EXPECT ERROR 1264 negative capacity (unsigned column)' AS test;
INSERT INTO partner_inventory (service_code, service_name, travel_date, available_capacity)
VALUES ('SVC-NEW', 'Negative', '2027-02-15', -1);

SELECT 'T13 EXPECT CHECK constraint error: valid_to before valid_from' AS test;
INSERT INTO partner_rates (service_code, valid_from, valid_to, price_per_person)
VALUES ('SVC-NEW', '2027-05-01', '2027-04-01', 1000);

SELECT 'T14 EXPECT CHECK constraint error: price_per_person = 0' AS test;
INSERT INTO partner_rates (service_code, valid_from, valid_to, price_per_person)
VALUES ('SVC-NEW', '2027-01-01', '2027-02-01', 0);

ROLLBACK;

SELECT 'DONE: after rollback, test rows left behind (should be 0)' AS test;
SELECT COUNT(*) AS leftover_test_rows FROM tourism_app_db.users WHERE email = 'test.customer@example.com';
