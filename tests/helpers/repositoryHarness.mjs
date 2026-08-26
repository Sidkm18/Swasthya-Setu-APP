import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { openRepository, repositorySeedFiles } from "../../shared/db/sqliteRepository.js";
import { resetRepositoryCache } from "../../shared/runtimeData.js";

const repoRoot = new URL("../..", import.meta.url);
const dataDir = new URL("../../data/", import.meta.url);

function readBundledSeedFile(fileName) {
  return readFileSync(new URL(`../../data/${fileName}`, import.meta.url), "utf8");
}

function cloneSeedDirectory(targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const fileName of Object.values(repositorySeedFiles)) {
    writeFileSync(path.join(targetDir, fileName), readBundledSeedFile(fileName), "utf8");
  }
}

export function createRepositoryHarness(prefix) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), prefix));
  const seedDataDir = path.join(tempDir, "seed");
  const databasePath = path.join(tempDir, "test.sqlite");
  cloneSeedDirectory(seedDataDir);

  process.env.SQLITE_DATABASE_PATH = databasePath;
  process.env.SWASTHYA_SEED_DATA_DIR = seedDataDir;
  resetRepositoryCache();

  const repository = openRepository({
    databasePath,
    seedDataDir,
    demoMode: process.env.DEMO_MODE === "true",
    autoSeed: false,
  });

  return {
    repoRoot,
    tempDir,
    seedDataDir,
    databasePath,
    repository,
    async reset(overrides = {}) {
      cloneSeedDirectory(seedDataDir);
      for (const [fileName, value] of Object.entries(overrides)) {
        writeFileSync(path.join(seedDataDir, fileName), `${JSON.stringify(value, null, 2)}\n`, "utf8");
      }
      resetRepositoryCache();
      repository.resetFromSeedSync(seedDataDir);
    },
    readSeedFile(fileName) {
      return JSON.parse(readFileSync(path.join(seedDataDir, fileName), "utf8").replace(/^\uFEFF/, ""));
    },
    cleanup() {
      resetRepositoryCache();
      rmSync(tempDir, { recursive: true, force: true });
      delete process.env.SQLITE_DATABASE_PATH;
      delete process.env.SWASTHYA_SEED_DATA_DIR;
    },
  };
}
