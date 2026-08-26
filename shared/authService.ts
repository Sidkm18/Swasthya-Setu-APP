import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDataFilePath } from "./runtimeData.js";
import { createSessionToken, isDemoMode } from "./authSession.js";
import { demoOtpRequestSchema, demoOtpVerifySchema, demoUserInputSchema } from "./authSchemas.js";

export type UserProfile = { id: string; name: string; phone: string; language: string; notificationsEnabled: boolean; createdAt: string };
export type DemoOtpChallenge = { challengeId: string; demoOtp: string; expiresAt: string };
export type DemoSession = { userId: string; token: string; user: UserProfile };
type Challenge = { name: string; phone: string; salt: string; otpHash: string; expiresAt: number; attempts: number };

const challenges = new Map<string, Challenge>();
const rateLimits = new Map<string, number[]>();
const usersFile = getDataFilePath("users.json");
const ttl = () => Math.max(1, Math.min(Number(process.env.DEMO_OTP_TTL_MS || 300000), 600000));
const maxAttempts = () => Math.max(1, Math.min(Number(process.env.DEMO_OTP_MAX_ATTEMPTS || 5), 10));
const rateWindow = () => Math.max(1000, Math.min(Number(process.env.DEMO_AUTH_RATE_LIMIT_WINDOW_MS || 60000), 3600000));
const rateMax = (kind: "request" | "verify") => Math.max(1, Math.min(Number(process.env[kind === "request" ? "DEMO_AUTH_REQUEST_RATE_LIMIT" : "DEMO_AUTH_VERIFY_RATE_LIMIT"] || (kind === "request" ? 5 : 10)), 100));
function readUsers(): Array<Record<string, any>> {
  if (!existsSync(usersFile)) return [];
  try { const value = JSON.parse(readFileSync(usersFile, "utf8")); return Array.isArray(value) ? value : []; } catch { return []; }
}
function writeUsers(users: Array<Record<string, any>>): void {
  const parent = path.dirname(usersFile); if (!existsSync(parent)) mkdirSync(parent, { recursive: true });
  const temporary = `${usersFile}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(users, null, 2)}\n`, "utf8"); renameSync(temporary, usersFile);
}

function requireDemo(): void { if (!isDemoMode()) throw new Error("Demo authentication is disabled"); }
function hashOtp(otp: string, salt: string): string { return createHash("sha256").update(`${salt}:${otp}`).digest("hex"); }
function toProfile(row: any): UserProfile { return { id: String(row.id), name: row.name, phone: row.phone, language: row.language || "en", notificationsEnabled: row.notifications_enabled !== false, createdAt: row.created_at || new Date().toISOString() }; }

export function consumeDemoAuthRateLimit(kind: "request" | "verify", key: string): { allowed: boolean; retryAfterSeconds: number } {
  requireDemo();
  const now = Date.now();
  const id = `${kind}:${key || "unknown"}`;
  const entries = (rateLimits.get(id) || []).filter((timestamp) => now - timestamp < rateWindow());
  if (entries.length >= rateMax(kind)) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entries[0] + rateWindow() - now) / 1000));
    rateLimits.set(id, entries);
    return { allowed: false, retryAfterSeconds };
  }
  entries.push(now); rateLimits.set(id, entries);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function requestDemoOtp(input: { name: string; phone: string }): DemoOtpChallenge {
  requireDemo();
  const { name, phone } = demoOtpRequestSchema.parse(input);
  const challengeId = randomBytes(18).toString("base64url");
  const demoOtp = String(randomInt(100000, 1000000));
  const salt = randomBytes(16).toString("hex");
  const expiresAt = Date.now() + ttl();
  challenges.set(challengeId, { name, phone, salt, otpHash: hashOtp(demoOtp, salt), expiresAt, attempts: 0 });
  return { challengeId, demoOtp, expiresAt: new Date(expiresAt).toISOString() };
}

export function createDemoUser(input: { name: string; phone: string; otp: string }): UserProfile {
  requireDemo();
  const { name, phone } = demoUserInputSchema.parse(input);
  const users: Array<Record<string, any>> = readUsers();
  const nextId = users.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
  const row = { id: nextId, name, phone, language: "en", notifications_enabled: true, created_at: new Date().toISOString() };
  writeUsers([...users, row]);
  return toProfile(row);
}

export function verifyDemoOtp(input: { challengeId: string; otp: string }): DemoSession {
  requireDemo();
  const { challengeId, otp } = demoOtpVerifySchema.parse(input);
  const challenge = challenges.get(challengeId);
  if (!challenge || challenge.expiresAt <= Date.now() || challenge.attempts >= maxAttempts()) throw new Error("OTP expired or invalid");
  challenge.attempts += 1;
  const actual = Buffer.from(hashOtp(otp, challenge.salt));
  const expected = Buffer.from(challenge.otpHash);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("OTP expired or invalid");
  challenges.delete(challengeId);
  const user = createDemoUser({ name: challenge.name, phone: challenge.phone, otp });
  return { userId: user.id, token: createSessionToken({ userId: user.id, role: "parent" }), user };
}
