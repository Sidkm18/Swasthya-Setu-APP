import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { getDataFilePath } from "../shared/runtimeData.js";
import { getProvenance, ingestSensorReading, runDemoScenario, validateReading, verifyVial } from "../shared/integrityEngine.js";

const files = ["integrity_readings.json", "integrity_anomalies.json", "integrity_provenance.json", "integrity_verifications.json"];
const backups = new Map(files.map((file) => [file, readFileSync(getDataFilePath(file), "utf8")]));
const vialPath = getDataFilePath("integrity_vials.json");
const vialBackup = readFileSync(vialPath, "utf8");
try {
  for (const file of files) writeFileSync(getDataFilePath(file), "[]\n", "utf8");
  writeFileSync(vialPath, vialBackup.replace(/"status":\s*"[A-Z]+"/, '"status": "SAFE"'), "utf8");
  assert.throws(() => validateReading({ temperature: 100, humidity: 50, battery: 80 }), /temperature/);
  assert.equal(runDemoScenario("NORMAL", "test").anomalies.length, 0);
  const excursion = runDemoScenario("TEMPERATURE_EXCURSION", "test");
  assert.ok(excursion.anomalies.some((event) => event.severity === "CRITICAL"));
  assert.equal(verifyVial("SSVIAL:VIAL-SS-0001", "test").verification.result, "HOLD");
  runDemoScenario("NORMAL", "test");
  assert.equal(verifyVial("SSVIAL:VIAL-SS-0001", "test").verification.result, "SAFE");
  assert.equal(getProvenance("VIAL-SS-0001").verification.valid, true);
  console.log("integrity tests passed");
} finally {
  for (const [file, value] of backups) writeFileSync(getDataFilePath(file), value, "utf8");
  writeFileSync(vialPath, vialBackup, "utf8");
}
