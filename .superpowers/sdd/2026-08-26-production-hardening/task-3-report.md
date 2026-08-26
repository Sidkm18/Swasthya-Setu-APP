# Task 3 implementation report

## Result

Implemented durable repository storage and committed it in the shared repository.

## Changes

- Added `shared/db/schema.sql` and a SQLite-backed repository at `shared/db/sqliteRepository.js` with a TypeScript entrypoint at `shared/db/sqliteRepository.ts`.
- Replaced runtime JSON persistence with repository-backed reads and serialized transactional writes while keeping `data/*.json` as bootstrap/reset seed fixtures only.
- Added `scripts/migrate-db.mjs`, `scripts/seed-demo.mjs`, and `scripts/reset-demo.mjs`, plus `package.json` scripts for database lifecycle commands.
- Added a startup configuration boundary that requires `DATABASE_URL` outside local/demo mode and supports local SQLite through `SQLITE_DATABASE_PATH`.
- Updated `shared/runtimeData.*`, `shared/jsonStore.js`, `shared/authService.*`, `shared/appointmentWorkflow.*`, and `server/mockApiHandler.*` to read/write through the repository-backed storage path.
- Migrated the backend tests to isolated temp SQLite harnesses and added `tests/storage.test.mjs` for migration, reset, persistence, rollback, serialization, malformed seed handling, and production-config failure coverage.
- Updated `.env.example`, `README.md`, and `scripts/verify-runtime.mjs` to describe the SQLite runtime and durable-storage requirement accurately.

## Verification

- `node --test tests/storage.test.mjs` — passed.
- `node --test tests/storage.test.mjs tests/demo-auth.test.mjs tests/authorization.test.mjs tests/onboarding-auth.test.mjs tests/integrity.test.mjs` — passed.
- `node --test tests/*.test.mjs` — passed, 14/14.
- `pnpm test` — passed, 14/14.
- `pnpm runtime:check` — passed.
- `pnpm build` — passed with the pre-existing sourcemap warnings from Radix-generated component maps and the existing large-chunk warning.
- Restart persistence check — covered by `tests/storage.test.mjs` spawning separate Node processes against the same SQLite database path.
- `git diff --check` — passed before commit.

## Concerns

- The production storage boundary now fails closed without `DATABASE_URL`, but the only implemented durable adapter in this task is SQLite/file-backed storage. A hosted remote adapter is still future work.
- The TypeScript repository entrypoint currently re-exports the committed JavaScript repository implementation for parity; Task 6 is still responsible for making TypeScript the backend runtime source of truth.
- The unrelated dirty `data/integrity_devices.json` worktree change was preserved and must stay out of the Task 3 commit.

## Fix round 1

- Replaced the normal transaction flush path in `shared/db/sqliteRepository.js` with row-wise upserts plus reverse-order stale-row deletes, so editing `users` no longer wipes dependent `children`, `bookings`, `conversations`, or `messages` unless those parent rows are intentionally removed.
- Fixed `file:` `DATABASE_URL` parsing so relative paths resolve from the repository runtime base instead of the filesystem root, matching `sqlite:` relative-path behavior.
- Replaced the circular self-reexport in `shared/db/sqliteRepository.ts` with an explicit declaration-only TypeScript facade that matches the JavaScript runtime API without changing runtime behavior.
- Extended `tests/storage.test.mjs` with regressions for dependent-row preservation, relative `file:` URL resolution, and focused TypeScript entrypoint compilation.

### Fix round 1 verification

- Red run before fixes: `node --test tests/storage.test.mjs` — failed on dependent-row preservation, relative `file:` URL resolution, and the focused TS entrypoint compile check.
- Green run after fixes: `node --test tests/storage.test.mjs` — passed, 10/10.
- Focused TS verification: `pnpm exec tsc --noEmit --pretty false shared/db/sqliteRepository.ts` — passed.
- Requested repo-wide check: `pnpm typecheck` — still fails on pre-existing Task 6 and app-level TypeScript issues, but it no longer reports any `shared/db/sqliteRepository.ts` circular alias errors.
- Requested build check: `pnpm build` — passed with the same pre-existing sourcemap and large-chunk warnings.
