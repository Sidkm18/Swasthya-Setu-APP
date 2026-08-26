# Production Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the Swasthya Setu demo into a user-isolated, validated, durable, testable application without adding a conventional login page.

**Architecture:** Keep a no-login-page demo experience with a seeded demo user, sign-out, and simulated-OTP demo-user creation. Use a signed HttpOnly session for ownership checks, repository interfaces over transactional storage, shared request schemas, and one TypeScript backend source of truth. Keep Sarvam keys server-side and treat ABHA, integrity, facilities, and OTP as explicitly demo/synthetic unless a live integration is configured.

**Tech Stack:** React 19, Vite, Zustand, TanStack Query, Node.js/Vercel serverless handlers, TypeScript, SQLite for local development, durable database adapter for deployment, Zod schemas, Sarvam STT/TTS, and Node test runner.

**Spec:** `docs/superpowers/specs/2026-08-26-production-hardening-design.md`

## Global Constraints

- No login page will be added.
- The simulated OTP is not identity verification and must remain disabled for a public production deployment unless replaced by a real OTP provider.
- Resource IDs alone are never sufficient authorization.
- Runtime writes will not modify tracked repository data or rely on serverless filesystem persistence.
- Capacity reservation and booking creation will be atomic.
- Sarvam API keys remain server-side.
- TypeScript becomes the backend source of truth.
- All source files and user-visible copy will be normalized to UTF-8.
- The final report will distinguish verified behavior from demo-only or deployment-dependent behavior.

---

### Task 1: Establish testable demo identity and session lifecycle

**Files:**
- Create: `shared/authSchemas.ts`
- Create: `shared/authService.ts`
- Modify: `shared/authSession.ts`, `shared/authSession.js`
- Modify: `server/mockApiHandler.ts`, `server/mockApiHandler.js`
- Modify: `src/App.tsx`, `src/pages/Settings.tsx`
- Test: `tests/demo-auth.test.mjs`
- Modify: `.env.example`, `README.md`

**Interfaces:**
- `createDemoUser(input: { name: string; phone: string; otp: string }): UserProfile`
- `requestDemoOtp(input: { name: string; phone: string }): { challengeId: string; demoOtp: string; expiresAt: string }`
- `verifyDemoOtp(input: { challengeId: string; otp: string }): { userId: string; token: string }`
- `getRequestSession(req): { userId: string; role: string } | null`
- `DEMO_MODE=true` enables demo bootstrap and simulated OTP routes.

- [ ] **Step 1: Write failing tests** for demo-mode-only bootstrap, OTP expiry/one-time use, valid session creation, invalid input rejection, sign-out cookie clearing, and a second created user receiving a distinct user ID.
- [ ] **Step 2: Run `node tests/demo-auth.test.mjs`** and confirm failures are caused by missing lifecycle behavior.
- [ ] **Step 3: Implement Zod-backed name/phone/OTP schemas and a short-lived in-memory challenge store for local/demo execution.** Generate a six-digit OTP, return it only in a clearly labelled demo response, hash/compare OTP values, expire challenges, and cap attempts.
- [ ] **Step 4: Require a stable `AUTH_SECRET` in non-demo production, keep the signed HttpOnly cookie, and add explicit `POST /api/auth/sign-out`, `POST /api/auth/demo-otp/request`, and `POST /api/auth/demo-otp/verify` routes.** Keep `POST /api/auth/demo-session` behind `DEMO_MODE`.
- [ ] **Step 5: Add Settings account controls without a login page.** Include “Sign out” and “Create demo user”; after verification invalidate queries and enter the new session.
- [ ] **Step 6: Run the focused test and `pnpm test`; confirm all existing tests still pass.**
- [ ] **Step 7: Commit:** `git add shared/authSchemas.ts shared/authService.ts shared/authSession.ts shared/authSession.js server/mockApiHandler.ts server/mockApiHandler.js src/App.tsx src/pages/Settings.tsx tests/demo-auth.test.mjs .env.example README.md && git commit -m "feat: add isolated demo user sessions"`

### Task 2: Enforce ownership on every user-owned API path

**Files:**
- Modify: `server/mockApiHandler.ts`, `server/mockApiHandler.js`
- Modify: `shared/appointmentWorkflow.ts`, `shared/appointmentWorkflow.js`
- Test: `tests/authorization.test.mjs`

**Interfaces:**
- `getOwnedChild(db, sessionUserId, childId): ChildRow | null`
- `getOwnedBooking(db, sessionUserId, bookingId): BookingRow | null`
- `getOwnedChildren(db, sessionUserId): ChildRow[]`
- User-scoped assistant persistence accepts `userId` and stores `user_id`.

- [ ] **Step 1: Write failing cross-user tests** covering children, dashboard, records, schedules, bookings, assistant child context, assistant messages, and child deletion.
- [ ] **Step 2: Run `node tests/authorization.test.mjs`** and confirm another user can currently reach at least one unscoped path.
- [ ] **Step 3: Add shared ownership helpers and apply them before every read/mutation.** Filter dashboard children, resolve assistant child only from the current owner, scope bookings and messages, and reject foreign IDs with 404/403 without revealing existence.
- [ ] **Step 4: Make `createBookingRow` receive the authenticated user and resolve the parent from that user, never `db.users[0]`.
- [ ] **Step 5: Add ownership tests for valid access, foreign access denial, and no data in assistant context for foreign children.
- [ ] **Step 6: Run focused authorization tests and `pnpm test`.
- [ ] **Step 7: Commit:** `git add server shared tests/authorization.test.mjs && git commit -m "fix: enforce user ownership across APIs"`

### Task 3: Introduce durable repository storage and migrations

**Files:**
- Create: `shared/db/schema.sql`
- Create: `shared/db/sqliteRepository.ts`, `shared/db/sqliteRepository.js`
- Create: `scripts/migrate-db.mjs`, `scripts/seed-demo.mjs`, `scripts/reset-demo.mjs`
- Modify: `shared/runtimeData.ts`, `shared/runtimeData.js`, `shared/jsonStore.js`
- Modify: `server/mockApiHandler.ts`, `server/mockApiHandler.js`
- Modify: `package.json`, `pnpm-lock.yaml`, `.env.example`, `README.md`
- Test: `tests/storage.test.mjs`

**Interfaces:**
- `openRepository(config): Repository`
- `Repository.transaction(fn)`
- `Repository.users`, `Repository.children`, `Repository.bookings`, `Repository.slots`, `Repository.vaccineRecords`, `Repository.messages`, and integrity repositories expose typed CRUD methods.
- `DATABASE_URL` selects the durable deployment adapter; `SQLITE_DATABASE_PATH` selects local SQLite.

- [ ] **Step 1: Write failing storage tests** for migration, seed/reset, persistence across process reads, rollback, and concurrent transaction serialization.
- [ ] **Step 2: Run `node tests/storage.test.mjs`** and verify the new repository is absent.
- [ ] **Step 3: Add the schema and local SQLite repository.** Include user ownership columns, foreign keys, unique indexes for active booking identity, and indexes on ownership/date lookups.
- [ ] **Step 4: Add seed/reset scripts** that copy seed data into the database without writing back to tracked `data/*.json` files.
- [ ] **Step 5: Route active API JavaScript through the repository, then update TypeScript source and generated runtime together.
- [ ] **Step 6: Add a deployment adapter boundary** with a clear startup error when `DATABASE_URL` is missing outside local/demo mode. Do not claim Vercel persistence without a configured durable database.
- [ ] **Step 7: Run storage tests, `pnpm test`, and a local restart persistence check.
- [ ] **Step 8: Commit:** `git add shared/db shared/runtimeData.* shared/jsonStore.js server scripts package.json pnpm-lock.yaml .env.example README.md tests/storage.test.mjs && git commit -m "feat: add transactional repository storage"`

### Task 4: Validate requests and make booking capacity atomic

**Files:**
- Create: `shared/requestSchemas.ts`, `shared/requestSchemas.js`
- Modify: `shared/appointmentWorkflow.ts`, `shared/appointmentWorkflow.js`
- Modify: `server/mockApiHandler.ts`, `server/mockApiHandler.js`
- Test: `tests/booking-integrity.test.mjs`

**Interfaces:**
- `parseJsonBody(req, schema, options): Promise<unknown>` rejects malformed/oversized bodies.
- `createBooking(input, sessionUserId)` validates IDs, dates, times, ownership, and capacity inside one repository transaction.
- `reserveSlotOrThrow(slotKey, capacity)` either increments availability or returns a typed capacity error.

- [ ] **Step 1: Write failing tests** for invalid child/date/time/center/vaccine, foreign child, full slot, duplicate active booking, and concurrent booking attempts.
- [ ] **Step 2: Run `node tests/booking-integrity.test.mjs`** and verify the current handler accepts at least one invalid/full-slot request.
- [ ] **Step 3: Add schemas for profile, child, vaccine completion, booking, reschedule, assistant, integrity reading, and voice payloads.** Limit strings, reject unknown critical IDs, validate ISO dates, and constrain language/gender/status values.
- [ ] **Step 4: Replace unbounded `parseBody` with a byte-limited parser** and return 413 for oversized requests.
- [ ] **Step 5: Move booking plus slot reservation into one transaction with capacity and duplicate checks.
- [ ] **Step 6: Add idempotency support using a client request key for booking creation.
- [ ] **Step 7: Run focused tests, full tests, and a repeated concurrent booking probe.
- [ ] **Step 8: Commit:** `git add shared/requestSchemas.* shared/appointmentWorkflow.* server tests/booking-integrity.test.mjs && git commit -m "fix: validate bookings and enforce slot capacity"`

### Task 5: Secure Sarvam, hardware, and integrity integrations

**Files:**
- Create: `shared/rateLimit.ts`, `shared/rateLimit.js`
- Modify: `server/mockApiHandler.ts`, `server/mockApiHandler.js`
- Modify: `shared/hardwareMiddleware.ts`, `shared/hardwareMiddleware.js`
- Modify: `src/lib/voice.ts`, `src/components/SwasthyaSewaGuide.tsx`
- Test: `tests/integration-security.test.mjs`

**Interfaces:**
- `enforceRateLimit(key, policy): { allowed: boolean; retryAfterSeconds: number }`
- `requireSession(req): Session`
- `verifyGatewayRequest(req): boolean`
- `fetchSarvamAudio(..., ignoreTtsPreference = false)` retains the chat-mic exception while ordinary muted TTS remains request-free.

- [ ] **Step 1: Write failing tests** for unauthenticated Sarvam rejection, oversized audio/text, TTS mute no-request behavior, chat-mic override, public integrity read policy, blocked integrity mutation, and hardware credential failure.
- [ ] **Step 2: Run `node tests/integration-security.test.mjs`** and confirm current public routes are reachable.
- [ ] **Step 3: Require sessions for STT/TTS and apply per-session/IP rate limits, text/audio limits, timeout handling, and `Retry-After` responses.** Keep API keys server-side and avoid exposing upstream response bodies.
- [ ] **Step 4: Require a signed gateway key for sensor ingestion and configured integration credentials for hardware proxy routes.** Make public integrity reads and demo mutations explicit `DEMO_MODE` behavior.
- [ ] **Step 5: Load Gemini configuration through a request-time getter or validated startup config, matching Sarvam’s dynamic configuration behavior.
- [ ] **Step 6: Run focused tests, Sarvam tests, and a local request-count probe confirming muted ordinary TTS makes zero upstream requests.
- [ ] **Step 7: Commit:** `git add shared/rateLimit.* shared/hardwareMiddleware.* server src/lib/voice.ts src/components/SwasthyaSewaGuide.tsx tests/integration-security.test.mjs && git commit -m "fix: secure external integration routes"`

### Task 6: Consolidate TypeScript runtime and clear typecheck failures

**Files:**
- Modify: `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `lib/tsconfig.json`
- Modify: `api/handler.js`, `server/mockApiHandler.js`, `shared/*.js`
- Modify: corresponding `.ts` source files
- Modify: `src/components/ui/button.tsx`, `src/components/ui/alert-dialog.tsx`, `src/components/ui/calendar.tsx`, `src/components/ui/pagination.tsx`
- Modify: `src/lib/i18n.ts`, affected page/component files
- Test: `tests/type-runtime.test.mjs`

- [ ] **Step 1: Write a failing runtime/type test** that builds the API client declarations and asserts the active Vercel entry is generated from the TypeScript backend source.
- [ ] **Step 2: Run `pnpm typecheck` and capture the current errors** as the baseline.
- [ ] **Step 3: Add a deterministic workspace build order** so `lib/dist` declarations exist before the app typecheck, then make Vercel/local runtime consume the generated backend artifact or a documented TypeScript emission step.
- [ ] **Step 4: Resolve current errors without broad casts:** export `buttonVariants`, type API-client callback values, correct assistant action-data predicates, remove invalid `playsInline` assignment, narrow possibly undefined voice values, and add missing translation keys.
- [ ] **Step 5: Run `pnpm typecheck`, `pnpm build`, `pnpm runtime:check`, and the runtime/type test.
- [ ] **Step 6: Commit:** `git add package.json pnpm-workspace.yaml tsconfig.json lib/tsconfig.json api server shared src tests/type-runtime.test.mjs && git commit -m "refactor: unify typed application runtime"`

### Task 7: Normalize encoding and label all simulated integrations

**Files:**
- Modify: `src/pages/ABHA.tsx`, `src/pages/Emergency.tsx`, `src/pages/Guidance.tsx`, `src/pages/PinStatus.tsx`, `src/pages/Home.tsx`, `src/pages/Onboarding.tsx`
- Modify: `src/components/SwasthyaSewaGuide.tsx`, `src/components/SwasthyaSewaChatPanel.tsx`, `src/lib/i18n.ts`, `src/lib/assistantLocale.ts`, `src/lib/voicePrompts.ts`
- Modify: `README.md`
- Create: `scripts/check-utf8.mjs`
- Test: `tests/encoding-labels.test.mjs`

- [ ] **Step 1: Write failing checks** that reject known mojibake sequences and require explicit demo labels for OTP/ABHA, synthetic integrity, facility seed data, and unimplemented government adapters.
- [ ] **Step 2: Run the checks** and record all affected files.
- [ ] **Step 3: Convert corrupted literals to valid UTF-8** while preserving intended language/script and punctuation.
- [ ] **Step 4: Change ABHA/OTP UI copy** to state “Demo only — not a real ABHA ID” and “Demo OTP — not identity verification”; add the same scope to README.
- [ ] **Step 5: Run encoding/label tests and scan the repository for remaining known mojibake.
- [ ] **Step 6: Commit:** `git add src scripts/check-utf8.mjs README.md tests/encoding-labels.test.mjs && git commit -m "fix: normalize copy encoding and demo labels"`

### Task 8: Add end-to-end regression coverage and complete verification

**Files:**
- Create: `tests/e2e/demo-user-flow.spec.ts`
- Create: `tests/e2e/booking-flow.spec.ts`
- Create: `tests/e2e/voice-controls.spec.ts`
- Modify: `package.json`, `README.md`
- Modify: all focused tests from Tasks 1–7 as failures reveal missing assertions

- [ ] **Step 1: Add browser tests** for seeded demo bootstrap, sign-out, demo-user creation, child isolation, booking/capacity behavior, TTS toggle, chat-mic TTS exception, and encoding-sensitive UI text.
- [ ] **Step 2: Run browser tests against the local dev server** and capture failures with route/request evidence.
- [ ] **Step 3: Fix only defects demonstrated by the browser tests, keeping each fix in the relevant task boundary.
- [ ] **Step 4: Run the complete verification command set:**

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm runtime:check
pnpm exec playwright test tests/e2e
git diff --check
```

- [ ] **Step 5: Verify no tracked seed data changed during tests and confirm deployment environment requirements in `.env.example` and README.
- [ ] **Step 6: Produce a final report separating passed checks, demo-only behavior, deployment-dependent behavior, and remaining known warnings.
- [ ] **Step 7: Commit:** `git add tests package.json README.md && git commit -m "test: verify hardened demo workflows"`
