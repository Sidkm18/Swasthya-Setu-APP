import "dotenv/config";
import { openRepository } from "../shared/db/sqliteRepository.js";

const repository = openRepository({ autoSeed: false });
await repository.resetFromSeed();

console.log(`Seeded demo data into ${repository.config.redactedUrl ?? repository.config.databasePath}`);
