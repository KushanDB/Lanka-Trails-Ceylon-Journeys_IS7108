-- =====================================================================
--  Sample data for tourism_app_db
--
--  Safe to run more than once: rows that already exist (same slug /
--  package_code) are left unchanged ("ON DUPLICATE KEY UPDATE id = id").
--
--  Prices are SAMPLE values in LKR for a student project.
--  The administrator account is NOT created here: it needs a password
--  hash, so it is created by a seed script in Phase 3.
-- =====================================================================

USE tourism_app_db;

-- ---------------------------------------------------------------------
-- Destinations
-- ---------------------------------------------------------------------
INSERT INTO destinations
  (name, slug, district, short_description, description, highlights, image_url)
VALUES
('Ella', 'ella', 'Badulla',
 'A small hill-country town surrounded by tea estates, waterfalls and hiking trails.',
 'Ella sits at about 1,000 m above sea level in the Uva Province. It is known for its cool climate, green tea estates and easy access to viewpoints such as Little Adam''s Peak and Ella Rock. The town is a stop on the Kandy-Badulla railway, one of the most scenic train journeys in Sri Lanka, and the nearby Nine Arch Bridge is one of the country''s best-known railway landmarks.',
 'Nine Arch Bridge\nLittle Adam''s Peak\nElla Rock hike\nRavana Falls\nKandy-Badulla scenic railway',
 '/images/destinations/ella.jpg'),

('Sigiriya', 'sigiriya', 'Matale',
 'An ancient rock fortress and UNESCO World Heritage Site in the Cultural Triangle.',
 'Sigiriya is a massive rock rising about 180 m above the surrounding plain in the Central Province. In the 5th century AD King Kashyapa built a palace on its summit, with water gardens at its base, the famous painted frescoes and the Mirror Wall on its side, and a gateway shaped like a giant lion of which the paws remain today. Sigiriya was declared a UNESCO World Heritage Site in 1982.',
 'Lion''s Paw staircase\nSigiriya frescoes\nMirror Wall\nRoyal water gardens\nPidurangala Rock viewpoint',
 '/images/destinations/sigiriya.jpg'),

('Kandy', 'kandy', 'Kandy',
 'The hill capital of the last Sri Lankan kingdom and home of the Temple of the Tooth.',
 'Kandy was the capital of the Kandyan Kingdom, the last independent Sri Lankan kingdom, until 1815. The city is built around Kandy Lake and is home to the Temple of the Sacred Tooth Relic (Sri Dalada Maligawa), one of the most important places of Buddhist worship. The sacred city of Kandy is a UNESCO World Heritage Site, and the Esala Perahera procession is held here every July or August.',
 'Temple of the Sacred Tooth Relic\nKandy Lake\nRoyal Botanic Gardens, Peradeniya\nKandyan cultural dance show\nEsala Perahera (July/August)',
 '/images/destinations/kandy.jpg'),

('Galle', 'galle', 'Galle',
 'A historic coastal city famous for its UNESCO-listed colonial fort.',
 'Galle is the main city of the Southern Province. Galle Fort was first built by the Portuguese in the 16th century and extensively fortified by the Dutch from the 17th century. Its ramparts, lighthouse, churches and narrow streets of colonial-era buildings are still lived in today, and the Old Town of Galle and its Fortifications is a UNESCO World Heritage Site.',
 'Galle Fort ramparts walk\nGalle Lighthouse\nDutch Reformed Church\nFort streets, cafes and craft shops\nSunset at Flag Rock',
 '/images/destinations/galle.jpg'),

('Mirissa', 'mirissa', 'Matara',
 'A relaxed southern beach town and a popular base for whale watching.',
 'Mirissa is a small fishing and beach town on the south coast in the Matara District. Its crescent-shaped bay is popular for swimming and sunsets, and boats leave from its harbour to see blue whales, sperm whales and dolphins in the deep waters offshore. The main whale-watching season on the south coast is roughly November to April.',
 'Whale and dolphin watching (seasonal)\nMirissa Beach\nCoconut Tree Hill\nParrot Rock\nSecret Beach',
 '/images/destinations/mirissa.jpg'),

('Nuwara Eliya', 'nuwara-eliya', 'Nuwara Eliya',
 'A cool highland town at the heart of Sri Lanka''s tea country.',
 'Nuwara Eliya lies at about 1,870 m in the Central Province and is often called "Little England" because of its colonial-era buildings and cool climate. It is surrounded by tea plantations and factories, and is the usual starting point for visits to Horton Plains National Park, where the World''s End escarpment and Baker''s Falls are found. The nearest railway station is Nanu Oya.',
 'Tea plantation and factory visit\nGregory Lake\nHorton Plains and World''s End\nVictoria Park\nNanu Oya railway station',
 '/images/destinations/nuwara-eliya.jpg')
ON DUPLICATE KEY UPDATE id = id;

-- ---------------------------------------------------------------------
-- Packages
--   base_price = lowest (off-peak) partner rate, shown as "from" price.
--   partner_service_code must match a service in tourism_partner_db.
-- ---------------------------------------------------------------------
INSERT INTO packages
  (package_code, name, description, duration_days, base_price, currency,
   max_travellers, itinerary, included_items, excluded_items, image_url,
   partner_service_code)
VALUES
('PKG-SIG-2D', 'Sigiriya & Dambulla Heritage Tour',
 'Two days in the Cultural Triangle: climb Sigiriya Rock Fortress, visit the Dambulla cave temple and watch the sunrise from Pidurangala.',
 2, 25000.00, 'LKR', 12,
 'Day 1: Arrive in Sigiriya, visit the Dambulla cave temple, evening village walk\nDay 2: Early climb of Sigiriya Rock Fortress, water gardens, optional Pidurangala sunrise, departure',
 '1 night hotel accommodation\nBreakfast and dinner\nAir-conditioned transport from Sigiriya town\nEnglish-speaking guide',
 'Site entrance tickets\nLunch\nPersonal expenses\nTravel insurance',
 '/images/packages/sigiriya-dambulla.jpg', 'SVC-SIG-2D'),

('PKG-KDY-2D', 'Kandy Cultural Experience',
 'A short cultural break in Kandy with the Temple of the Tooth, the Royal Botanic Gardens and a traditional Kandyan dance performance.',
 2, 21000.00, 'LKR', 15,
 'Day 1: Arrive in Kandy, walk around Kandy Lake, evening Kandyan cultural dance show\nDay 2: Temple of the Sacred Tooth Relic, Royal Botanic Gardens Peradeniya, departure',
 '1 night hotel accommodation\nBreakfast\nCultural show ticket\nLocal transport in Kandy\nEnglish-speaking guide',
 'Temple and garden entrance tickets\nLunch and dinner\nPersonal expenses\nTravel insurance',
 '/images/packages/kandy-culture.jpg', 'SVC-KDY-2D'),

('PKG-ELL-3D', 'Ella Hill Country Escape',
 'Three relaxed days in Ella with easy hikes, the Nine Arch Bridge and views over the tea-covered hills.',
 3, 34500.00, 'LKR', 12,
 'Day 1: Arrive in Ella, visit the Nine Arch Bridge\nDay 2: Sunrise hike to Little Adam''s Peak, Ravana Falls, tea estate visit\nDay 3: Optional Ella Rock hike, departure',
 '2 nights guesthouse accommodation\nDaily breakfast\nLocal tuk-tuk transfers\nGuided hikes',
 'Lunch and dinner\nTrain tickets to/from Ella\nPersonal expenses\nTravel insurance',
 '/images/packages/ella-escape.jpg', 'SVC-ELL-3D'),

('PKG-NUW-3D', 'Nuwara Eliya Tea Country Retreat',
 'Discover Sri Lanka''s tea country: a working tea factory, Gregory Lake and an early-morning walk on Horton Plains to World''s End.',
 3, 37000.00, 'LKR', 10,
 'Day 1: Arrive in Nuwara Eliya, Gregory Lake and town tour\nDay 2: Early trip to Horton Plains National Park, World''s End and Baker''s Falls\nDay 3: Tea plantation and factory visit with tasting, departure',
 '2 nights hotel accommodation\nBreakfast and dinner\nTransport to Horton Plains\nTea factory visit',
 'Horton Plains park entrance fee\nLunch\nPersonal expenses\nTravel insurance',
 '/images/packages/nuwara-eliya-tea.jpg', 'SVC-NUW-3D'),

('PKG-STH-4D', 'Galle Fort & Mirissa Coast',
 'Four days on the south coast: explore historic Galle Fort, then relax on Mirissa beach with an optional whale-watching trip in season.',
 4, 49000.00, 'LKR', 12,
 'Day 1: Arrive in Galle, sunset walk on the fort ramparts\nDay 2: Galle Fort guided walk, lighthouse and museums, transfer to Mirissa\nDay 3: Whale watching (November-April season) or beach day, Coconut Tree Hill\nDay 4: Free morning on the beach, departure',
 '3 nights hotel accommodation\nDaily breakfast\nTransfer Galle to Mirissa\nGuided Galle Fort walk',
 'Whale-watching boat ticket\nLunch and dinner\nPersonal expenses\nTravel insurance',
 '/images/packages/galle-mirissa.jpg', 'SVC-STH-4D'),

('PKG-HIL-6D', 'Kandy to Ella Scenic Rail Journey',
 'Six days through the hill country by train and road: Kandy, the tea estates of Nuwara Eliya and the views of Ella.',
 6, 85000.00, 'LKR', 8,
 'Day 1: Arrive in Kandy, Kandy Lake and cultural show\nDay 2: Temple of the Sacred Tooth Relic, Peradeniya gardens\nDay 3: Train from Kandy to Nanu Oya, transfer to Nuwara Eliya\nDay 4: Horton Plains and tea factory visit\nDay 5: Train from Nanu Oya to Ella, Nine Arch Bridge\nDay 6: Little Adam''s Peak, departure',
 '5 nights hotel accommodation\nDaily breakfast and dinner\nReserved train seats\nRoad transfers between stations and hotels\nEnglish-speaking guide',
 'Entrance tickets\nLunch\nPersonal expenses\nTravel insurance',
 '/images/packages/hill-country-rail.jpg', 'SVC-HIL-6D')
ON DUPLICATE KEY UPDATE id = id;

-- ---------------------------------------------------------------------
-- Which destinations each package visits (looked up by code and slug,
-- so this works no matter which auto-increment ids were assigned).
-- ---------------------------------------------------------------------
INSERT INTO package_destinations (package_id, destination_id)
SELECT p.id, d.id
FROM (
  SELECT 'PKG-SIG-2D' AS package_code, 'sigiriya'     AS slug UNION ALL
  SELECT 'PKG-KDY-2D',                 'kandy'                UNION ALL
  SELECT 'PKG-ELL-3D',                 'ella'                 UNION ALL
  SELECT 'PKG-NUW-3D',                 'nuwara-eliya'         UNION ALL
  SELECT 'PKG-STH-4D',                 'galle'                UNION ALL
  SELECT 'PKG-STH-4D',                 'mirissa'              UNION ALL
  SELECT 'PKG-HIL-6D',                 'kandy'                UNION ALL
  SELECT 'PKG-HIL-6D',                 'nuwara-eliya'         UNION ALL
  SELECT 'PKG-HIL-6D',                 'ella'
) AS link
JOIN packages     p ON p.package_code = link.package_code
JOIN destinations d ON d.slug         = link.slug
ON DUPLICATE KEY UPDATE package_id = package_destinations.package_id;
