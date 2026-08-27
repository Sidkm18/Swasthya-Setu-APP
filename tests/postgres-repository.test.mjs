import assert from "node:assert/strict";
import test from "node:test";

const { resolvePostgresConfig } = await import("../shared/db/postgresRepository.js");

test("PostgreSQL config accepts Supabase URLs without exposing credentials", () => {
  const config = resolvePostgresConfig({
    databaseUrl: "postgresql://postgres:secret-password@example.supabase.co:5432/postgres",
  });

  assert.equal(config.databaseName, "postgres");
  assert.equal(config.host, "example.supabase.co");
  assert.equal(config.ssl, true);
  assert.equal(config.redactedUrl, "postgresql://postgres:[redacted]@example.supabase.co:5432/postgres");
  assert.doesNotMatch(config.redactedUrl, /secret-password/);
});

test("PostgreSQL config rejects malformed URLs with redacted errors", () => {
  assert.throws(
    () => resolvePostgresConfig({ databaseUrl: "postgresql://postgres:secret-password" }),
    (error) => {
      assert.doesNotMatch(String(error), /secret-password/);
      return /host|URL/i.test(String(error));
    },
  );
});

test("repository configuration selects PostgreSQL without trying to parse it as SQLite", async () => {
  const { resolveRepositoryConfig } = await import("../shared/db/sqliteRepository.js");
  const config = resolveRepositoryConfig({
    databaseUrl: "postgresql://postgres:secret-password@example.supabase.co:5432/postgres",
    demoMode: true,
  });
  assert.equal(config.adapter, "postgres");
  assert.equal(config.databasePath, null);
  assert.equal(config.databaseUrl.includes("secret-password"), true);
});

test("PostgreSQL live smoke test is opt-in", { skip: !process.env.SUPABASE_DATABASE_URL }, async () => {
  const { openPostgresRepository } = await import("../shared/db/postgresRepository.js");
  const repository = openPostgresRepository({ databaseUrl: process.env.SUPABASE_DATABASE_URL, autoSeed: false });
  await repository.initialize();
  assert.ok(repository.config.databaseName);
  await repository.close();
});
