import { createHash, randomUUID } from "node:crypto";
import { getDataFilePath } from "./runtimeData.js";
import { readJsonArray, writeJsonAtomicSync } from "./jsonStore.js";

const files = {
  batches: getDataFilePath("integrity_batches.json"),
  vials: getDataFilePath("integrity_vials.json"),
  devices: getDataFilePath("integrity_devices.json"),
  readings: getDataFilePath("integrity_readings.json"),
  anomalies: getDataFilePath("integrity_anomalies.json"),
  provenance: getDataFilePath("integrity_provenance.json"),
  verifications: getDataFilePath("integrity_verifications.json"),
};

export const INTEGRITY_THRESHOLDS = Object.freeze({
  safeTemperatureMinC: 2,
  safeTemperatureMaxC: 8,
  prolongedExcursionMinutes: 10,
  suddenChangeC: 4,
  lowBatteryPercent: 20,
});

function nowIso() { return new Date().toISOString(); }
function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
function sha256(value) { return createHash("sha256").update(value).digest("hex"); }

function appendProvenance(entityId, eventType, actor, payload) {
  const events = readJsonArray(files.provenance);
  const previousHash = events.filter((event) => event.entityId === entityId).at(-1)?.eventHash || "GENESIS";
  const event = {
    id: randomUUID(), entityId, eventType, timestamp: nowIso(), actor, payload,
    payloadHash: sha256(canonicalize(payload)), previousHash,
  };
  event.eventHash = sha256(`${previousHash}|${event.eventType}|${event.entityId}|${event.timestamp}|${canonicalize(payload)}`);
  writeJsonAtomicSync(files.provenance, [...events, event]);
  return event;
}

export function verifyProvenance(entityId) {
  const events = readJsonArray(files.provenance).filter((event) => event.entityId === entityId);
  let previousHash = "GENESIS";
  for (const event of events) {
    const payloadHash = sha256(canonicalize(event.payload));
    const expectedHash = sha256(`${previousHash}|${event.eventType}|${event.entityId}|${event.timestamp}|${canonicalize(event.payload)}`);
    if (event.previousHash !== previousHash || event.payloadHash !== payloadHash || event.eventHash !== expectedHash) {
      return { valid: false, brokenAt: event.id, reason: "Cryptographic audit chain mismatch", eventCount: events.length };
    }
    previousHash = event.eventHash;
  }
  return { valid: true, brokenAt: null, reason: null, eventCount: events.length, headHash: previousHash };
}

export function validateReading(input) {
  const temperature = Number(input.temperature);
  const humidity = Number(input.humidity);
  const battery = Number(input.battery);
  if (!Number.isFinite(temperature) || temperature < -50 || temperature > 80) throw new Error("temperature must be between -50 and 80 C");
  if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) throw new Error("humidity must be between 0 and 100 percent");
  if (!Number.isFinite(battery) || battery < 0 || battery > 100) throw new Error("battery must be between 0 and 100 percent");
  const timestamp = input.timestamp ? new Date(input.timestamp) : new Date();
  if (Number.isNaN(timestamp.getTime())) throw new Error("timestamp must be a valid ISO date");
  return {
    timestamp: timestamp.toISOString(), temperature, humidity, battery,
    doorOpen: Boolean(input.doorOpen), tamper: Boolean(input.tamper),
    status: input.status === "offline" ? "offline" : "online",
    location: input.location && Number.isFinite(Number(input.location.lat)) && Number.isFinite(Number(input.location.lng))
      ? { lat: Number(input.location.lat), lng: Number(input.location.lng) } : null,
  };
}

function detectAnomalies(reading, previousReading, device) {
  const anomalies = [];
  const outside = reading.temperature < 2 || reading.temperature > 8;
  const previousOutside = previousReading && (previousReading.temperature < 2 || previousReading.temperature > 8);
  const minutesOutside = outside && previousOutside ? Math.max(0, (new Date(reading.timestamp) - new Date(previousReading.timestamp)) / 60000) : 0;
  if (outside) anomalies.push({ type: minutesOutside >= INTEGRITY_THRESHOLDS.prolongedExcursionMinutes ? "PROLONGED_TEMPERATURE_EXCURSION" : "TEMPERATURE_EXCURSION", severity: minutesOutside >= INTEGRITY_THRESHOLDS.prolongedExcursionMinutes ? "CRITICAL" : "WARNING", recommendedAction: "HOLD", evidence: { currentTemperatureC: reading.temperature, durationMinutes: Math.round(minutesOutside), safeRangeC: [2, 8] } });
  else if (reading.temperature <= 2.5 || reading.temperature >= 7.5) anomalies.push({ type: "TEMPERATURE_NEAR_BOUNDARY", severity: "WARNING", recommendedAction: "MONITOR", evidence: { currentTemperatureC: reading.temperature } });
  if (previousReading && Math.abs(reading.temperature - previousReading.temperature) >= INTEGRITY_THRESHOLDS.suddenChangeC) anomalies.push({ type: "SUDDEN_TEMPERATURE_CHANGE", severity: "WARNING", recommendedAction: "HOLD", evidence: { previousTemperatureC: previousReading.temperature, currentTemperatureC: reading.temperature } });
  if (reading.doorOpen || reading.tamper) anomalies.push({ type: "TAMPER_EVENT", severity: "CRITICAL", recommendedAction: "HOLD", evidence: { doorOpen: reading.doorOpen, tamper: reading.tamper } });
  if (reading.status === "offline") anomalies.push({ type: "DEVICE_OFFLINE", severity: "CRITICAL", recommendedAction: "HOLD", evidence: { status: reading.status } });
  if (reading.battery < INTEGRITY_THRESHOLDS.lowBatteryPercent) anomalies.push({ type: "LOW_BATTERY", severity: "WARNING", recommendedAction: "MONITOR", evidence: { batteryPercent: reading.battery } });
  return anomalies.map((anomaly) => ({ ...anomaly, affectedBatchId: device.batchId || null, affectedVialId: device.vialId || null }));
}

export function ingestSensorReading(deviceId, input, actor = "device-gateway") {
  const devices = readJsonArray(files.devices);
  const deviceIndex = devices.findIndex((device) => device.id === deviceId);
  if (deviceIndex < 0) throw new Error("Cold-chain device not found");
  const normalized = validateReading(input);
  const readings = readJsonArray(files.readings);
  const previousReading = readings.filter((reading) => reading.deviceId === deviceId).at(-1);
  const reading = { id: randomUUID(), deviceId, ...normalized, receivedAt: nowIso() };
  writeJsonAtomicSync(files.readings, [...readings, reading]);
  const detected = detectAnomalies(reading, previousReading, devices[deviceIndex]);
  const existing = readJsonArray(files.anomalies);
  const newEvents = detected.map((item) => ({ id: randomUUID(), deviceId, type: item.type, severity: item.severity, detectedAt: reading.timestamp, startTime: previousReading?.timestamp || reading.timestamp, evidence: item.evidence, affectedBatchId: item.affectedBatchId, affectedVialId: item.affectedVialId, recommendedAction: item.recommendedAction, status: "OPEN" }));
  const resolved = !newEvents.length && reading.status === "online" && reading.temperature >= 2 && reading.temperature <= 8 && !reading.doorOpen && !reading.tamper
    ? existing.map((event) => event.deviceId === deviceId && event.status === "OPEN" ? { ...event, status: "RESOLVED", resolvedAt: reading.timestamp } : event)
    : existing;
  if (newEvents.length || JSON.stringify(resolved) !== JSON.stringify(existing)) writeJsonAtomicSync(files.anomalies, [...resolved, ...newEvents]);
  devices[deviceIndex] = { ...devices[deviceIndex], status: reading.status, lastSeenAt: reading.timestamp, currentTemperature: reading.temperature, currentHumidity: reading.humidity, battery: reading.battery };
  writeJsonAtomicSync(files.devices, devices);
  appendProvenance(deviceId, "SENSOR_READING_INGESTED", actor, { readingId: reading.id, temperature: reading.temperature, humidity: reading.humidity, battery: reading.battery, doorOpen: reading.doorOpen, tamper: reading.tamper, status: reading.status });
  for (const anomaly of newEvents) {
    appendProvenance(deviceId, "ANOMALY_DETECTED", "integrity-engine", anomaly);
    if (anomaly.affectedBatchId) appendProvenance(anomaly.affectedBatchId, "ANOMALY_ASSOCIATED", "integrity-engine", anomaly);
    if (anomaly.affectedVialId) appendProvenance(anomaly.affectedVialId, "ANOMALY_ASSOCIATED", "integrity-engine", anomaly);
  }
  return { reading, anomalies: newEvents };
}

export function listIntegrityDashboard() {
  const devices = readJsonArray(files.devices); const anomalies = readJsonArray(files.anomalies); const verifications = readJsonArray(files.verifications); const vials = readJsonArray(files.vials);
  return { demoMode: true, syntheticDataLabel: "Demo / Synthetic Data", thresholds: INTEGRITY_THRESHOLDS, summary: { activeDevices: devices.filter((device) => device.status !== "offline").length, normalDevices: devices.filter((device) => device.status !== "offline" && device.currentTemperature >= 2 && device.currentTemperature <= 8).length, warnings: anomalies.filter((event) => event.status === "OPEN" && event.severity === "WARNING").length, criticalEvents: anomalies.filter((event) => event.status === "OPEN" && event.severity === "CRITICAL").length, vaccinesOnHold: vials.filter((vial) => vial.status === "HOLD").length }, devices, anomalies: anomalies.slice(-20).reverse(), recentVerifications: verifications.slice(-10).reverse() };
}

export function listDeviceReadings(deviceId, limit = 50) { return readJsonArray(files.readings).filter((reading) => reading.deviceId === deviceId).slice(-limit); }
export function getVialByCode(code) { return readJsonArray(files.vials).find((vial) => vial.id === code || vial.qrCode === code) || null; }

export function verifyVial(code, verifier = "healthcare-worker") {
  const vial = getVialByCode(code); if (!vial) throw new Error("Vaccine vial not found");
  const batch = readJsonArray(files.batches).find((item) => item.id === vial.batchId); if (!batch) throw new Error("Vaccine batch not found");
  const anomalies = readJsonArray(files.anomalies).filter((event) => event.affectedVialId === vial.id || event.affectedBatchId === batch.id);
  const provenance = verifyProvenance(vial.id); const reasons = []; let result = "SAFE";
  if (new Date(batch.expiryDate).getTime() < Date.now()) { result = "REJECT"; reasons.push({ code: "EXPIRED", message: `Batch expired on ${batch.expiryDate}` }); }
  const holdEvents = anomalies.filter((event) => event.status === "OPEN" && event.recommendedAction === "HOLD");
  if (result !== "REJECT" && holdEvents.length) { result = "HOLD"; for (const event of holdEvents) reasons.push({ code: event.type, message: `${event.type.replaceAll("_", " ")} detected`, evidence: event.evidence }); }
  if (!provenance.valid) { result = "REJECT"; reasons.push({ code: "PROVENANCE_INVALID", message: provenance.reason }); }
  if (!reasons.length) reasons.push({ code: "INTEGRITY_CLEAR", message: "Batch is in date, no hold events are open, and provenance is valid" });
  const event = { id: randomUUID(), vialId: vial.id, batchId: batch.id, scannedAt: nowIso(), verifier, result, reasons, provenance };
  writeJsonAtomicSync(files.verifications, [...readJsonArray(files.verifications), event]);
  writeJsonAtomicSync(files.vials, readJsonArray(files.vials).map((item) => item.id === vial.id ? { ...item, status: result, lastVerifiedAt: event.scannedAt } : item));
  appendProvenance(vial.id, "VIAL_VERIFIED", verifier, { verificationId: event.id, result, reasons });
  return { vial: { ...vial, status: result }, batch, verification: event };
}

function resolveOpenDeviceAnomalies(deviceId, resolvedAt = nowIso()) {
  const anomalies = readJsonArray(files.anomalies);
  const updated = anomalies.map((event) => event.deviceId === deviceId && event.status === "OPEN" ? { ...event, status: "RESOLVED", resolvedAt } : event);
  if (JSON.stringify(updated) !== JSON.stringify(anomalies)) writeJsonAtomicSync(files.anomalies, updated);
}
export function runDemoScenario(scenario, actor = "demo-presenter") {
  const device = readJsonArray(files.devices)[0]; if (!device) throw new Error("Demo device is not seeded");
  const base = { timestamp: nowIso(), humidity: 52, battery: 86, doorOpen: false, tamper: false, status: "online" };
  const scenarios = { NORMAL: { ...base, temperature: 4.5 }, TEMPERATURE_EXCURSION: { ...base, temperature: 12 }, TAMPER_EVENT: { ...base, temperature: 4.8, doorOpen: true, tamper: true }, DEVICE_OFFLINE: { ...base, temperature: 5, status: "offline" }, LOW_BATTERY: { ...base, temperature: 5, battery: 12 } };
  if (!scenarios[scenario]) throw new Error("Unsupported demo scenario");
  if (scenario === "NORMAL") {
    const normal = { ...base, temperature: 4.5 };
    const result = ingestSensorReading(device.id, normal, actor);
    resolveOpenDeviceAnomalies(device.id, result.reading.timestamp);
    return { scenario, deviceId: device.id, ...result, anomalies: [] };
  }
  if (scenario === "TEMPERATURE_EXCURSION") {
    const baseline = { ...base, timestamp: new Date(Date.now() - 15 * 60000).toISOString(), temperature: 12 };
    ingestSensorReading(device.id, baseline, actor);
  }
  return { scenario, deviceId: device.id, ...ingestSensorReading(device.id, scenarios[scenario], actor) };
}

export function getProvenance(entityId) { return { entityId, events: readJsonArray(files.provenance).filter((event) => event.entityId === entityId), verification: verifyProvenance(entityId) }; }
