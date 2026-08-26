import path from "node:path";
import { getBundledSeedDataDir, openRepository, repositorySeedFiles } from "./db/sqliteRepository.js";

export const DATA_FILES = Object.freeze(Object.values(repositorySeedFiles));

const bundledDataDir = getBundledSeedDataDir();
let repositoryPromise = null;
let repositorySync = null;

function currentSeedDataDir() {
  return path.resolve(process.env.SWASTHYA_SEED_DATA_DIR || bundledDataDir);
}

function shouldSeedRuntimeRepository(repository) {
  return repository.config.demoMode || process.env.NODE_ENV === "test" || !process.env.DATABASE_URL;
}

export async function getRepository() {
  if (!repositoryPromise) {
    const repository = openRepository();
    repositoryPromise = (async () => {
      if (shouldSeedRuntimeRepository(repository)) {
        await repository.seedIfEmpty();
      } else {
        await repository.initialize();
      }
      return repository;
    })();
  }
  return repositoryPromise;
}

export function getRepositorySync() {
  if (!repositorySync) {
    const repository = openRepository();
    if (shouldSeedRuntimeRepository(repository)) {
      repository.seedIfEmptySync();
    } else {
      repository.initializeSync();
    }
    repositorySync = repository;
  }
  return repositorySync;
}

export function resetRepositoryCache() {
  repositoryPromise = null;
  repositorySync = null;
}

export function getBundledDataFilePath(fileName) {
  return path.join(bundledDataDir, fileName);
}

export function getDataFilePath(fileName) {
  return path.join(currentSeedDataDir(), fileName);
}

export function getSeedDataDir() {
  return currentSeedDataDir();
}
