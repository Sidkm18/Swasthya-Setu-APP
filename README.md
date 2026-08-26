# Rakshak Setu App

Standalone parent-facing Rakshak Setu web app, prepared for direct GitHub-to-Vercel deployment.

## What is included

- `src/`: full app UI
- `public/`: static assets and India health-facility data
- `api/[...path].ts`: Vercel serverless API entry
- `server/mockApiHandler.ts`: JSON-backed app API used by both local dev and Vercel
- `shared/`: shared booking and middleware logic
- `data/`: bundled seed JSON database
- `lib/`: local `@workspace/api-client-react` package used by the app

## Local development

1. Install dependencies:

```bash
corepack pnpm install
```

2. Start the app:

```bash
corepack pnpm dev
```

3. Open `http://localhost:3000`

## Vercel deployment

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Keep the project root as the repo root.
4. Set these environment variables in Vercel if needed:

- `GEMINI_API_KEY` for the optional AI assistant chat
- `SARVAM_API_KEY` for voice TTS and STT
- `SARVAM_STT_MODEL` (defaults to `saaras:v3`)
- `SARVAM_TTS_MODEL` (defaults to `bulbul:v3`)
- `SARVAM_TTS_SPEAKER` (defaults to `priya`)
- `HARDWARE_MIDDLEWARE_BASE_URL`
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

The app seeds its JSON data from `data/` into the runtime environment automatically. This works for hosted demos and functional testing.

Important:

- local development writes into the repo-local runtime data
- Vercel serverless instances use temporary runtime storage, so data changes are not guaranteed to persist forever across cold starts or new instances

For permanent production data, replace the JSON storage layer with a real database.
# Swasthya Setu Runtime and Integrity Notes

## Runtime source of truth

The current Vercel and local-development entry points execute the committed JavaScript runtime files:

- `api/handler.js`
- `server/mockApiHandler.js`
- `shared/appointmentWorkflow.js`
- `shared/hardwareMiddleware.js`
- `shared/runtimeData.js`

The parallel TypeScript files remain for type/reference parity. They are not imported by the active API runtime. Run `pnpm runtime:check` to verify the runtime entry-point contract. Future backend changes must update the active `.js` runtime or establish a real TypeScript emission step before switching imports.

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

The provenance implementation is a local cryptographic audit chain, not blockchain. U-WIN/eVIN are represented only by synthetic adapter interfaces in `shared/integrationAdapters.js`; no live government integration is claimed.

## Modes

- **Local development:** Vite serves the frontend and intercepts `/api` requests with the committed JavaScript handler.
- **Demo mode:** The seeded integrity device and deterministic scenarios require no hardware or external service.
- **Real hardware mode:** A gateway can post readings to the same device ingestion endpoint. The existing middleware proxy remains available for legacy PIN lookup, but private LAN URLs are not required for demo mode.
- **Production integration:** Replace JSON repositories and mock adapters with durable storage and authorized U-WIN/eVIN adapters. Do not use synthetic data as government data.
## Demo authentication

Local development uses a demo-only session bootstrap by default. Set `DEMO_MODE=true` explicitly when running in a production-like environment. `AUTH_SECRET` must be a stable random secret outside local demo mode. The Settings page can sign out or create another isolated demo user using a simulated OTP; the displayed OTP is intentionally not identity verification. Configure `DEMO_OTP_TTL_MS` and `DEMO_OTP_MAX_ATTEMPTS` to control its short-lived challenge.
