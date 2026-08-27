import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openPostgresRepository } from "./postgresRepository.js";

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const bundledDataDir = path.join(repoRoot, "data");
const defaultSqliteDatabasePath = path.join(repoRoot, ".runtime", "sqlite", "swasthya-setu.sqlite");
const schemaPath = path.join(import.meta.dirname, "schema.sql");
const schemaSql = readFileSync(schemaPath, "utf8");
const cachedRepositories = new Map();

const orderedTableNames = [
  "users",
  "vaccines",
  "centers",
  "children",
  "bookings",
  "slots",
  "vaccineRecords",
  "conversations",
  "messages",
  "integrityBatches",
  "integrityVials",
  "integrityDevices",
  "integrityReadings",
  "integrityAnomalies",
  "integrityProvenance",
  "integrityVerifications",
];

const seedFileNames = {
  users: "users.json",
  children: "children.json",
  vaccines: "vaccines.json",
  vaccineRecords: "vaccine_records.json",
  centers: "centers.json",
  bookings: "bookings.json",
  slots: "slots.json",
  conversations: "conversations.json",
  messages: "messages.json",
  integrityBatches: "integrity_batches.json",
  integrityVials: "integrity_vials.json",
  integrityDevices: "integrity_devices.json",
  integrityReadings: "integrity_readings.json",
  integrityAnomalies: "integrity_anomalies.json",
  integrityProvenance: "integrity_provenance.json",
  integrityVerifications: "integrity_verifications.json",
};

function parseTimeRange(timeValue) {
  const normalized = String(timeValue || "")
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "-")
    .trim();
  if (!normalized) {
    return { startTime: null, endTime: null };
  }
  if (!normalized.includes("-")) {
    return { startTime: normalized, endTime: normalized };
  }
  const [startTime, endTime] = normalized.split("-").map((value) => value.trim());
  return {
    startTime: startTime || normalized,
    endTime: endTime || startTime || normalized,
  };
}

function normalizeId(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    return value.trim() || null;
  }
  return value ?? null;
}

function toInteger(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function resolveDatabasePath(databasePath) {
  if (!databasePath) {
    return defaultSqliteDatabasePath;
  }
  return path.isAbsolute(databasePath) ? databasePath : path.resolve(repoRoot, databasePath);
}

function parseSqliteDatabaseUrl(databaseUrl) {
  if (databaseUrl.startsWith("sqlite://")) {
    return resolveDatabasePath(decodeURIComponent(databaseUrl.slice("sqlite://".length)));
  }
  if (databaseUrl.startsWith("sqlite:")) {
    return resolveDatabasePath(decodeURIComponent(databaseUrl.slice("sqlite:".length)));
  }
  if (databaseUrl.startsWith("file:")) {
    const filePath = databaseUrl.slice("file:".length);
    if (filePath.startsWith("//")) {
      return decodeURIComponent(new URL(databaseUrl).pathname);
    }
    return resolveDatabasePath(decodeURIComponent(filePath));
  }
  throw new Error(`Unsupported DATABASE_URL adapter '${databaseUrl}'. Only sqlite/file URLs are currently supported.`);
}

function isPostgresDatabaseUrl(databaseUrl) {
  return /^postgres(?:ql)?:\/\//i.test(databaseUrl);
}

function isDurableStorageRequired(env, demoMode) {
  if (demoMode) {
    return false;
  }
  return env.VERCEL === "1" || env.VERCEL === "true" || env.NODE_ENV === "production";
}

export function resolveRepositoryConfig(options = {}) {
  const env = options.env ?? process.env;
  const demoMode = options.demoMode ?? env.DEMO_MODE === "true";
  const databaseUrl = (options.databaseUrl ?? env.DATABASE_URL ?? "").trim();
  const sqliteDatabasePath = (options.databasePath ?? env.SQLITE_DATABASE_PATH ?? "").trim();

  if (!databaseUrl && isDurableStorageRequired(env, demoMode)) {
    throw new Error("DATABASE_URL is required for durable storage outside local or demo mode.");
  }

  const databasePath = databaseUrl
    ? isPostgresDatabaseUrl(databaseUrl)
      ? null
      : parseSqliteDatabaseUrl(databaseUrl)
    : resolveDatabasePath(sqliteDatabasePath || defaultSqliteDatabasePath);

  return {
    databasePath: databasePath ? path.resolve(databasePath) : null,
    databaseUrl,
    adapter: databaseUrl && isPostgresDatabaseUrl(databaseUrl) ? "postgres" : "sqlite",
    demoMode,
    seedDataDir: path.resolve(options.seedDataDir ?? env.SWASTHYA_SEED_DATA_DIR ?? bundledDataDir),
    autoSeed: options.autoSeed ?? true,
  };
}

function readSeedArray(seedDataDir, fileName) {
  const filePath = path.join(seedDataDir, fileName);
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Invalid seed data in ${fileName}: ${error instanceof Error ? error.message : "unknown error"}`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`Invalid seed data in ${fileName}: expected a JSON array`);
  }
  return parsed;
}

function buildSeedSnapshot(seedDataDir) {
  const snapshot = {};
  for (const [tableName, fileName] of Object.entries(seedFileNames)) {
    snapshot[tableName] = readSeedArray(seedDataDir, fileName);
  }
  return snapshot;
}

function cloneRow(row) {
  if (row == null) {
    return row;
  }
  return JSON.parse(JSON.stringify(row));
}

function cloneRows(rows) {
  return rows.map(cloneRow);
}

function normalizeTableRow(tableName, row, state) {
  switch (tableName) {
    case "users":
      return {
        id: toInteger(row.id),
        name: row.name ?? "Parent",
        phone: row.phone ?? "",
        language: row.language ?? "en",
        notifications_enabled: row.notifications_enabled ?? true,
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "children":
      return {
        ...row,
        id: toInteger(row.id),
        user_id: toInteger(row.user_id),
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "vaccines":
      return {
        ...row,
        id: toInteger(row.id),
      };
    case "vaccineRecords":
      return {
        ...row,
        id: normalizeId(row.id),
        child_id: toInteger(row.child_id),
        vaccine_id: normalizeId(row.vaccine_id),
        appointment_id: row.appointment_id ?? null,
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "centers":
      return {
        ...row,
        id: String(row.id),
      };
    case "bookings": {
      const childId = toInteger(row.child_id);
      const childUserId = state.children.find((child) => toInteger(child.id) === childId)?.user_id ?? null;
      return {
        ...row,
        id: normalizeId(row.appointment_id ?? row.id),
        child_id: childId,
        vaccine_id: normalizeId(row.vaccine_id),
        center_id: normalizeId(row.center_id),
        user_id: toInteger(row.user_id) ?? toInteger(childUserId),
        appointment_id: String(row.appointment_id ?? row.id),
        created_at: row.created_at ?? new Date().toISOString(),
      };
    }
    case "slots":
      return {
        ...row,
        id: String(row.id),
        center_id: String(row.center_id),
        capacity: toInteger(row.capacity) ?? 0,
        booked: toInteger(row.booked) ?? 0,
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "conversations":
      return {
        ...row,
        id: toInteger(row.id),
        user_id: toInteger(row.user_id) ?? toInteger(state.users[0]?.id) ?? 1,
        child_id: row.child_id == null ? null : toInteger(row.child_id),
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "messages":
      return {
        ...row,
        id: toInteger(row.id),
        conversation_id: toInteger(row.conversation_id),
        user_id:
          toInteger(row.user_id) ??
          toInteger(
            state.conversations.find((conversation) => toInteger(conversation.id) === toInteger(row.conversation_id))?.user_id,
          ) ??
          toInteger(state.users[0]?.id) ??
          1,
        created_at: row.created_at ?? new Date().toISOString(),
      };
    case "integrityBatches":
    case "integrityVials":
    case "integrityDevices":
    case "integrityReadings":
    case "integrityAnomalies":
    case "integrityProvenance":
    case "integrityVerifications":
      return {
        ...row,
        id: String(row.id),
      };
    default:
      return { ...row };
  }
}

function bookingActiveIdentityKey(row) {
  const inactiveStatuses = new Set(["cancelled", "completed", "rescheduled"]);
  if (!row || inactiveStatuses.has(String(row.status || ""))) {
    return null;
  }
  const { startTime, endTime } = parseTimeRange(row.time);
  return [
    row.user_id ?? "",
    row.child_id ?? "",
    row.vaccine_id ?? "",
    row.center_id ?? "",
    row.date ?? "",
    startTime ?? "",
    endTime ?? "",
  ].join("|");
}

function tableDefinitions(state) {
  return {
    users: {
      table: "users",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "name", "phone", "language", "notifications_enabled", "created_at", "payload"],
      params(row) {
        return [
          row.id,
          row.name,
          row.phone,
          row.language,
          row.notifications_enabled ? 1 : 0,
          row.created_at,
          JSON.stringify(row),
        ];
      },
    },
    vaccines: {
      table: "vaccines",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "name", "age_weeks", "age_label", "is_mandatory", "description", "side_effects", "diseases", "payload"],
      params(row) {
        return [
          row.id,
          row.name ?? "",
          toInteger(row.age_weeks) ?? 0,
          row.age_label ?? "",
          row.is_mandatory ? 1 : 0,
          row.description ?? "",
          row.side_effects ?? "",
          row.diseases ?? "",
          JSON.stringify(row),
        ];
      },
    },
    centers: {
      table: "centers",
      primaryKey: "id",
      orderBy: "name, id",
      insertColumns: ["id", "name", "address", "type", "pincode", "payload"],
      params(row) {
        return [String(row.id), row.name ?? "", row.address ?? "", row.type ?? "", row.pincode ?? null, JSON.stringify(row)];
      },
    },
    children: {
      table: "children",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "user_id", "name", "dob", "gender", "blood_group", "created_at", "payload"],
      params(row) {
        return [
          row.id,
          row.user_id,
          row.name ?? "",
          row.dob ?? "",
          row.gender ?? "",
          row.blood_group ?? null,
          row.created_at,
          JSON.stringify(row),
        ];
      },
    },
    bookings: {
      table: "bookings",
      primaryKey: "id",
      orderBy: "legacy_numeric_id, created_at, appointment_id",
      insertColumns: [
        "id",
        "legacy_numeric_id",
        "appointment_id",
        "user_id",
        "child_id",
        "vaccine_id",
        "center_id",
        "date",
        "start_time",
        "end_time",
        "time",
        "status",
        "active_identity_key",
        "created_at",
        "updated_at",
        "payload",
      ],
      params(row) {
        const { startTime, endTime } = parseTimeRange(row.time);
        return [
          String(row.appointment_id ?? row.id),
          toInteger(row.id),
          String(row.appointment_id ?? row.id),
          row.user_id,
          row.child_id,
          row.vaccine_id == null ? null : String(row.vaccine_id),
          row.center_id == null ? null : String(row.center_id),
          row.date ?? "",
          startTime,
          endTime,
          row.time ?? "",
          row.status ?? "booked",
          bookingActiveIdentityKey(row),
          row.created_at,
          row.updated_at ?? null,
          JSON.stringify(row),
        ];
      },
    },
    slots: {
      table: "slots",
      primaryKey: "id",
      orderBy: "date, start_time, id",
      insertColumns: ["id", "center_id", "center_name", "date", "start_time", "end_time", "capacity", "booked", "created_at", "payload"],
      params(row) {
        return [
          String(row.id),
          String(row.center_id),
          row.center_name ?? "",
          row.date ?? "",
          row.start_time ?? "",
          row.end_time ?? "",
          toInteger(row.capacity) ?? 0,
          toInteger(row.booked) ?? 0,
          row.created_at ?? new Date().toISOString(),
          JSON.stringify(row),
        ];
      },
    },
    vaccineRecords: {
      table: "vaccine_records",
      primaryKey: "id",
      orderBy: "completed_date, legacy_numeric_id, id",
      insertColumns: ["id", "legacy_numeric_id", "child_id", "vaccine_id", "vaccine_name", "completed_date", "center_name", "appointment_id", "created_at", "payload"],
      params(row) {
        return [
          String(row.id),
          toInteger(row.id),
          row.child_id,
          row.vaccine_id == null ? null : String(row.vaccine_id),
          row.vaccine_name ?? "",
          row.completed_date ?? "",
          row.center_name ?? null,
          row.appointment_id ?? null,
          row.created_at ?? new Date().toISOString(),
          JSON.stringify(row),
        ];
      },
    },
    conversations: {
      table: "conversations",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "user_id", "child_id", "title", "created_at", "payload"],
      params(row) {
        return [row.id, row.user_id, row.child_id ?? null, row.title ?? "", row.created_at ?? new Date().toISOString(), JSON.stringify(row)];
      },
    },
    messages: {
      table: "messages",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "conversation_id", "user_id", "role", "created_at", "payload"],
      params(row) {
        return [row.id, row.conversation_id, row.user_id, row.role ?? "user", row.created_at ?? new Date().toISOString(), JSON.stringify(row)];
      },
    },
    integrityBatches: {
      table: "integrity_batches",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "payload"],
      params(row) {
        return [String(row.id), JSON.stringify(row)];
      },
    },
    integrityVials: {
      table: "integrity_vials",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "batch_id", "status", "payload"],
      params(row) {
        return [String(row.id), row.batchId ?? null, row.status ?? null, JSON.stringify(row)];
      },
    },
    integrityDevices: {
      table: "integrity_devices",
      primaryKey: "id",
      orderBy: "id",
      insertColumns: ["id", "batch_id", "vial_id", "status", "last_seen_at", "payload"],
      params(row) {
        return [String(row.id), row.batchId ?? null, row.vialId ?? null, row.status ?? null, row.lastSeenAt ?? null, JSON.stringify(row)];
      },
    },
    integrityReadings: {
      table: "integrity_readings",
      primaryKey: "id",
      orderBy: "timestamp, id",
      insertColumns: ["id", "device_id", "timestamp", "payload"],
      params(row) {
        return [String(row.id), row.deviceId ?? null, row.timestamp ?? "", JSON.stringify(row)];
      },
    },
    integrityAnomalies: {
      table: "integrity_anomalies",
      primaryKey: "id",
      orderBy: "detected_at, id",
      insertColumns: ["id", "device_id", "affected_batch_id", "affected_vial_id", "status", "detected_at", "payload"],
      params(row) {
        return [
          String(row.id),
          row.deviceId ?? null,
          row.affectedBatchId ?? null,
          row.affectedVialId ?? null,
          row.status ?? null,
          row.detectedAt ?? row.startTime ?? null,
          JSON.stringify(row),
        ];
      },
    },
    integrityProvenance: {
      table: "integrity_provenance",
      primaryKey: "id",
      orderBy: "timestamp, id",
      insertColumns: ["id", "entity_id", "timestamp", "payload"],
      params(row) {
        return [String(row.id), row.entityId ?? "", row.timestamp ?? "", JSON.stringify(row)];
      },
    },
    integrityVerifications: {
      table: "integrity_verifications",
      primaryKey: "id",
      orderBy: "scanned_at, id",
      insertColumns: ["id", "vial_id", "batch_id", "scanned_at", "payload"],
      params(row) {
        return [String(row.id), row.vialId ?? null, row.batchId ?? null, row.scannedAt ?? "", JSON.stringify(row)];
      },
    },
  };
}

function getPrimaryKey(definition) {
  return definition.primaryKey || "id";
}

function getPrimaryKeyKey(value) {
  return String(value);
}

function createUpsertStatement(db, definition) {
  const placeholders = definition.insertColumns.map(() => "?").join(", ");
  const primaryKey = getPrimaryKey(definition);
  const updateColumns = definition.insertColumns.filter((column) => column !== primaryKey);
  const updateClause = updateColumns.map((column) => `${column} = excluded.${column}`).join(", ");
  return db.prepare(
    `INSERT INTO ${definition.table} (${definition.insertColumns.join(", ")}) VALUES (${placeholders}) ` +
      `ON CONFLICT(${primaryKey}) DO UPDATE SET ${updateClause}`,
  );
}

function syncDirtyTables(db, state, dirtyTables) {
  const definitions = tableDefinitions(state);
  const deletesByTable = new Map();

  for (const tableName of orderedTableNames) {
    if (!dirtyTables.has(tableName)) {
      continue;
    }
    const definition = definitions[tableName];
    const primaryKey = getPrimaryKey(definition);
    const desiredRows = state[tableName].map((row) => normalizeTableRow(tableName, row, state));
    const desiredKeys = new Set(desiredRows.map((row) => getPrimaryKeyKey(row[primaryKey])));
    const existingRows = db.prepare(`SELECT ${primaryKey} AS value FROM ${definition.table}`).all();

    if (desiredRows.length) {
      const statement = createUpsertStatement(db, definition);
      for (const row of desiredRows) {
        statement.run(...definition.params(row));
      }
    }

    deletesByTable.set(
      tableName,
      existingRows
        .map((row) => row.value)
        .filter((value) => !desiredKeys.has(getPrimaryKeyKey(value))),
    );
  }

  for (const tableName of [...orderedTableNames].reverse()) {
    if (!dirtyTables.has(tableName)) {
      continue;
    }
    const staleValues = deletesByTable.get(tableName) || [];
    if (!staleValues.length) {
      continue;
    }
    const definition = definitions[tableName];
    const primaryKey = getPrimaryKey(definition);
    const placeholders = staleValues.map(() => "?").join(", ");
    db.prepare(`DELETE FROM ${definition.table} WHERE ${primaryKey} IN (${placeholders})`).run(...staleValues);
  }
}

function createCollection(tableName, state, dirtyTables) {
  return {
    async list() {
      return cloneRows(state[tableName]);
    },
    async findById(id) {
      return cloneRow(state[tableName].find((row) => String(row.id) === String(id)) ?? null);
    },
    async replaceAll(rows) {
      state[tableName] = rows.map((row) => normalizeTableRow(tableName, row, state));
      dirtyTables.add(tableName);
      return this.list();
    },
    async insert(row) {
      state[tableName].push(normalizeTableRow(tableName, row, state));
      dirtyTables.add(tableName);
      return cloneRow(state[tableName][state[tableName].length - 1]);
    },
    async upsert(row) {
      const normalized = normalizeTableRow(tableName, row, state);
      const index = state[tableName].findIndex((entry) => String(entry.id) === String(normalized.id));
      if (index >= 0) {
        state[tableName][index] = normalized;
      } else {
        state[tableName].push(normalized);
      }
      dirtyTables.add(tableName);
      return cloneRow(normalized);
    },
    async nextNumericId() {
      return state[tableName].reduce((max, row) => Math.max(max, toInteger(row.id) ?? 0), 0) + 1;
    },
  };
}

function createCollectionSync(tableName, state, dirtyTables) {
  return {
    list() {
      return cloneRows(state[tableName]);
    },
    findById(id) {
      return cloneRow(state[tableName].find((row) => String(row.id) === String(id)) ?? null);
    },
    replaceAll(rows) {
      state[tableName] = rows.map((row) => normalizeTableRow(tableName, row, state));
      dirtyTables.add(tableName);
      return this.list();
    },
    insert(row) {
      state[tableName].push(normalizeTableRow(tableName, row, state));
      dirtyTables.add(tableName);
      return cloneRow(state[tableName][state[tableName].length - 1]);
    },
    upsert(row) {
      const normalized = normalizeTableRow(tableName, row, state);
      const index = state[tableName].findIndex((entry) => String(entry.id) === String(normalized.id));
      if (index >= 0) {
        state[tableName][index] = normalized;
      } else {
        state[tableName].push(normalized);
      }
      dirtyTables.add(tableName);
      return cloneRow(normalized);
    },
    nextNumericId() {
      return state[tableName].reduce((max, row) => Math.max(max, toInteger(row.id) ?? 0), 0) + 1;
    },
  };
}

function createTransactionContext(db) {
  const state = {};
  for (const tableName of orderedTableNames) {
    const definition = tableDefinitions(state)[tableName];
    state[tableName] = db
      .prepare(`SELECT payload FROM ${definition.table} ORDER BY ${definition.orderBy}`)
      .all()
      .map((row) => JSON.parse(row.payload));
  }

  const dirtyTables = new Set();
  const context = { state };
  for (const tableName of orderedTableNames) {
    context[tableName] = createCollection(tableName, state, dirtyTables);
  }
  context.flush = () => {
    syncDirtyTables(db, state, dirtyTables);
  };
  return context;
}

function createTransactionContextSync(db) {
  const state = {};
  for (const tableName of orderedTableNames) {
    const definition = tableDefinitions(state)[tableName];
    state[tableName] = db
      .prepare(`SELECT payload FROM ${definition.table} ORDER BY ${definition.orderBy}`)
      .all()
      .map((row) => JSON.parse(row.payload));
  }

  const dirtyTables = new Set();
  const context = { state };
  for (const tableName of orderedTableNames) {
    context[tableName] = createCollectionSync(tableName, state, dirtyTables);
  }
  context.flush = () => {
    syncDirtyTables(db, state, dirtyTables);
  };
  return context;
}

class SqliteRepository {
  constructor(config) {
    this.config = config;
    mkdirSync(path.dirname(config.databasePath), { recursive: true });
    this.db = new DatabaseSync(config.databasePath);
    this.db.exec("PRAGMA foreign_keys = ON");
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec("PRAGMA synchronous = FULL");
    this.db.exec("PRAGMA busy_timeout = 5000");
    this.db.exec(schemaSql);
    this.queue = Promise.resolve();
    this.initialized = false;

    for (const tableName of orderedTableNames) {
      this[tableName] = this.createReadCollection(tableName);
    }
  }

  createReadCollection(tableName) {
    return {
      list: () => this.runExclusive(() => this.readTable(tableName)),
      listSync: () => this.readTable(tableName),
      findById: (id) => this.runExclusive(() => this.readTable(tableName).find((row) => String(row.id) === String(id)) ?? null),
      findByIdSync: (id) => this.readTable(tableName).find((row) => String(row.id) === String(id)) ?? null,
      nextNumericId: () => this.runExclusive(() => this.readTable(tableName).reduce((max, row) => Math.max(max, toInteger(row.id) ?? 0), 0) + 1),
      nextNumericIdSync: () => this.readTable(tableName).reduce((max, row) => Math.max(max, toInteger(row.id) ?? 0), 0) + 1,
    };
  }

  async initialize() {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
  }

  initializeSync() {
    this.initialized = true;
  }

  async runExclusive(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  readTable(tableName) {
    const definition = tableDefinitions({})[tableName];
    return this.db
      .prepare(`SELECT payload FROM ${definition.table} ORDER BY ${definition.orderBy}`)
      .all()
      .map((row) => JSON.parse(row.payload));
  }

  replaceAllTables(snapshot) {
    const transaction = createTransactionContext(this.db);
    for (const tableName of orderedTableNames) {
      transaction.state[tableName] = cloneRows(snapshot[tableName] ?? []).map((row) => normalizeTableRow(tableName, row, transaction.state));
    }
    const dirtyTables = new Set(orderedTableNames);
    const definitions = tableDefinitions(transaction.state);
    for (const tableName of orderedTableNames) {
      if (!dirtyTables.has(tableName)) {
        continue;
      }
      const definition = definitions[tableName];
      this.db.exec(`DELETE FROM ${definition.table}`);
      if (!transaction.state[tableName].length) {
        continue;
      }
      const placeholders = definition.insertColumns.map(() => "?").join(", ");
      const statement = this.db.prepare(
        `INSERT INTO ${definition.table} (${definition.insertColumns.join(", ")}) VALUES (${placeholders})`,
      );
      for (const row of transaction.state[tableName]) {
        statement.run(...definition.params(normalizeTableRow(tableName, row, transaction.state)));
      }
    }
  }

  async transaction(fn) {
    await this.initialize();
    return this.runExclusive(async () => {
      this.db.exec("BEGIN IMMEDIATE");
      const context = createTransactionContext(this.db);
      try {
        const result = await fn(context);
        context.flush();
        this.db.exec("COMMIT");
        return result;
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
    });
  }

  transactionSync(fn) {
    this.initializeSync();
    this.db.exec("BEGIN IMMEDIATE");
    const context = createTransactionContextSync(this.db);
    try {
      const result = fn(context);
      context.flush();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  async resetFromSeed(seedDataDir = this.config.seedDataDir) {
    await this.runExclusive(() => {
      this.db.exec("BEGIN IMMEDIATE");
      try {
        this.replaceAllTables(buildSeedSnapshot(seedDataDir));
        this.db.exec("COMMIT");
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
    });
    this.initialized = true;
  }

  resetFromSeedSync(seedDataDir = this.config.seedDataDir) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.replaceAllTables(buildSeedSnapshot(seedDataDir));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    this.initialized = true;
  }

  async seedIfEmpty(seedDataDir = this.config.seedDataDir) {
    await this.runExclusive(() => {
      const count = this.db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
      if (count > 0) {
        return;
      }
      this.db.exec("BEGIN IMMEDIATE");
      try {
        this.replaceAllTables(buildSeedSnapshot(seedDataDir));
        this.db.exec("COMMIT");
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
    });
    this.initialized = true;
  }

  async clearAll() {
    await this.runExclusive(() => {
      this.db.exec("BEGIN IMMEDIATE");
      try {
        this.replaceAllTables(Object.fromEntries(orderedTableNames.map((tableName) => [tableName, []])));
        this.db.exec("COMMIT");
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
    });
    this.initialized = true;
  }

  clearAllSync() {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.replaceAllTables(Object.fromEntries(orderedTableNames.map((tableName) => [tableName, []])));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    this.initialized = true;
  }

  seedIfEmptySync(seedDataDir = this.config.seedDataDir) {
    const count = this.db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
    if (count === 0) {
      this.resetFromSeedSync(seedDataDir);
    } else {
      this.initialized = true;
    }
  }
}

export function openRepository(options = {}) {
  const config = resolveRepositoryConfig(options);
  if (config.adapter === "postgres") {
    return openPostgresRepository({
      ...options,
      databaseUrl: config.databaseUrl,
      seedDataDir: config.seedDataDir,
      autoSeed: config.autoSeed,
      demoMode: config.demoMode,
    });
  }
  const cacheKey = JSON.stringify(config);
  if (!cachedRepositories.has(cacheKey)) {
    cachedRepositories.set(cacheKey, new SqliteRepository(config));
  }
  return cachedRepositories.get(cacheKey);
}

export function getDefaultSqliteDatabasePath() {
  return defaultSqliteDatabasePath;
}

export function getBundledSeedDataDir() {
  return bundledDataDir;
}

export const repositorySeedFiles = Object.freeze({ ...seedFileNames });
