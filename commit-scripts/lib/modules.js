/**
 * Who commits what. Each module is one team member's work, split into 3-5
 * commits. A path ending in "/" means every file in that folder recursively.
 *
 * Rules:
 *   - every project file belongs to exactly one commit
 *     (`node commit-scripts/lib/modules.js --check` verifies this);
 *   - no two modules share a file — branches never conflict;
 *   - every member module builds only on the core: members can commit in any
 *     order once the core is merged into main.
 */

const MODULES = {
  // ── Core baseline (committed by the integration lead) ─────────────────

  core: {
    title: 'Core baseline (integration lead)',
    bat: null,
    branch: 'feature/core-baseline',
    commits: [
      {
        message: 'chore: project root configuration files',
        paths: ['.gitattributes', '.gitignore', 'CLAUDE.md', 'PROJECT_PLAN.md', 'README.md'],
      },
      {
        message: 'chore: commit scripts for team collaboration',
        paths: ['commit-scripts/'],
      },
      {
        message: 'chore: team tools and member configurations',
        paths: ['team-tools/'],
      },
    ],
  },

  // ── Person 01 — Project setup and backend server bootstrap ────────────

  m01: {
    title: 'Person 01 – Project setup and backend bootstrap',
    bat: 'person-01.bat',
    branch: 'member-01/project-setup',
    commits: [
      {
        message: 'chore(scripts): environment check and database setup scripts',
        paths: ['scripts/check-environment.bat', 'scripts/setup.bat', 'scripts/setup-database.bat'],
      },
      {
        message: 'chore(scripts): service startup scripts for backend, frontend and SOAP',
        paths: ['scripts/start-all.bat', 'scripts/start-backend.bat', 'scripts/start-frontend.bat', 'scripts/start-soap.bat'],
      },
      {
        message: 'feat(backend): package configuration and environment template',
        paths: ['backend/.env.example', 'backend/package.json', 'backend/package-lock.json'],
      },
      {
        message: 'feat(backend): Express application bootstrap, server entry and database pool',
        paths: ['backend/src/app.js', 'backend/src/server.js', 'backend/src/config/db.js'],
      },
    ],
  },

  // ── Person 02 — Backend middleware, utilities and seed scripts ─────────

  m02: {
    title: 'Person 02 – Backend middleware and utilities',
    bat: 'person-02.bat',
    branch: 'member-02/backend-middleware',
    commits: [
      {
        message: 'feat(backend): environment config and JWT authentication middleware',
        paths: ['backend/src/config/env.js', 'backend/src/middleware/auth.js'],
      },
      {
        message: 'feat(backend): error handling middleware and security headers',
        paths: ['backend/src/middleware/errorHandler.js', 'backend/src/middleware/security.js'],
      },
      {
        message: 'feat(backend): error classes, money utilities and common validators',
        paths: ['backend/src/utils/AppError.js', 'backend/src/utils/money.js', 'backend/src/validators/common.js'],
      },
      {
        message: 'feat(backend): admin seed script, DB connectivity test and test helpers',
        paths: ['backend/scripts/seed-admin.js', 'backend/scripts/test-db-connection.js', 'backend/tests/helpers.js', 'docs/team-assignments.md'],
      },
    ],
  },

  // ── Person 03 — Destination management (full stack) ───────────────────

  m03: {
    title: 'Person 03 – Destination management',
    bat: 'person-03.bat',
    branch: 'member-03/destination-management',
    commits: [
      {
        message: 'feat(destinations): destination and user database repositories',
        paths: ['backend/src/repositories/destinationRepository.js', 'backend/src/repositories/userRepository.js'],
      },
      {
        message: 'feat(destinations): destination REST controller and catalog validation',
        paths: ['backend/src/controllers/destinationController.js', 'backend/src/validators/catalogValidator.js'],
      },
      {
        message: 'feat(destinations): destination listing and detail pages with images',
        paths: [
          'frontend/src/pages/DestinationsPage.jsx', 'frontend/src/pages/DestinationDetailPage.jsx',
          'frontend/public/images/destinations/',
        ],
      },
      {
        message: 'feat(destinations): admin destination form and catalog API tests',
        paths: ['frontend/src/pages/admin/AdminDestinationFormPage.jsx', 'backend/tests/catalog.test.js'],
      },
    ],
  },

  // ── Person 04 — Package management (full stack) ───────────────────────

  m04: {
    title: 'Person 04 – Package management',
    bat: 'person-04.bat',
    branch: 'member-04/package-management',
    commits: [
      {
        message: 'feat(packages): package database repository and REST controller',
        paths: ['backend/src/repositories/packageRepository.js', 'backend/src/controllers/packageController.js'],
      },
      {
        message: 'feat(packages): package listing and detail pages',
        paths: ['frontend/src/pages/PackagesPage.jsx', 'frontend/src/pages/PackageDetailPage.jsx'],
      },
      {
        message: 'feat(packages): admin package form and catalog listing pages',
        paths: ['frontend/src/pages/admin/AdminPackageFormPage.jsx', 'frontend/src/pages/admin/AdminCatalogListPage.jsx'],
      },
      {
        message: 'feat(packages): tour package listing images',
        paths: [
          'frontend/public/images/packages/ella-escape.jpg', 'frontend/public/images/packages/galle-mirissa.jpg',
          'frontend/public/images/packages/hill-country-rail.jpg',
        ],
      },
      {
        message: 'feat(packages): remaining package images and hero banners',
        paths: [
          'frontend/public/images/packages/kandy-culture.jpg', 'frontend/public/images/packages/nuwara-eliya-tea.jpg',
          'frontend/public/images/packages/sigiriya-dambulla.jpg',
        ],
      },
    ],
  },

  // ── Person 05 — Authentication, routing and frontend API layer ────────

  m05: {
    title: 'Person 05 – Authentication and security',
    bat: 'person-05.bat',
    branch: 'member-05/auth-security',
    commits: [
      {
        message: 'feat(auth): authentication controller and input validators',
        paths: ['backend/src/controllers/authController.js', 'backend/src/validators/authValidator.js'],
      },
      {
        message: 'feat(auth): API route definitions with auth and admin guards',
        paths: ['backend/src/routes/index.js', 'backend/tests/auth.test.js'],
      },
      {
        message: 'feat(auth): auth context, login/register pages and protected routes',
        paths: ['frontend/src/context/AuthContext.jsx', 'frontend/src/pages/AuthPages.jsx', 'frontend/src/components/ProtectedRoute.jsx'],
      },
      {
        message: 'feat(frontend): API client service, data-fetching hook and formatters',
        paths: ['frontend/src/services/api.js', 'frontend/src/hooks/useApi.js', 'frontend/src/utils/format.js'],
      },
    ],
  },

  // ── Person 06 — SOAP service core ─────────────────────────────────────

  m06: {
    title: 'Person 06 – SOAP service core',
    bat: 'person-06.bat',
    branch: 'member-06/soap-service',
    commits: [
      {
        message: 'feat(soap): SOAP service package configuration and DB test script',
        paths: ['soap-service/.env.example', 'soap-service/package.json', 'soap-service/package-lock.json', 'soap-service/scripts/test-db-connection.js'],
      },
      {
        message: 'feat(soap): SOAP server bootstrap and database configuration',
        paths: ['soap-service/src/app.js', 'soap-service/src/server.js', 'soap-service/src/config/db.js', 'soap-service/src/config/env.js'],
      },
      {
        message: 'feat(soap): SOAP fault definitions, request guard and partner service',
        paths: ['soap-service/src/soap/faults.js', 'soap-service/src/soap/partnerService.js', 'soap-service/src/soap/requestGuard.js'],
      },
      {
        message: 'feat(soap): partner repository, WSDL contract and input validation',
        paths: ['soap-service/src/repositories/partnerRepository.js', 'soap-service/wsdl/partner-service.wsdl', 'soap-service/src/validation.js'],
      },
    ],
  },

  // ── Person 07 — SOAP operations and REST-to-SOAP integration ──────────

  m07: {
    title: 'Person 07 – SOAP integration and availability',
    bat: 'person-07.bat',
    branch: 'member-07/soap-integration',
    commits: [
      {
        message: 'feat(soap): availability check and quotation operations',
        paths: ['soap-service/src/operations/checkAvailability.js', 'soap-service/src/operations/getQuotation.js'],
      },
      {
        message: 'feat(soap): sample SOAP request envelopes and service tests',
        paths: ['soap-service/samples/check-availability-request.xml', 'soap-service/samples/get-quotation-request.xml', 'soap-service/tests/soap-service.test.js'],
      },
      {
        message: 'feat(backend): SOAP client, availability service and controller',
        paths: ['backend/src/services/soapClient.js', 'backend/src/services/availabilityService.js', 'backend/src/controllers/availabilityController.js'],
      },
      {
        message: 'test(backend): SOAP failure handling tests and SOAP documentation',
        paths: ['backend/tests/soap-failure.test.js', 'docs/soap-documentation.md'],
      },
    ],
  },

  // ── Person 08 — Booking API and admin booking management ──────────────

  m08: {
    title: 'Person 08 – Booking API',
    bat: 'person-08.bat',
    branch: 'member-08/booking-api',
    commits: [
      {
        message: 'feat(bookings): booking database repository',
        paths: ['backend/src/repositories/bookingRepository.js'],
      },
      {
        message: 'feat(bookings): booking service and input validation',
        paths: ['backend/src/services/bookingService.js', 'backend/src/validators/bookingValidator.js'],
      },
      {
        message: 'feat(bookings): booking REST controller and API tests',
        paths: ['backend/src/controllers/bookingController.js', 'backend/tests/booking.test.js'],
      },
      {
        message: 'feat(admin): admin bookings management page',
        paths: ['frontend/src/pages/admin/AdminBookingsPage.jsx'],
      },
    ],
  },

  // ── Person 09 — Frontend application shell and framework ──────────────

  m09: {
    title: 'Person 09 – Frontend application shell',
    bat: 'person-09.bat',
    branch: 'member-09/frontend-shell',
    commits: [
      {
        message: 'feat(frontend): React project configuration and environment template',
        paths: ['frontend/.env.example', 'frontend/package.json', 'frontend/package-lock.json'],
      },
      {
        message: 'feat(frontend): HTML entry point, Vite config, main entry and global styles',
        paths: ['frontend/index.html', 'frontend/vite.config.js', 'frontend/src/main.jsx', 'frontend/src/index.css'],
      },
      {
        message: 'feat(frontend): React application router and page layouts',
        paths: ['frontend/src/App.jsx', 'frontend/src/layouts/MainLayout.jsx', 'frontend/src/layouts/AdminLayout.jsx'],
      },
      {
        message: 'feat(frontend): favicon and hero banner images',
        paths: [
          'frontend/public/favicon.svg', 'frontend/public/images/README.md',
          'frontend/public/images/hero/sri-lanka-coast.jpg', 'frontend/public/images/hero/sri-lanka-hero.jpg',
        ],
      },
    ],
  },

  // ── Person 10 — Frontend shared components and customer pages ─────────

  m10: {
    title: 'Person 10 – Frontend components and customer pages',
    bat: 'person-10.bat',
    branch: 'member-10/frontend-components',
    commits: [
      {
        message: 'feat(components): card components and place image display',
        paths: ['frontend/src/components/Cards.jsx', 'frontend/src/components/PlaceImage.jsx', 'frontend/src/components/FormField.jsx'],
      },
      {
        message: 'feat(components): confirmation dialog and feedback components',
        paths: ['frontend/src/components/ConfirmDialog.jsx', 'frontend/src/components/Feedback.jsx'],
      },
      {
        message: 'feat(pages): home page and booking review page',
        paths: ['frontend/src/pages/HomePage.jsx', 'frontend/src/pages/BookingReviewPage.jsx'],
      },
      {
        message: 'feat(bookings): customer booking list and booking detail pages',
        paths: ['frontend/src/pages/MyBookingsPage.jsx', 'frontend/src/pages/BookingDetailPage.jsx'],
      },
    ],
  },

  // ── Person 11 — Database schemas, seed data and admin dashboard ───────

  m11: {
    title: 'Person 11 – Database and sample data',
    bat: 'person-11.bat',
    branch: 'member-11/database',
    commits: [
      {
        message: 'feat(database): application and partner database schemas',
        paths: ['database/app-schema.sql', 'database/partner-schema.sql'],
      },
      {
        message: 'feat(database): seed data for destinations, packages and partner inventory',
        paths: ['database/app-seed.sql', 'database/partner-seed.sql'],
      },
      {
        message: 'docs(database): database design documentation and constraint tests',
        paths: ['docs/database-design.md', 'tests/database/constraint-tests.sql'],
      },
      {
        message: 'feat(admin): admin dashboard page, API docs and architecture overview',
        paths: ['frontend/src/pages/admin/AdminDashboardPage.jsx', 'docs/api-documentation.md', 'docs/architecture.md'],
      },
    ],
  },

  // ── Person 12 — Integration testing and documentation ─────────────────

  m12: {
    title: 'Person 12 – Integration testing and documentation',
    bat: 'person-12.bat',
    branch: 'member-12/testing-documentation',
    commits: [
      {
        message: 'test(e2e): end-to-end test framework setup',
        paths: ['tests/e2e/package.json', 'tests/e2e/package-lock.json', 'tests/e2e/stack.js'],
      },
      {
        message: 'test(e2e): end-to-end workflow test suite with browser automation',
        paths: ['tests/e2e/workflow.test.js'],
      },
      {
        message: 'docs: Postman API test collection and explanation notes',
        paths: ['postman/tourism-platform.postman_collection.json', 'docs/explanation-notes.md'],
      },
      {
        message: 'docs: testing documentation and presentation guide',
        paths: ['docs/testing-documentation.md', 'docs/presentation-guide.md'],
      },
    ],
  },
};

module.exports = { MODULES };

if (require.main === module && process.argv.includes('--check')) {
  const path = require('path');
  const { execFileSync } = require('child_process');
  const { expandPaths } = require('./files');
  const root = path.resolve(__dirname, '..', '..');
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
      .split(/\r?\n/).filter(Boolean);
  } catch {
    console.log('Not a git repository or git not installed. Listing files from disk instead.');
    tracked = [];
  }
  const owner = new Map();
  let ok = true;
  for (const [id, mod] of Object.entries(MODULES)) {
    mod.commits.forEach((c, i) => {
      for (const file of expandPaths(root, c.paths)) {
        if (owner.has(file)) {
          console.log(`DUPLICATE ${file}: ${owner.get(file)} and ${id}#${i + 1}`);
          ok = false;
        }
        owner.set(file, `${id}#${i + 1}`);
      }
    });
  }
  if (tracked.length) {
    for (const file of tracked) {
      if (!owner.has(file)) console.log(`UNOWNED ${file}`);
    }
  }
  for (const file of owner.keys()) {
    if (tracked.length && !tracked.includes(file)) console.log(`note: ${file} is listed but ignored or missing`);
  }
  const totalCommits = Object.values(MODULES).reduce((n, m) => n + m.commits.length, 0);
  console.log(ok ? `OK: ${owner.size} files in ${totalCommits} commits` : 'Problems found');
  process.exit(ok ? 0 : 1);
}
