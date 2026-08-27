import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;
const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const schemaSql = readFileSync(path.join(import.meta.dirname, "schema.postgres.sql"), "utf8");
const tableNames = ["users", "vaccines", "centers", "children", "bookings", "slots", "vaccineRecords", "conversations", "messages", "integrityBatches", "integrityVials", "integrityDevices", "integrityReadings", "integrityAnomalies", "integrityProvenance", "integrityVerifications"];
const tableSqlNames = Object.fromEntries(tableNames.map((name) => [name, name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)]));
const qualifiedTable = (name) => `swasthya_app.${tableSqlNames[name]}`;
const seedFileNames = Object.fromEntries(tableNames.map((name) => [name, name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) + ".json"]));
seedFileNames.vaccineRecords = "vaccine_records.json";
const clone = (value) => JSON.parse(JSON.stringify(value));
const syncBridgePath = path.join(repoRoot, "scripts", "postgres-sync-bridge.mjs");

function redactedUrl(url) {
  const parsed = new URL(url);
  return `${parsed.protocol}//${parsed.username}:[redacted]@${parsed.host}${parsed.pathname}${parsed.search}`;
}

export function resolvePostgresConfig(options = {}) {
  const databaseUrl = String(options.databaseUrl ?? options.env?.DATABASE_URL ?? process.env.DATABASE_URL ?? "").trim();
  if (!databaseUrl) throw new Error("A PostgreSQL DATABASE_URL is required.");
  let parsed;
  try { parsed = new URL(databaseUrl); } catch { throw new Error("DATABASE_URL is not a valid PostgreSQL URL."); }
  if (!/^postgres(ql)?:$/.test(parsed.protocol) || !parsed.hostname) throw new Error("DATABASE_URL must use postgres:// or postgresql:// and include a host.");
  const sslDisabled = String(options.env?.PGSSL ?? process.env.PGSSL ?? "").toLowerCase() === "disable";
  return { connectionString: databaseUrl, redactedUrl: redactedUrl(databaseUrl), host: parsed.hostname, databaseName: decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "postgres", ssl: !sslDisabled && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1", max: Number(options.env?.PGPOOL_MAX ?? process.env.PGPOOL_MAX ?? 5) || 5 };
}

function readSeedSnapshot(seedDataDir) {
  return Object.fromEntries(tableNames.map((name) => [name, JSON.parse(readFileSync(path.join(seedDataDir, seedFileNames[name]), "utf8").replace(/^\uFEFF/, ""))]));
}

function normalizedId(row) { return String(row?.id ?? row?.appointment_id ?? ""); }

function collection(tableName, state, dirty) {
  return {
    async list() { return clone(state[tableName]); },
    async findById(id) { return clone(state[tableName].find((row) => String(row.id) === String(id)) ?? null); },
    async replaceAll(rows) { state[tableName] = clone(rows); dirty.add(tableName); return clone(state[tableName]); },
    async insert(row) { state[tableName].push(clone(row)); dirty.add(tableName); return clone(row); },
    async upsert(row) { const index = state[tableName].findIndex((entry) => String(entry.id) === String(row.id)); if (index < 0) state[tableName].push(clone(row)); else state[tableName][index] = clone(row); dirty.add(tableName); return clone(row); },
    async nextNumericId() { return state[tableName].reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1; },
  };
}

function contextFromState(state, dirty) {
  const context = { state, flush: () => undefined };
  for (const name of tableNames) context[name] = collection(name, state, dirty);
  return context;
}

export class PostgresRepository {
  constructor(config) { this.config = config; this.pool = new Pool({ connectionString: config.connectionString, ssl: config.ssl ? { rejectUnauthorized: false } : false, max: config.max, connectionTimeoutMillis: 10000, allowExitOnIdle: true }); this.initialized = false; this.queue = Promise.resolve(); this.syncCache = new Map(); for (const name of tableNames) this[name] = this.readCollection(name); }
  async initialize() { if (this.initialized) return; try { await this.pool.query(schemaSql); this.initialized = true; } catch (error) { throw new Error(`PostgreSQL initialization failed for ${this.config.redactedUrl}: ${error instanceof Error ? error.message : "unknown error"}`); } }
  async close() { await this.pool.end(); }
  async readTable(name, client = this.pool) { const result = await client.query(`SELECT payload FROM ${qualifiedTable(name)} ORDER BY id`); return result.rows.map((row) => row.payload); }
  syncRead(name) { if (!this.syncCache.has(name)) this.syncCache.set(name, JSON.parse(execFileSync(process.execPath, [syncBridgePath], { input: JSON.stringify({ op: "read", table: name }), env: process.env, encoding: "utf8" }))); return clone(this.syncCache.get(name)); }
  syncReadAll() { if (!this.syncCache.size) { const snapshot = JSON.parse(execFileSync(process.execPath, [syncBridgePath], { input: JSON.stringify({ op: "readAll", tableNames }), env: process.env, encoding: "utf8" })); for (const name of tableNames) this.syncCache.set(name, snapshot[name]); } return Object.fromEntries(tableNames.map((name) => [name, clone(this.syncCache.get(name) ?? [])])); }
  readCollection(name) { return { list: () => this.runExclusive(() => this.readTable(name)), listSync: () => this.syncRead(name), findById: (id) => this.runExclusive(async () => { const result = await this.pool.query(`SELECT payload FROM ${qualifiedTable(name)} WHERE id = $1`, [String(id)]); return result.rows[0]?.payload ?? null; }), findByIdSync: (id) => this.syncRead(name).find((row) => String(row.id) === String(id)) ?? null, nextNumericId: () => this.runExclusive(async () => { const rows = await this.readTable(name); return rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1; }), nextNumericIdSync: () => this.syncRead(name).reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1 }; }
  runExclusive(fn) { const run = this.queue.then(fn, fn); this.queue = run.catch(() => undefined); return run; }
  async flush(client, state, dirty) { for (const name of tableNames) { if (!dirty.has(name)) continue; const table = qualifiedTable(name); const existing = await client.query(`SELECT id FROM ${table}`); const desired = new Set(state[name].map(normalizedId)); for (const row of state[name]) await client.query(`INSERT INTO ${table} (id, payload) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`, [normalizedId(row), JSON.stringify(row)]); for (const existingRow of existing.rows) if (!desired.has(String(existingRow.id))) await client.query(`DELETE FROM ${table} WHERE id = $1`, [existingRow.id]); } this.syncCache.clear(); }
  async transaction(fn) { await this.initialize(); return this.runExclusive(async () => { const client = await this.pool.connect(); try { await client.query("BEGIN"); const state = {}; for (const name of tableNames) state[name] = await this.readTable(name, client); const dirty = new Set(); const context = contextFromState(state, dirty); const result = await fn(context); await this.flush(client, state, dirty); await client.query("COMMIT"); return result; } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); } }); }
  async resetFromSeed(seedDataDir = this.config.seedDataDir) { const snapshot = readSeedSnapshot(seedDataDir); return this.transaction(async (tx) => { for (const name of tableNames) await tx[name].replaceAll(snapshot[name]); }); }
  async seedIfEmpty(seedDataDir = this.config.seedDataDir) { await this.initialize(); const result = await this.pool.query(`SELECT COUNT(*)::int AS count FROM ${qualifiedTable("users")}`); if (result.rows[0].count === 0) await this.resetFromSeed(seedDataDir); }
  async clearAll() { return this.transaction(async (tx) => { for (const name of tableNames) await tx[name].replaceAll([]); }); }
  initializeSync() { this.initialized = true; }
  seedIfEmptySync(seedDataDir = this.config.seedDataDir) { if (this.syncRead("users").length === 0) { const snapshot = readSeedSnapshot(seedDataDir); this.syncFlush(snapshot); } }
  syncFlush(state) { execFileSync(process.execPath, [syncBridgePath], { input: JSON.stringify({ op: "flush", tableNames, state }), env: process.env, encoding: "utf8" }); this.syncCache = new Map(tableNames.map((name) => [name, clone(state[name] ?? [])])); }
  transactionSync(fn) { const state = this.syncReadAll(); const dirty = new Set(); const context = { state, flush: () => this.syncFlush(state) }; for (const name of tableNames) context[name] = { list: () => clone(state[name]), findById: (id) => clone(state[name].find((row) => String(row.id) === String(id)) ?? null), replaceAll: (rows) => { state[name] = clone(rows); dirty.add(name); return clone(rows); }, insert: (row) => { state[name].push(clone(row)); dirty.add(name); return clone(row); }, upsert: (row) => { const index = state[name].findIndex((entry) => String(entry.id) === String(row.id)); if (index < 0) state[name].push(clone(row)); else state[name][index] = clone(row); dirty.add(name); return clone(row); }, nextNumericId: () => state[name].reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1 }; const result = fn(context); if (dirty.size) this.syncFlush(state); return result; }
}

export function openPostgresRepository(options = {}) { const config = resolvePostgresConfig(options); return new PostgresRepository({ ...config, demoMode: options.demoMode ?? (options.env?.DEMO_MODE === "true" || process.env.DEMO_MODE === "true"), seedDataDir: path.resolve(options.seedDataDir ?? process.env.SWASTHYA_SEED_DATA_DIR ?? path.join(repoRoot, "data")), autoSeed: options.autoSeed ?? true }); }
