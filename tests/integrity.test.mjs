import assert from "node:assert/strict";
import { createRepositoryHarness } from "./helpers/repositoryHarness.mjs";

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-3-integrity-secret";

const harness = createRepositoryHarness("swasthya-integrity-");
await harness.reset();

const { getProvenance, ingestSensorReading, runDemoScenario, validateReading, verifyVial } = await import("../shared/integrityEngine.js");

try {
  harness.repository.transactionSync((tx) => {
    tx.integrityReadings.replaceAll([]);
    tx.integrityAnomalies.replaceAll([]);
    tx.integrityProvenance.replaceAll([]);
    tx.integrityVerifications.replaceAll([]);
    tx.integrityVials.replaceAll(
      tx.integrityVials.list().map((row) => ({ ...row, status: "SAFE" })),
    );
  });

  assert.throws(() => validateReading({ temperature: 100, humidity: 50, battery: 80 }), /temperature/);
  assert.equal(runDemoScenario("NORMAL", "test").anomalies.length, 0);
  const excursion = runDemoScenario("TEMPERATURE_EXCURSION", "test");
  assert.ok(excursion.anomalies.some((event) => event.type === "TEMPERATURE_EXCURSION" || event.type === "PROLONGED_TEMPERATURE_EXCURSION"));
  assert.equal(verifyVial("SSVIAL:VIAL-SS-0001", "test").verification.result, "HOLD");
  runDemoScenario("NORMAL", "test");
  assert.equal(verifyVial("SSVIAL:VIAL-SS-0001", "test").verification.result, "SAFE");
  assert.equal(getProvenance("VIAL-SS-0001").verification.valid, true);
  console.log("integrity tests passed");
} finally {
  harness.cleanup();
}
