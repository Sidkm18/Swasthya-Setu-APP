# Supabase PostgreSQL Integration Design

## Goal

Connect the existing Swasthya Setu repository-backed application to the supplied Supabase PostgreSQL database while retaining SQLite for local development and isolated tests.

## Scope and boundaries

- `DATABASE_URL` selects PostgreSQL for `postgresql://` and `postgres://` URLs.
- SQLite remains the default for local development and test harnesses.
- The existing repository collection and transaction interfaces remain unchanged so API behavior does not change when the adapter changes.
- The PostgreSQL adapter uses parameterized SQL only and stores the existing JSON payload alongside indexed columns.
- The schema is PostgreSQL-compatible and preserves the current tables, foreign keys, indexes, and active-booking uniqueness rule.
- Migration creates tables/indexes; seed and reset operate through the repository interface.
- The database password is supplied only through an ignored local environment file or deployment secret. It is never written to source, documentation, test fixtures, logs, or commits.

## Configuration and safety

- Add `pg` as a runtime dependency.
- Parse the URL with the standard `URL` class and redact credentials in errors.
- Require `DATABASE_URL` outside local/demo mode as today.
- Do not automatically seed a non-empty remote database. The existing `autoSeed` behavior may seed only an empty database, and explicit seed/reset commands remain operator actions.
- Use a bounded connection pool, parameterized queries, and transaction rollback on errors.
- Support Supabase’s PostgreSQL endpoint through the normal PostgreSQL wire protocol; SSL is enabled for remote connections unless explicitly disabled for local tests.

## Adapter design

Add a PostgreSQL repository implementing the same collection methods as the SQLite repository. Share table metadata, row normalization, seed mapping, and schema semantics where practical, but keep database-specific SQL in the adapter files. `openRepository()` selects the adapter from the URL scheme and cache keys include the adapter/database target.

The PostgreSQL transaction loads a consistent snapshot, exposes the same transaction collection API, and flushes changed rows inside one SQL transaction. Upserts use `ON CONFLICT` keyed by the table primary key; stale rows are deleted in reverse dependency order. Numeric IDs continue to be generated from the current maximum value for compatibility with existing seed data.

## Verification

- Unit tests cover URL selection/redaction, PostgreSQL schema initialization, seed/reset, persistence across processes, rollback, and repository collection parity.
- A live smoke test runs only when an explicitly supplied `SUPABASE_DATABASE_URL` or `DATABASE_URL` is present; it creates an isolated temporary table/schema or uses a clearly named test database and must not reset user data.
- Existing SQLite tests continue to pass.
- Final checks include focused database tests, full tests, typecheck, build, runtime check, and diff hygiene.
