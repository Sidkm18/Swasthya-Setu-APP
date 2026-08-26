import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { createSessionToken, isDemoMode } from "./authSession.js";
import { demoOtpRequestSchema, demoOtpVerifySchema, demoUserInputSchema } from "./authSchemas.js";
import { getRepository } from "./runtimeData.js";

const challenges = new Map();
const ttl = () => Math.max(1, Math.min(Number(process.env.DEMO_OTP_TTL_MS || 300000), 600000));
const maxAttempts = () => Math.max(1, Math.min(Number(process.env.DEMO_OTP_MAX_ATTEMPTS || 5), 10));
const rateLimits = new Map();
const rateWindow = () => Math.max(1000, Math.min(Number(process.env.DEMO_AUTH_RATE_LIMIT_WINDOW_MS || 60000), 3600000));
const rateMax = (kind) =>
  Math.max(
    1,
    Math.min(
      Number(
        process.env[kind === "request" ? "DEMO_AUTH_REQUEST_RATE_LIMIT" : "DEMO_AUTH_VERIFY_RATE_LIMIT"] ||
          (kind === "request" ? 5 : 10),
      ),
      100,
    ),
  );

function requireDemo() {
  if (!isDemoMode()) {
    throw new Error("Demo authentication is disabled");
  }
}

function hashOtp(otp, salt) {
  return createHash("sha256").update(`${salt}:${otp}`).digest("hex");
}

function toProfile(row) {
  return {
    id: String(row.id),
    name: row.name,
    phone: row.phone,
    language: row.language || "en",
    notificationsEnabled: row.notifications_enabled !== false,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function consumeDemoAuthRateLimit(kind, key) {
  requireDemo();
  const now = Date.now();
  const id = `${kind}:${key || "unknown"}`;
  const entries = (rateLimits.get(id) || []).filter((timestamp) => now - timestamp < rateWindow());
  if (entries.length >= rateMax(kind)) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entries[0] + rateWindow() - now) / 1000));
    rateLimits.set(id, entries);
    return { allowed: false, retryAfterSeconds };
  }
  entries.push(now);
  rateLimits.set(id, entries);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function requestDemoOtp(input) {
  requireDemo();
  const { name, phone } = demoOtpRequestSchema.parse(input);
  const challengeId = randomBytes(18).toString("base64url");
  const demoOtp = String(randomInt(100000, 1000000));
  const salt = randomBytes(16).toString("hex");
  const expiresAt = Date.now() + ttl();
  challenges.set(challengeId, { name, phone, salt, otpHash: hashOtp(demoOtp, salt), expiresAt, attempts: 0 });
  return { challengeId, demoOtp, expiresAt: new Date(expiresAt).toISOString() };
}

export async function createDemoUser(input) {
  requireDemo();
  const { name, phone } = demoUserInputSchema.parse(input);
  const repository = await getRepository();
  return repository.transaction(async (tx) => {
    const users = await tx.users.list();
    const nextId = await tx.users.nextNumericId();
    const row = {
      id: nextId,
      name,
      phone,
      language: "en",
      notifications_enabled: true,
      created_at: new Date().toISOString(),
    };
    await tx.users.insert(row);
    return toProfile(row);
  });
}

export async function verifyDemoOtp(input) {
  requireDemo();
  const { challengeId, otp } = demoOtpVerifySchema.parse(input);
  const challenge = challenges.get(challengeId);
  if (!challenge || challenge.expiresAt <= Date.now() || challenge.attempts >= maxAttempts()) {
    throw new Error("OTP expired or invalid");
  }
  challenge.attempts += 1;
  const actual = Buffer.from(hashOtp(otp, challenge.salt));
  const expected = Buffer.from(challenge.otpHash);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error("OTP expired or invalid");
  }
  challenges.delete(challengeId);
  const user = await createDemoUser({ name: challenge.name, phone: challenge.phone, otp });
  return {
    userId: user.id,
    token: createSessionToken({ userId: user.id, role: "parent" }),
    user,
  };
}
