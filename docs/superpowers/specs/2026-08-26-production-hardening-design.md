# Swasthya Setu Production Hardening Design

## Goal

Harden the existing parent-facing demo application in a staged way without adding a conventional login page. The local/demo experience will retain a seeded demo user, while users can sign out and create a separate demo profile using a name, mobile number, and simulated OTP. Every API request will still use a signed session cookie so data ownership can be enforced.

This work is for a functional demo and development workflow. The simulated OTP is not identity verification and must remain disabled for a public production deployment unless replaced by a real OTP provider.

## Scope and order

The work proceeds in this order:

1. Demo identity/session lifecycle and API authorization.
2. Ownership checks for all user data.
3. Durable transactional storage with local SQLite and a deployable database adapter.
4. Server-side validation and booking capacity integrity.
5. Sarvam/hardware request hardening and cost controls.
6. TypeScript/runtime consolidation and typecheck repair.
7. UTF-8 encoding repair and demo/integration labeling.
8. Expanded automated and browser-level verification.

Unrelated visual redesign, new government integrations, and real ABHA issuance are out of scope.

## Identity and session model

- No login page will be added.
- The app starts in demo mode with a seeded demo user when `DEMO_MODE=true`.
- A user can sign out from the settings/account controls.
- A “Create demo user” flow collects name and mobile number, generates a short-lived simulated OTP, displays it with an explicit “Demo OTP” label, and creates a profile/session after verification.
- The session cookie remains HttpOnly, SameSite=Lax, Secure in production, signed with a required stable `AUTH_SECRET`, and expires after a bounded duration.
- `POST /api/auth/demo-session` is unavailable unless demo mode is enabled.
- User creation and session bootstrap are rate limited and validated. The simulated OTP is never described as real authentication.

## Authorization boundaries

Every user-owned route resolves the session user before reading or mutating data. Children, dashboard summaries, vaccine records, schedules, bookings, assistant context, and persisted assistant messages are filtered by `user_id` ownership. Resource IDs alone are never sufficient authorization.

Integrity read routes may be public only when explicitly configured for the demo. Integrity mutations require demo authorization or a signed device/gateway credential. Hardware middleware routes require an integration key or equivalent signed request. Voice routes require an application session, bounded input, and rate limits.

## Storage

The persistence layer will expose repository operations rather than direct JSON reads/writes. Local development will use SQLite with migrations and seed/reset support. Deployment will use a durable database connection configured through environment variables. The seed data remains available for demo setup, but runtime writes will not modify tracked repository data or rely on serverless filesystem persistence.

Writes that affect multiple records, especially booking plus slot capacity and vaccination completion, will use transactions. Concurrent requests must not lose updates.

## Booking and validation rules

Shared schemas will validate request bodies, dates, times, IDs, names, phone numbers, language codes, and allowed status transitions. Booking creation will verify that the child belongs to the session user, the center/vaccine exist, the date/time is valid, and the slot has capacity. Capacity reservation and booking creation will be atomic. Duplicate active bookings for the same child, vaccine, date, and slot will be rejected or handled idempotently.

## External integrations and cost controls

- Sarvam API keys remain server-side.
- STT/TTS requests are authenticated, size-limited, rate-limited, and capped by text/audio limits.
- The client TTS mute preference prevents ordinary Sarvam TTS calls; the explicit chat-mic voice flow retains its documented opt-in exception.
- Hardware proxy requests require configured credentials and do not expose secrets or unnecessary upstream details.
- Gemini remains optional assistant functionality and must load configuration at request time or through validated startup configuration.

## Runtime and type safety

TypeScript becomes the backend source of truth, with one documented build step producing the runtime JavaScript used by local development and Vercel. Generated API declarations are built as part of installation/build. The current typecheck failures must be resolved rather than hidden with broad casts.

## Encoding and demo labeling

All source files and user-visible copy will be normalized to UTF-8. Known mojibake patterns will be rejected by an automated check. Simulated ABHA, OTP, facility, integrity, and government adapter behavior will be labeled as demo/synthetic wherever users could mistake it for a live government service.

## Verification

Each phase adds focused tests before implementation and runs the full test suite afterward. Final verification includes:

- unit/API tests for session lifecycle, authorization, validation, transactions, and rate limits;
- cross-user access denial tests;
- booking capacity and concurrent-write tests;
- Sarvam request/no-request tests for TTS mute and chat-mic override;
- UTF-8/missing-translation checks;
- `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm runtime:check`;
- browser E2E checks for onboarding, user switching, booking, voice input, and TTS controls.

The final report will distinguish verified behavior from demo-only or deployment-dependent behavior.
