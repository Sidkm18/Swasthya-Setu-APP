import path from "node:path";
import { getBundledSeedDataDir, openRepository, repositorySeedFiles } from "./db/sqliteRepository.js";

export const DATA_FILES = Object.freeze(Object.values(repositorySeedFiles)) as readonly string[];

const bundledDataDir = getBundledSeedDataDir();
let repositoryPromise: Promise<any> | null = null;
let repositorySync: any | null = null;

function currentSeedDataDir(): string {
  return path.resolve(process.env.SWASTHYA_SEED_DATA_DIR || bundledDataDir);
}

function shouldSeedRuntimeRepository(repository: { config: { demoMode: boolean } }): boolean {
  return repository.config.demoMode || process.env.NODE_ENV === "test" || !process.env.DATABASE_URL;
}

export async function getRepository(): Promise<any> {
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

export function getRepositorySync(): any {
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

export function resetRepositoryCache(): void {
  repositoryPromise = null;
  repositorySync = null;
}

export function getBundledDataFilePath(fileName: string): string {
  return path.join(bundledDataDir, fileName);
}

export function getDataFilePath(fileName: string): string {
  return path.join(currentSeedDataDir(), fileName);
}

export function getSeedDataDir(): string {
  return currentSeedDataDir();
}
