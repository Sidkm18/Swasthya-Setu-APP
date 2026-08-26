import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

function ensureParent(filePath) {
  const parent = path.dirname(filePath);
  if (!existsSync(parent)) mkdirSync(parent, { recursive: true });
}

export function readJson(filePath, fallback) {
  if (!existsSync(filePath)) return fallback;
  try {
    const raw = readFileSync(filePath, "utf8").trim();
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
  ensureParent(filePath);
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(temporaryPath, filePath);
}
