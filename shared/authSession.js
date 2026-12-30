import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const cookieName = "swasthya_session";

export function isDemoMode() {
  if (process.env.DEMO_MODE !== undefined) return process.env.DEMO_MODE === "true";
  return !process.env.VERCEL && process.env.NODE_ENV !== "production";
}

function getSecret() {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (isDemoMode()) return "local-demo-auth-secret";
  throw new Error("AUTH_SECRET is required outside demo mode");
}

function encode(value) { return Buffer.from(JSON.stringify(value)).toString("base64url"); }
function sign(value) { return createHmac("sha256", getSecret()).update(value).digest("base64url"); }

export function createSessionToken(session) {
  const payload = encode({ ...session, issuedAt: Date.now(), expiresAt: Date.now() + 12 * 60 * 60 * 1000 });
  return `${payload}.${sign(payload)}`;
}

export function parseSessionToken(token) {
  try {
    if (!token || !token.includes(".")) return null;
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;
    const expected = sign(payload);
    if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof session?.userId === "string" && typeof session?.role === "string" && session.expiresAt > Date.now() ? session : null;
  } catch { return null; }
}

export function getRequestSession(req) {
  const cookieHeader = typeof req.headers?.cookie === "string" ? req.headers.cookie : "";
  const cookieToken = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  const authHeader = typeof req.headers?.authorization === "string" ? req.headers.authorization.replace(/^Bearer\s+/i, "") : null;
  return parseSessionToken(cookieToken || authHeader);
}

export function setSessionCookie(res, token) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === "production";
  res.setHeader("Set-Cookie", `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure ? "; Secure" : ""}`);
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
