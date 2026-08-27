export type PostgresRepositoryOptions = { env?: NodeJS.ProcessEnv; databaseUrl?: string; seedDataDir?: string; autoSeed?: boolean };
export type PostgresRepositoryConfig = { connectionString: string; redactedUrl: string; host: string; databaseName: string; ssl: boolean; max: number; demoMode: boolean; seedDataDir: string; autoSeed: boolean };
export declare function resolvePostgresConfig(options?: PostgresRepositoryOptions): PostgresRepositoryConfig;
export declare function openPostgresRepository(options?: PostgresRepositoryOptions): any;
