import { existsSync, readFileSync } from "node:fs";

const runtimeFiles = [
  "api/handler.js",
  "server/mockApiHandler.js",
  "shared/appointmentWorkflow.js",
  "shared/db/sqliteRepository.js",
  "shared/hardwareMiddleware.js",
  "shared/runtimeData.js",
];
const sourceFiles = runtimeFiles.map((file) => file.replace(/\.js$/, ".ts"));
const missing = runtimeFiles.filter((file) => !existsSync(file));
if (missing.length) throw new Error(`Missing runtime files: ${missing.join(", ")}`);
const imports = readFileSync("api/handler.js", "utf8");
if (!imports.includes("../server/mockApiHandler.js")) throw new Error("Vercel handler is not using the committed JavaScript runtime");
console.log(JSON.stringify({ runtimeSourceOfTruth: "committed JavaScript", runtimeFiles, parallelTypeScriptFiles: sourceFiles.filter(existsSync), note: "TypeScript files remain for type/reference parity; deployment executes .js imports." }, null, 2));
