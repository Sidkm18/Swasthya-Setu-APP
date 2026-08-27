export type RepositoryRow = Record<string, unknown>;

export type RepositoryConfig = {
  databasePath: string | null;
  databaseUrl?: string;
  adapter?: "sqlite" | "postgres";
  demoMode: boolean;
  seedDataDir: string;
  autoSeed: boolean;
};

export type RepositoryOptions = {
  env?: NodeJS.ProcessEnv;
  demoMode?: boolean;
  databaseUrl?: string;
  databasePath?: string;
  seedDataDir?: string;
  autoSeed?: boolean;
};

export type RepositoryReadCollection<Row extends RepositoryRow = RepositoryRow> = {
  list(): Promise<Row[]>;
  listSync(): Row[];
  findById(id: string | number): Promise<Row | null>;
  findByIdSync(id: string | number): Row | null;
  nextNumericId(): Promise<number>;
  nextNumericIdSync(): number;
};

export type RepositoryWriteCollection<Row extends RepositoryRow = RepositoryRow> = {
  list(): Promise<Row[]>;
  findById(id: string | number): Promise<Row | null>;
  replaceAll(rows: Row[]): Promise<Row[]>;
  insert(row: Row): Promise<Row>;
  upsert(row: Row): Promise<Row>;
  nextNumericId(): Promise<number>;
};

export type RepositoryWriteCollectionSync<Row extends RepositoryRow = RepositoryRow> = {
  list(): Row[];
  findById(id: string | number): Row | null;
  replaceAll(rows: Row[]): Row[];
  insert(row: Row): Row;
  upsert(row: Row): Row;
  nextNumericId(): number;
};

export type RepositoryTransactionContext = {
  state: Record<string, RepositoryRow[]>;
  flush(): void;
  users: RepositoryWriteCollection;
  vaccines: RepositoryWriteCollection;
  centers: RepositoryWriteCollection;
  children: RepositoryWriteCollection;
  bookings: RepositoryWriteCollection;
  slots: RepositoryWriteCollection;
  vaccineRecords: RepositoryWriteCollection;
  conversations: RepositoryWriteCollection;
  messages: RepositoryWriteCollection;
  integrityBatches: RepositoryWriteCollection;
  integrityVials: RepositoryWriteCollection;
  integrityDevices: RepositoryWriteCollection;
  integrityReadings: RepositoryWriteCollection;
  integrityAnomalies: RepositoryWriteCollection;
  integrityProvenance: RepositoryWriteCollection;
  integrityVerifications: RepositoryWriteCollection;
};

export type RepositoryTransactionContextSync = {
  state: Record<string, RepositoryRow[]>;
  flush(): void;
  users: RepositoryWriteCollectionSync;
  vaccines: RepositoryWriteCollectionSync;
  centers: RepositoryWriteCollectionSync;
  children: RepositoryWriteCollectionSync;
  bookings: RepositoryWriteCollectionSync;
  slots: RepositoryWriteCollectionSync;
  vaccineRecords: RepositoryWriteCollectionSync;
  conversations: RepositoryWriteCollectionSync;
  messages: RepositoryWriteCollectionSync;
  integrityBatches: RepositoryWriteCollectionSync;
  integrityVials: RepositoryWriteCollectionSync;
  integrityDevices: RepositoryWriteCollectionSync;
  integrityReadings: RepositoryWriteCollectionSync;
  integrityAnomalies: RepositoryWriteCollectionSync;
  integrityProvenance: RepositoryWriteCollectionSync;
  integrityVerifications: RepositoryWriteCollectionSync;
};

export type Repository = {
  config: RepositoryConfig;
  users: RepositoryReadCollection;
  vaccines: RepositoryReadCollection;
  centers: RepositoryReadCollection;
  children: RepositoryReadCollection;
  bookings: RepositoryReadCollection;
  slots: RepositoryReadCollection;
  vaccineRecords: RepositoryReadCollection;
  conversations: RepositoryReadCollection;
  messages: RepositoryReadCollection;
  integrityBatches: RepositoryReadCollection;
  integrityVials: RepositoryReadCollection;
  integrityDevices: RepositoryReadCollection;
  integrityReadings: RepositoryReadCollection;
  integrityAnomalies: RepositoryReadCollection;
  integrityProvenance: RepositoryReadCollection;
  integrityVerifications: RepositoryReadCollection;
  initialize(): Promise<void>;
  initializeSync(): void;
  transaction<T>(fn: (tx: RepositoryTransactionContext) => Promise<T>): Promise<T>;
  transactionSync<T>(fn: (tx: RepositoryTransactionContextSync) => T): T;
  resetFromSeed(seedDataDir?: string): Promise<void>;
  resetFromSeedSync(seedDataDir?: string): void;
  seedIfEmpty(seedDataDir?: string): Promise<void>;
  seedIfEmptySync(seedDataDir?: string): void;
  clearAll(): Promise<void>;
  clearAllSync(): void;
};

export declare function resolveRepositoryConfig(options?: RepositoryOptions): RepositoryConfig;
export declare function openRepository(options?: RepositoryOptions): Repository;
export declare function getDefaultSqliteDatabasePath(): string;
export declare function getBundledSeedDataDir(): string;
export declare const repositorySeedFiles: Readonly<Record<string, string>>;
