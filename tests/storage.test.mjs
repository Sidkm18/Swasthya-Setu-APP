import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = new URL("..", import.meta.url);
const repoRootPath = fileURLToPath(repoRoot);
const repositoryModuleUrl = new URL("../shared/db/sqliteRepository.js", import.meta.url);

function createTempDir(prefix) {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cloneSeedData(targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const fileName of [
    "users.json",
    "children.json",
    "vaccines.json",
    "vaccine_records.json",
    "centers.json",
    "bookings.json",
    "slots.json",
    "conversations.json",
    "messages.json",
    "integrity_batches.json",
    "integrity_vials.json",
    "integrity_devices.json",
    "integrity_readings.json",
    "integrity_anomalies.json",
    "integrity_provenance.json",
    "integrity_verifications.json",
  ]) {
    writeFileSync(path.join(targetDir, fileName), readFileSync(new URL(`../data/${fileName}`, import.meta.url)));
  }
}

function runNodeScript(scriptPath, env) {
  execFileSync(process.execPath, [scriptPath], {
    cwd: repoRoot,
    env: {
      ...process.env,
      DATABASE_URL: "",
      ...env,
    },
    stdio: "pipe",
  });
}

test("sqlite repository module exists", async () => {
  assert.equal(existsSync(repositoryModuleUrl), true);
});

test("migrate, seed, and reset work against a configured sqlite database", async () => {
  const tempDir = createTempDir("swasthya-storage-");
  const databasePath = path.join(tempDir, "demo.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  writeFileSync(path.join(tempDir, ".keep"), "");
  rmSync(seedDataDir, { recursive: true, force: true });
  cloneSeedData(seedDataDir);

  const { openRepository } = await import("../shared/db/sqliteRepository.js");
  const repository = openRepository({ databasePath, seedDataDir, demoMode: true });

  runNodeScript("scripts/migrate-db.mjs", {
    SQLITE_DATABASE_PATH: databasePath,
    SWASTHYA_SEED_DATA_DIR: seedDataDir,
    DEMO_MODE: "true",
  });

  let users = await repository.users.list();
  assert.equal(users.length, 0);

  runNodeScript("scripts/seed-demo.mjs", {
    SQLITE_DATABASE_PATH: databasePath,
    SWASTHYA_SEED_DATA_DIR: seedDataDir,
    DEMO_MODE: "true",
  });

  users = await repository.users.list();
  const children = await repository.children.list();
  assert.ok(users.length > 0);
  assert.ok(children.length > 0);

  await repository.transaction(async (tx) => {
    const rows = await tx.users.list();
    await tx.users.replaceAll(rows.filter((row) => row.id !== rows[0].id));
  });
  assert.equal((await repository.users.list()).length, users.length - 1);

  runNodeScript("scripts/reset-demo.mjs", {
    SQLITE_DATABASE_PATH: databasePath,
    SWASTHYA_SEED_DATA_DIR: seedDataDir,
    DEMO_MODE: "true",
  });

  assert.equal((await repository.users.list()).length, users.length);
  rmSync(tempDir, { recursive: true, force: true });
});

test("repository persists data across separate process reads", async () => {
  const tempDir = createTempDir("swasthya-storage-restart-");
  const databasePath = path.join(tempDir, "restart.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);

  runNodeScript("scripts/reset-demo.mjs", {
    SQLITE_DATABASE_PATH: databasePath,
    SWASTHYA_SEED_DATA_DIR: seedDataDir,
    DEMO_MODE: "true",
  });

  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
        import { openRepository } from "./shared/db/sqliteRepository.js";
        const repository = openRepository({
          databasePath: ${JSON.stringify(databasePath)},
          seedDataDir: ${JSON.stringify(seedDataDir)},
          demoMode: true,
        });
        await repository.transaction(async (tx) => {
          const users = await tx.users.list();
          const nextId = await tx.users.nextNumericId();
          await tx.users.insert({
            id: nextId,
            name: "Restart Parent",
            phone: "9999999999",
            language: "en",
            notifications_enabled: true,
            created_at: users[0].created_at,
          });
        });
      `,
    ],
    { cwd: repoRoot, stdio: "pipe" },
  );

  const persistedCount = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
        import { openRepository } from "./shared/db/sqliteRepository.js";
        const repository = openRepository({
          databasePath: ${JSON.stringify(databasePath)},
          seedDataDir: ${JSON.stringify(seedDataDir)},
          demoMode: true,
        });
        console.log((await repository.users.list()).length);
      `,
    ],
    { cwd: repoRoot, stdio: "pipe" },
  ).toString("utf8").trim();

  assert.match(persistedCount, /^\d+$/);
  assert.ok(Number(persistedCount) > 1);
  rmSync(tempDir, { recursive: true, force: true });
});

test("repository rolls back failed transactions", async () => {
  const tempDir = createTempDir("swasthya-storage-rollback-");
  const databasePath = path.join(tempDir, "rollback.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);

  const { openRepository } = await import("../shared/db/sqliteRepository.js");
  const repository = openRepository({ databasePath, seedDataDir, demoMode: true });
  await repository.resetFromSeed();

  const before = await repository.users.list();
  await assert.rejects(
    repository.transaction(async (tx) => {
      const nextId = await tx.users.nextNumericId();
      const users = await tx.users.list();
      await tx.users.insert({
        id: nextId,
        name: "Rollback Parent",
        phone: "9888888888",
        language: "en",
        notifications_enabled: true,
        created_at: users[0].created_at,
      });
      throw new Error("rollback");
    }),
    /rollback/,
  );

  assert.equal((await repository.users.list()).length, before.length);
  rmSync(tempDir, { recursive: true, force: true });
});

test("user-table updates preserve dependent rows for other tables", async () => {
  const tempDir = createTempDir("swasthya-storage-dependents-");
  const databasePath = path.join(tempDir, "dependents.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);

  const { openRepository } = await import("../shared/db/sqliteRepository.js");
  const repository = openRepository({ databasePath, seedDataDir, demoMode: true });
  await repository.resetFromSeed();

  const beforeChildren = await repository.children.list();
  const beforeBookings = await repository.bookings.list();
  const beforeConversations = await repository.conversations.list();
  const beforeMessages = await repository.messages.list();

  await repository.transaction(async (tx) => {
    const nextId = await tx.users.nextNumericId();
    await tx.users.insert({
      id: nextId,
      name: "Additional Demo Parent",
      phone: "9876500000",
      language: "en",
      notifications_enabled: true,
      created_at: new Date().toISOString(),
    });
  });

  assert.equal((await repository.children.list()).length, beforeChildren.length);
  assert.equal((await repository.bookings.list()).length, beforeBookings.length);
  assert.equal((await repository.conversations.list()).length, beforeConversations.length);
  assert.equal((await repository.messages.list()).length, beforeMessages.length);
  rmSync(tempDir, { recursive: true, force: true });
});

test("repository serializes concurrent transactions without lost updates", async () => {
  const tempDir = createTempDir("swasthya-storage-serial-");
  const databasePath = path.join(tempDir, "serial.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);

  const { openRepository } = await import("../shared/db/sqliteRepository.js");
  const repository = openRepository({ databasePath, seedDataDir, demoMode: true });
  await repository.resetFromSeed();

  const order = [];
  let allowFirstCommit = () => {};
  const waitForRelease = new Promise((resolve) => {
    allowFirstCommit = resolve;
  });

  const tx1 = repository.transaction(async (tx) => {
    order.push("tx1-start");
    const slots = await tx.slots.list();
    const target = slots[0];
    await tx.slots.replaceAll(
        slots.map((slot) => (slot.id === target.id ? { ...slot, booked: slot.booked + 1 } : slot)),
    );
    await waitForRelease;
    order.push("tx1-end");
  });

  await Promise.resolve();

  const tx2 = repository.transaction(async (tx) => {
    order.push("tx2-start");
    const slots = await tx.slots.list();
    const target = slots[0];
    await tx.slots.replaceAll(
      slots.map((slot) => (slot.id === target.id ? { ...slot, booked: slot.booked + 1 } : slot)),
    );
    order.push("tx2-end");
  });

  allowFirstCommit();
  await Promise.all([tx1, tx2]);

  const finalSlots = await repository.slots.list();
  assert.equal(finalSlots[0].booked >= 2, true);
  assert.deepEqual(order, ["tx1-start", "tx1-end", "tx2-start", "tx2-end"]);
  rmSync(tempDir, { recursive: true, force: true });
});

test("repository rejects malformed configured seed data clearly", async () => {
  const tempDir = createTempDir("swasthya-storage-malformed-");
  const databasePath = path.join(tempDir, "malformed.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);
  writeFileSync(path.join(seedDataDir, "users.json"), "{not json}\n", "utf8");

  const { openRepository } = await import("../shared/db/sqliteRepository.js");
  const repository = openRepository({ databasePath, seedDataDir, demoMode: true });

  await assert.rejects(repository.resetFromSeed(), /users\.json|malformed|invalid/i);
  rmSync(tempDir, { recursive: true, force: true });
});

test("relative file DATABASE_URL paths resolve inside the repository runtime directory", async () => {
  const { resolveRepositoryConfig } = await import("../shared/db/sqliteRepository.js");
  const config = resolveRepositoryConfig({
    databaseUrl: "file:.runtime/sqlite/test-file-url.sqlite",
    demoMode: true,
  });

  assert.equal(config.databasePath, path.join(repoRootPath, ".runtime", "sqlite", "test-file-url.sqlite"));
});

test("TypeScript sqlite repository entrypoint typechecks without circular aliases", async () => {
  execFileSync(
    "pnpm",
    ["exec", "tsc", "--noEmit", "--pretty", "false", "shared/db/sqliteRepository.ts"],
    {
      cwd: repoRoot,
      stdio: "pipe",
    },
  );
});

test("repository requires DATABASE_URL outside local or demo mode", async () => {
  const tempDir = createTempDir("swasthya-storage-prod-");
  const databasePath = path.join(tempDir, "prod.sqlite");
  const seedDataDir = path.join(tempDir, "seed");
  cloneSeedData(seedDataDir);

  const { resolveRepositoryConfig } = await import("../shared/db/sqliteRepository.js");
  assert.throws(
    () =>
      resolveRepositoryConfig({
        env: {
          NODE_ENV: "production",
          DEMO_MODE: "false",
          SQLITE_DATABASE_PATH: databasePath,
        },
        seedDataDir,
      }),
    /DATABASE_URL/i,
  );

  rmSync(tempDir, { recursive: true, force: true });
});
