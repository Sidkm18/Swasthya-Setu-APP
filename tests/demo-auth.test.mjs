import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createRepositoryHarness } from "./helpers/repositoryHarness.mjs";

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-1-test-secret";

const harness = createRepositoryHarness("swasthya-demo-auth-");
const { handleApiRequest } = await import("../server/mockApiHandler.js");
const { parseSessionToken } = await import("../shared/authSession.js");

function request(method, url, body, cookie, extraHeaders = {}) {
  return new Promise(async (resolve, reject) => {
    const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
    req.method = method;
    req.url = url;
    req.headers = { ...(cookie ? { cookie } : {}), ...extraHeaders };
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(value) {
        try {
          resolve({ status: this.statusCode, headers: this.headers, body: value ? JSON.parse(value) : null });
        } catch (error) {
          reject(error);
        }
      },
    };

    try {
      await handleApiRequest(req, res);
    } catch (error) {
      reject(error);
    }
  });
}

function cookieFrom(response) {
  return response.headers["Set-Cookie"].split(";", 1)[0];
}

try {
  await harness.reset({
    "users.json": [
      {
        id: 1,
        name: "Demo Parent",
        phone: "",
        language: "en",
        notifications_enabled: true,
        created_at: new Date().toISOString(),
      },
    ],
  });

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
  assert.notEqual(verified.body.user.id, bootstrap.body.user.id);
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
  const expired = await request("POST", "/api/auth/demo-otp/verify", {
    challengeId: expiring.body.challengeId,
    otp: expiring.body.demoOtp,
  });
  assert.equal(expired.status, 400);

  process.env.DEMO_MODE = "false";
  process.env.NODE_ENV = "production";
  delete process.env.AUTH_SECRET;
  assert.equal(parseSessionToken("not-a-token"), null);
  assert.equal(parseSessionToken("eyJ1c2VySWQiOiIxIn0."), null);
  const denied = await request("POST", "/api/auth/demo-session");
  assert.equal(denied.status, 403);
  process.env.DEMO_MODE = "true";
  process.env.AUTH_SECRET = "task-1-test-secret";
  delete process.env.NODE_ENV;

  process.env.DEMO_OTP_MAX_ATTEMPTS = "2";
  const exhaustionIp = { "x-forwarded-for": "203.0.113.41" };
  const exhaustChallenge = await request(
    "POST",
    "/api/auth/demo-otp/request",
    { name: "Exhausted Parent", phone: "9876543211" },
    undefined,
    exhaustionIp,
  );
  assert.equal(
    (await request(
      "POST",
      "/api/auth/demo-otp/verify",
      { challengeId: exhaustChallenge.body.challengeId, otp: "000000" },
      undefined,
      exhaustionIp,
    )).status,
    400,
  );
  assert.equal(
    (await request(
      "POST",
      "/api/auth/demo-otp/verify",
      { challengeId: exhaustChallenge.body.challengeId, otp: "000000" },
      undefined,
      exhaustionIp,
    )).status,
    400,
  );
  assert.equal(
    (await request(
      "POST",
      "/api/auth/demo-otp/verify",
      { challengeId: exhaustChallenge.body.challengeId, otp: exhaustChallenge.body.demoOtp },
      undefined,
      exhaustionIp,
    )).status,
    400,
  );

  process.env.DEMO_AUTH_REQUEST_RATE_LIMIT = "1";
  process.env.DEMO_AUTH_RATE_LIMIT_WINDOW_MS = "60000";
  const limitedIp = { "x-forwarded-for": "203.0.113.42" };
  assert.equal(
    (await request("POST", "/api/auth/demo-otp/request", { name: "Limited Parent", phone: "9876543212" }, undefined, limitedIp))
      .status,
    200,
  );
  const rateLimited = await request(
    "POST",
    "/api/auth/demo-otp/request",
    { name: "Limited Parent", phone: "9876543212" },
    undefined,
    limitedIp,
  );
  assert.equal(rateLimited.status, 429);
  assert.ok(rateLimited.headers["Retry-After"]);

  process.env.DEMO_AUTH_VERIFY_RATE_LIMIT = "1";
  const verifyLimitedIp = { "x-forwarded-for": "203.0.113.43" };
  const verifyChallenge = await request(
    "POST",
    "/api/auth/demo-otp/request",
    { name: "Verify Limited Parent", phone: "9876543213" },
    undefined,
    verifyLimitedIp,
  );
  assert.equal(
    (await request(
      "POST",
      "/api/auth/demo-otp/verify",
      { challengeId: verifyChallenge.body.challengeId, otp: "000000" },
      undefined,
      verifyLimitedIp,
    )).status,
    400,
  );
  const verifyRateLimited = await request(
    "POST",
    "/api/auth/demo-otp/verify",
    { challengeId: verifyChallenge.body.challengeId, otp: verifyChallenge.body.demoOtp },
    undefined,
    verifyLimitedIp,
  );
  assert.equal(verifyRateLimited.status, 429);
  assert.ok(verifyRateLimited.headers["Retry-After"]);

  console.log("demo auth lifecycle tests passed");
} finally {
  delete process.env.DEMO_AUTH_REQUEST_RATE_LIMIT;
  delete process.env.DEMO_AUTH_VERIFY_RATE_LIMIT;
  delete process.env.DEMO_AUTH_RATE_LIMIT_WINDOW_MS;
  delete process.env.DEMO_OTP_MAX_ATTEMPTS;
  delete process.env.DEMO_OTP_TTL_MS;
  process.env.DEMO_MODE = "true";
  process.env.AUTH_SECRET = "task-1-test-secret";
  delete process.env.NODE_ENV;
  harness.cleanup();
}
