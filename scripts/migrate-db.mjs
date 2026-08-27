import "dotenv/config";
import { openRepository } from "../shared/db/sqliteRepository.js";

const repository = openRepository();
await repository.initialize();

console.log(`Database ready at ${repository.config.redactedUrl ?? repository.config.databasePath}`);
