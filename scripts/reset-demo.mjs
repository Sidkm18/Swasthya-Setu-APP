import "dotenv/config";
import { openRepository } from "../shared/db/sqliteRepository.js";

const repository = openRepository({ autoSeed: false });
await repository.clearAll();
await repository.resetFromSeed();

console.log(`Reset demo data in ${repository.config.redactedUrl ?? repository.config.databasePath}`);
