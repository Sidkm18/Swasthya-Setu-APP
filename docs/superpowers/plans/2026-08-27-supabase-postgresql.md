# Supabase PostgreSQL Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a PostgreSQL repository adapter so `DATABASE_URL` can point to Supabase while SQLite remains the local/test adapter.

**Architecture:** Preserve the existing repository collection and transaction interfaces, selecting a PostgreSQL or SQLite implementation from the database URL scheme. PostgreSQL will use parameterized queries, a bounded `pg` pool, the existing schema semantics, and JSON payload columns for compatibility.

**Tech Stack:** Node.js ESM, `pg`, PostgreSQL, SQLite, Node test runner, TypeScript declaration facades, pnpm.

**Spec:** `docs/superpowers/specs/2026-08-27-supabase-postgresql-design.md`

## Global Constraints

- Never write the supplied database password to tracked files, documentation, tests, logs, or commits.
- Keep SQLite behavior and isolated test harnesses working.
- Use parameterized SQL for every value.
- Do not seed or reset a non-empty remote database automatically.
- Keep current uncommitted Task 5 files and SQLite runtime artifacts scoped separately.
- Do not deploy or push external changes without separate authorization.

---

### Task 1: Add PostgreSQL schema and adapter contract tests

**Files:**
- Create: `shared/db/schema.postgres.sql`
- Create: `tests/postgres-repository.test.mjs`
- Modify: `package.json`
- Modify: `pnpm-lock.yaml`

**Interfaces:**
- Produces `PostgresRepository` with the same collection methods and transaction methods as the current SQLite repository.
- Produces `resolvePostgresConfig({ databaseUrl, env })` with redacted error messages.

- [ ] **Step 1: Add `pg` and a redacted URL/config test**

Test URL scheme selection, missing URL rejection in production, and ensure assertion output never includes the password.

- [ ] **Step 2: Run the focused test and confirm it fails**

Run `node --test tests/postgres-repository.test.mjs`.
Expected: FAIL because the PostgreSQL module/schema does not exist.

- [ ] **Step 3: Create the PostgreSQL schema**

Translate `shared/db/schema.sql` to PostgreSQL types and syntax, preserving all table names, primary/foreign keys, indexes, and the partial unique index on `bookings.active_identity_key`.

- [ ] **Step 4: Install the dependency and implement config parsing**

Add `pg`, parse `postgres://` and `postgresql://` using `URL`, set SSL for remote Supabase hosts, and redact credentials in all thrown errors.

- [ ] **Step 5: Run config/schema tests**

Run `pnpm install --lockfile-only` followed by `node --test tests/postgres-repository.test.mjs`.
Expected: URL/config and schema checks pass; live database checks remain skipped when no explicit database URL is configured.

- [ ] **Step 6: Commit the dependency and schema foundation**

```bash
git add package.json pnpm-lock.yaml shared/db/schema.postgres.sql tests/postgres-repository.test.mjs
git commit -m "feat: add Supabase PostgreSQL schema foundation"
```

### Task 2: Implement the PostgreSQL repository and adapter selection

**Files:**
- Create: `shared/db/postgresRepository.js`
- Create: `shared/db/postgresRepository.ts`
- Modify: `shared/db/sqliteRepository.js`
- Modify: `shared/db/sqliteRepository.ts`
- Modify: `shared/runtimeData.js`
- Modify: `shared/runtimeData.ts`
- Modify: `scripts/migrate-db.mjs`
- Modify: `scripts/seed-demo.mjs`
- Modify: `scripts/reset-demo.mjs`
- Test: `tests/postgres-repository.test.mjs`

**Interfaces:**
- `openPostgresRepository(options): Repository`
- `resolvePostgresConfig(options): RepositoryConfig`
- `openRepository(options)` dispatches PostgreSQL for PostgreSQL URLs and SQLite otherwise.

- [ ] **Step 1: Extend tests for repository parity**

Add tests for migration, empty-database seed, persistence after a second repository instance, transaction rollback, numeric IDs, JSON payload round-tripping, and reverse-order stale-row deletion.

- [ ] **Step 2: Run the extended test and confirm the adapter is missing**

Run `node --test tests/postgres-repository.test.mjs`.
Expected: FAIL at PostgreSQL repository import/dispatch.

- [ ] **Step 3: Implement parameterized PostgreSQL collection operations**

Implement list/find/insert/upsert/replace-all/next-numeric-id using explicit table metadata and `pg` parameters. Preserve row normalization and JSON payload conversion from the SQLite adapter.

- [ ] **Step 4: Implement transaction snapshot and flush behavior**

Use one client transaction with `BEGIN`, load the repository state, execute the callback, upsert changed rows, delete stale rows in reverse dependency order, then `COMMIT`; issue `ROLLBACK` on every failure.

- [ ] **Step 5: Dispatch from `openRepository()` and preserve cache isolation**

Choose the adapter by URL scheme, include the full database target in the cache key, and leave `sqlite:`/`file:` behavior unchanged. Update TypeScript declarations without making TypeScript import runtime JavaScript through a circular alias.

- [ ] **Step 6: Update database lifecycle scripts**

Make migrate/seed/reset call the selected repository. `seedIfEmpty` must inspect the selected database and never overwrite a non-empty Supabase database.

- [ ] **Step 7: Run focused and existing storage tests**

Run `node --test tests/postgres-repository.test.mjs tests/storage.test.mjs` and `pnpm runtime:check`.
Expected: all local tests pass; PostgreSQL live tests skip unless explicitly configured.

- [ ] **Step 8: Commit the adapter**

```bash
git add shared/db shared/runtimeData.* scripts tests/postgres-repository.test.mjs
git commit -m "feat: support PostgreSQL repository storage"
```

### Task 3: Configure Supabase locally and document operator setup

**Files:**
- Create locally only: `.env.local` or `.env`
- Modify: `.gitignore`
- Modify: `.env.example`
- Modify: `README.md`
- Modify: `scripts/verify-runtime.mjs`
- Test: `tests/postgres-repository.test.mjs`

- [ ] **Step 1: Add environment-file protections and redacted documentation**

Ensure `.env`, `.env.local`, and `.env.*.local` are ignored. Document `DATABASE_URL=postgresql://postgres:<password>@<project-ref>.supabase.co:5432/postgres` without the real credential, plus SSL and migration commands.

- [ ] **Step 2: Add an explicit live smoke-test gate**

Run live PostgreSQL checks only when `SUPABASE_DATABASE_URL` is explicitly set or when the caller opts into `DATABASE_URL` testing. Use a uniquely named temporary table/schema and clean it up; never call reset against the application tables.

- [ ] **Step 3: Configure the supplied URL without echoing it**

Write the connection string into the ignored local environment file through a protected local operation, then verify only host/database/user metadata and connectivity status—not the URL or password.

- [ ] **Step 4: Run migration and non-destructive live smoke test**

Run `pnpm db:migrate` and the gated smoke test. Confirm table creation and a temporary round-trip, then inspect only row counts/health status.

- [ ] **Step 5: Commit documentation and ignore rules only**

```bash
git add .gitignore .env.example README.md scripts/verify-runtime.mjs tests/postgres-repository.test.mjs
git commit -m "docs: configure Supabase PostgreSQL runtime"
```

### Task 4: Final verification and handoff

**Files:**
- Modify only files required by failing verification.
- Test: `tests/*.test.mjs`

- [ ] **Step 1: Run the complete local verification set**

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm runtime:check
git diff --check
```

- [ ] **Step 2: Resolve only PostgreSQL integration regressions**

Keep unrelated Task 5 failures and runtime SQLite artifacts out of the PostgreSQL commits; report them separately rather than masking them.

- [ ] **Step 3: Verify secret hygiene**

Run `git grep` for the project password and inspect staged diffs. The password must have zero tracked matches and the local env file must remain ignored.

- [ ] **Step 4: Report connection status accurately**

Separate: adapter implemented, local Supabase connectivity verified, schema migration status, tests passed, existing unrelated failures, and any deployment requirement for `DATABASE_URL`.
