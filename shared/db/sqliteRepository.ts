export {
  getBundledSeedDataDir,
  getDefaultSqliteDatabasePath,
  openRepository,
  repositorySeedFiles,
  resolveRepositoryConfig,
} from "./sqliteRepository.js";

export type RepositoryConfig = {
  databasePath: string;
  demoMode: boolean;
  seedDataDir: string;
  autoSeed: boolean;
};
