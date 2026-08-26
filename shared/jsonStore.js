import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { repositorySeedFiles } from "./db/sqliteRepository.js";
import { getRepositorySync } from "./runtimeData.js";

const fileToTable = new Map(Object.entries(repositorySeedFiles).map(([tableName, fileName]) => [fileName, tableName]));

function ensureParent(filePath) {
  const parent = path.dirname(filePath);
  if (!existsSync(parent)) {
    mkdirSync(parent, { recursive: true });
  }
}

function getManagedTable(filePath) {
  return fileToTable.get(path.basename(filePath)) ?? null;
}

export function readJson(filePath, fallback) {
  const managedTable = getManagedTable(filePath);
  if (managedTable) {
    return getRepositorySync()[managedTable].listSync();
  }
  if (!existsSync(filePath)) {
    return fallback;
  }
  try {
    const raw = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "").trim();
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function readJsonArray(filePath) {
  const value = readJson(filePath, []);
  return Array.isArray(value) ? value : [];
}

export function writeJsonAtomicSync(filePath, value) {
  const managedTable = getManagedTable(filePath);
  if (managedTable) {
    if (!Array.isArray(value)) {
      throw new Error(`Repository-backed file '${path.basename(filePath)}' must be written as an array.`);
    }
    getRepositorySync().transactionSync((tx) => {
      tx[managedTable].replaceAll(value);
    });
    return;
  }
  ensureParent(filePath);
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(temporaryPath, filePath);
}
