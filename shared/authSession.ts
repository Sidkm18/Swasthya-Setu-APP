import { createHmac, timingSafeEqual } from "node:crypto";

const cookieName = "swasthya_session";
export type Session = { userId: string; role: string; issuedAt?: number; expiresAt?: number };

export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE !== undefined) return process.env.DEMO_MODE === "true";
  return !process.env.VERCEL && process.env.NODE_ENV !== "production";
}

function getSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (isDemoMode()) return "local-demo-auth-secret";
  throw new Error("AUTH_SECRET is required outside demo mode");
}

function encode(value: unknown): string { return Buffer.from(JSON.stringify(value)).toString("base64url"); }
function sign(value: string): string { return createHmac("sha256", getSecret()).update(value).digest("base64url"); }

export function createSessionToken(session: Session): string {
  const now = Date.now();
  const payload = encode({ ...session, issuedAt: now, expiresAt: now + 12 * 60 * 60 * 1000 });
  return `${payload}.${sign(payload)}`;
}

export function parseSessionToken(token?: string): Session | null {
  try {
    if (!token || !token.includes(".")) return null;
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return null;
    const expected = sign(payload);
    if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    return typeof session?.userId === "string" && typeof session?.role === "string" && Boolean(session.expiresAt && session.expiresAt > Date.now()) ? session : null;
  } catch { return null; }
}

export function getRequestSession(req: { headers?: Record<string, string | string[] | undefined> }): Session | null {
  const cookieHeader = typeof req.headers?.cookie === "string" ? req.headers.cookie : "";
  const cookieToken = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  const authorization = req.headers?.authorization;
  const authHeader = typeof authorization === "string" ? authorization.replace(/^Bearer\s+/i, "") : null;
  return parseSessionToken(cookieToken || authHeader || undefined);
}

export function setSessionCookie(res: { setHeader(name: string, value: string): void }, token: string): void {
  const secure = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  res.setHeader("Set-Cookie", `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure ? "; Secure" : ""}`);
}

export function clearSessionCookie(res: { setHeader(name: string, value: string): void }): void {
  res.setHeader("Set-Cookie", `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
