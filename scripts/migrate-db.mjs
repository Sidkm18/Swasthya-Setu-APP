import { openRepository } from "../shared/db/sqliteRepository.js";

const repository = openRepository();
await repository.initialize();

console.log(`Database ready at ${repository.config.databasePath}`);
