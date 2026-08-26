import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-1-test-secret";
const { handleApiRequest } = await import("../server/mockApiHandler.js");
const { getDataFilePath } = await import("../shared/runtimeData.js");

const dataFiles = ["users.json"];
const backups = new Map(dataFiles.map((file) => [file, readFileSync(getDataFilePath(file), "utf8")]));

function request(method, url, body, cookie) {
  return new Promise(async (resolve, reject) => {
    const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
    req.method = method;
    req.url = url;
    req.headers = cookie ? { cookie } : {};
    const chunks = [];
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      end(value) {
        try {
          resolve({ status: this.statusCode, headers: this.headers, body: value ? JSON.parse(value) : null });
        } catch (error) { reject(error); }
      },
    };
    try { await handleApiRequest(req, res); } catch (error) { reject(error); }
  });
}

function cookieFrom(response) {
  return response.headers["Set-Cookie"].split(";", 1)[0];
}

try {
  writeFileSync(getDataFilePath("users.json"), `${JSON.stringify([{ id: 1, name: "Demo Parent", phone: "", language: "en", notifications_enabled: true, created_at: new Date().toISOString() }], null, 2)}\n`);

  const bootstrap = await request("POST", "/api/auth/demo-session");
  assert.equal(bootstrap.status, 200);
  const bootstrapCookie = cookieFrom(bootstrap);
  assert.equal((await request("GET", "/api/auth/session", undefined, bootstrapCookie)).status, 200);

  const challenge = await request("POST", "/api/auth/demo-otp/request", { name: "Second Parent", phone: "9876543210" });
  assert.equal(challenge.status, 200);
  assert.match(challenge.body.demoOtp, /^\d{6}$/);
  assert.ok(challenge.body.challengeId);
  assert.ok(challenge.body.expiresAt);

  const verified = await request("POST", "/api/auth/demo-otp/verify", {
    challengeId: challenge.body.challengeId,
    otp: challenge.body.demoOtp,
  });
  assert.equal(verified.status, 200);
  const secondCookie = cookieFrom(verified);
  assert.equal(verified.body.user.id, "2");
  assert.notEqual(secondCookie, bootstrapCookie);
  assert.equal((await request("GET", "/api/auth/session", undefined, secondCookie)).body.user.name, "Second Parent");

  const reused = await request("POST", "/api/auth/demo-otp/verify", {
    challengeId: challenge.body.challengeId,
    otp: challenge.body.demoOtp,
  });
  assert.equal(reused.status, 400);

  const invalid = await request("POST", "/api/auth/demo-otp/request", { name: "x", phone: "12" });
  assert.equal(invalid.status, 400);

  const signout = await request("POST", "/api/auth/sign-out", undefined, secondCookie);
  assert.equal(signout.status, 204);
  assert.match(signout.headers["Set-Cookie"], /Max-Age=0/);

  process.env.DEMO_OTP_TTL_MS = "1";
  const expiring = await request("POST", "/api/auth/demo-otp/request", { name: "Expiring Parent", phone: "9123456789" });
  await new Promise((resolve) => setTimeout(resolve, 5));
  const expired = await request("POST", "/api/auth/demo-otp/verify", { challengeId: expiring.body.challengeId, otp: expiring.body.demoOtp });
  assert.equal(expired.status, 400);

  console.log("demo auth lifecycle tests passed");
} finally {
  for (const [file, contents] of backups) writeFileSync(getDataFilePath(file), contents, "utf8");
}
