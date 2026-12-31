# Swasthya Setu

A multilingual family vaccination demo with two ways to explore the project. The parent app, Raksha Setu, covers family profiles, centre selection and bookings. The cold-chain simulator lets you trace a synthetic sensor event to a vial verification result.

**[Watch the cold-chain demos](https://swasthya-set.vercel.app/#demos)** · [Try the last-slot demo](https://swasthya-set.vercel.app/#booking) · [Booking workflow](shared/appointmentWorkflow.js) · [Capacity tests](tests/booking-integrity.test.mjs) · [Ownership tests](tests/authorization.test.mjs)

![Language selection and cold-chain simulator shortcut](docs/family-demo.jpg)

The [public showcase](showcase) is a standalone presentation. Preview it with `python3 -m http.server 8080 --directory showcase` and open [localhost:8080](http://localhost:8080/). To try the application in this repository, run it locally with fictional details. The sample records and simulator results have no clinical use.

## Run locally

Use Node.js 22.13+ and pnpm 10 or newer. No external service is required for local booking or the simulator.

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1
```

Open [localhost:3000](http://localhost:3000) and choose a language, or follow **Try the cold-chain simulator** without completing family setup. See the [walkthrough](#vaccine-integrity-mvp) below.

## Verify the project

```sh
pnpm typecheck
pnpm test
pnpm runtime:check
pnpm build
```

The test suite exercises concurrent requests for the final slot, duplicate submissions, family ownership, demo sessions and simulator events. The [PostgreSQL smoke test](tests/postgres-repository.test.mjs) is opt-in. Local tests use SQLite by default.

| Area | Where to look |
| --- | --- |
| React UI and API client | [src](src) and [lib](lib) |
| Vercel entry and active API | [api/handler.js](api/handler.js) and [server/mockApiHandler.js](server/mockApiHandler.js) |
| Storage | [SQLite](shared/db/sqliteRepository.js) and [PostgreSQL](shared/db/postgresRepository.js) |
| Demo fixtures | [data](data) |

For a new local database, use `pnpm db:migrate` and `pnpm db:seed`. The `pnpm db:reset` command replaces the selected database contents with fixtures. Use it only on a disposable demo database.

## Vercel deployment

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Keep the project root as the repo root.
4. Set these environment variables in Vercel if needed:

- `DATABASE_URL` is required outside local/demo mode. Use a `postgresql://` Supabase URL for shared persistence, or `sqlite:`/`file:` URLs for local storage.
- `AUTH_SECRET` must be set to a stable random secret.
- `GEMINI_API_KEY` for the optional AI assistant chat
- `SARVAM_API_KEY` for voice TTS and STT
- `SARVAM_STT_MODEL` (defaults to `saaras:v3`)
- `SARVAM_TTS_MODEL` (defaults to `bulbul:v3`)
- `SARVAM_TTS_SPEAKER` (defaults to `priya`)
- `HARDWARE_MIDDLEWARE_BASE_URL`
- `INTEGRITY_GATEWAY_KEY` for device readings sent with the `x-gateway-key` header
- `MIDDLEWARE_INTEGRATION_KEY`
- `HARDWARE_MIDDLEWARE_TIMEOUT_MS`

5. Deploy.

The repo is already configured with:

- root `package.json`
- `pnpm-workspace.yaml`
- `vercel.json`
- Vite build output to `dist`
- Vercel `/api` function routing

## Data behavior on Vercel

The live runtime uses the adapter selected by `DATABASE_URL`. A Supabase PostgreSQL database is initialized with the repository schema; local/demo mode seeds an empty database from `data/` only when the configured database is empty or when you run the reset script.

Important:

- local development defaults to `SQLITE_DATABASE_PATH=.runtime/sqlite/swasthya-setu.sqlite`
- Supabase setup: set `DATABASE_URL=postgresql://postgres:<password>@<project-ref>.supabase.co:5432/postgres` in an ignored `.env` file, then run `pnpm db:migrate` and `pnpm db:seed` only for a new/empty project
- the tracked `data/*.json` files are bootstrap fixtures, not the live database
- outside local/demo mode, startup fails fast unless `DATABASE_URL` is configured
- a serverless temp filesystem is not treated as durable production storage

The current deployment boundary is intentional: if you do not configure a durable database URL, the app does not claim production persistence.

## Runtime source of truth

The current Vercel and local-development entry points execute the committed JavaScript runtime files:

- `api/handler.js`
- `server/mockApiHandler.js`
- `shared/appointmentWorkflow.js`
- `shared/db/sqliteRepository.js`
- `shared/hardwareMiddleware.js`
- `shared/runtimeData.js`

The TypeScript files are partial references. They are not imported by the active API runtime. Run `pnpm runtime:check` to verify the runtime entry-point contract. Future backend changes must update the active `.js` runtime or establish a real TypeScript emission step before switching imports.

## Vaccine Integrity MVP

The SIH vertical slice is available at `/integrity` and uses synthetic data labelled `Demo / Synthetic Data`.

Flow:

1. Open `/integrity`.
2. Start with `Normal conditions`.
3. Run `Simulate temperature excursion`.
4. Verify `SSVIAL:VIAL-SS-0001` and observe `HOLD` with evidence.
5. Run `Normal conditions` again.
6. Verify again and observe `SAFE` after open anomalies resolve.

The simulator posts through the same ingestion API used by a future gateway:

- `POST /api/integrity/devices/:deviceId/readings`
- `POST /api/integrity/demo/:scenario`
- `GET /api/integrity/dashboard`
- `POST /api/integrity/verify`
- `GET /api/integrity/provenance/:entityId`
- `POST /api/integrity/provenance/:entityId/verify`

The simulator records provenance in a local audit chain. U-WIN/eVIN are represented only by synthetic adapter interfaces in `shared/integrationAdapters.js`; no live government integration is claimed.

## Modes

- **Local development:** Vite serves the frontend and intercepts `/api` requests with the committed JavaScript handler.
- **Demo mode:** The seeded integrity device and deterministic scenarios require no hardware or external service.
- **Real hardware mode:** A gateway can post readings to the same device ingestion endpoint. The existing middleware proxy remains available for legacy PIN lookup, but private LAN URLs are not required for demo mode.
- **Production integration:** The demo adapters have no access to live government records.

## Demo authentication

Local development uses a demo-only session bootstrap by default. Set `DEMO_MODE=true` explicitly when running in a production-like environment. `AUTH_SECRET` must be a stable random secret outside local demo mode. The Settings page can sign out or create another isolated demo user using a simulated OTP; the displayed OTP is intentionally not identity verification. Configure `DEMO_OTP_TTL_MS` and `DEMO_OTP_MAX_ATTEMPTS` to control its short-lived challenge.
