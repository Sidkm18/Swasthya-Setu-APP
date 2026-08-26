import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const homeSource = readFileSync(new URL("../src/pages/Home.tsx", import.meta.url), "utf8");

assert.doesNotMatch(homeSource, /ðŸ‘‹/);
assert.match(homeSource, /\}, \{parentName \|\| activeChild\?\.name \|\| t\('parentAccount'\)\}! 👋/);
assert.match(homeSource, /\{activeChild\.name\} · \{childStatusLabel\}/);
assert.doesNotMatch(homeSource, /Â·|â†’|â€“/);

console.log("greeting encoding regression test passed");
