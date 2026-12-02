# CLAUDE.md

This repository is the **Sri Lanka Tourism & Travel Booking Platform** (IS 7108 – Web Service Technology group project, Sabaragamuwa University of Sri Lanka).

## Read this first

1. Read `PROJECT_PLAN.md` completely before doing anything. It is the single source of truth for scope, architecture, technology, database design, API contracts and phases.
2. Check the **Current Status** section at the top of `PROJECT_PLAN.md` to see which phase we are in.
3. Do **only the current phase**. When it is finished, report and **wait for my approval** before starting the next one.
4. After each phase, update the **Current Status** section and the change log in `PROJECT_PLAN.md`.

## Hard rules (summary)

- Stack is fixed: React + Vite + Tailwind, Node + Express, `mysql2`, XAMPP MariaDB, independent Node SOAP service with a real WSDL. No SQL Server.
- SOAP must be genuine (real XML envelopes + WSDL). Never fake it with a REST endpoint.
- Express must call the SOAP service for availability and quotations. Express must not query the partner tables directly.
- Never trust prices or availability sent by the browser.
- Parameterized SQL only. Validate on the backend. Never commit secrets or `.env` files.
- Do not claim anything works unless you ran it and saw it work. Report real test output.
- Inspect before overwriting any existing file.


## Working style

- Windows machine, so give Windows-compatible commands (PowerShell / cmd).
- Keep code simple enough for undergraduate students to explain in a live demo.
- If a requirement is impractical, explain why and propose the smallest change. Do not silently change the architecture.
