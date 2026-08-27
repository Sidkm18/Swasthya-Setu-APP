import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Readable } from "node:stream";
import { createRepositoryHarness } from "./helpers/repositoryHarness.mjs";

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-5-test-secret";
process.env.SARVAM_API_KEY = "";
process.env.GEMINI_API_KEY = "";
delete process.env.INTEGRITY_GATEWAY_KEY;
delete process.env.MIDDLEWARE_INTEGRATION_KEY;

const harness = createRepositoryHarness("swasthya-integration-security-");
const defaultUsers = harness.readSeedFile("users.json");
await harness.reset({
  "users.json": [
    ...defaultUsers,
    {
      id: 9,
      name: "Rate Limited Parent",
      phone: "9999999999",
      language: "en",
      notifications_enabled: true,
      created_at: "2026-08-26T10:05:00.000Z",
    },
  ],
});

const { handleApiRequest } = await import("../server/mockApiHandler.js");
const { createSessionToken } = await import("../shared/authSession.js");

function sessionCookie(userId) {
  return `swasthya_session=${createSessionToken({ userId: String(userId), role: "parent" })}`;
}

function request(method, url, options = {}) {
  const {
    body,
    rawBody,
    cookie,
    headers = {},
  } = options;

  const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
  const req = Readable.from(payload === undefined ? [] : [payload]);
  req.method = method;
  req.url = url;
  req.headers = {
    ...(payload !== undefined && rawBody === undefined ? { "content-type": "application/json" } : {}),
    ...(cookie ? { cookie } : {}),
    ...headers,
  };

  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(value) {
        try {
          const text = typeof value === "string" ? value : value ? value.toString("utf8") : "";
          const contentType = this.headers["Content-Type"] || this.headers["content-type"] || "";
          resolve({
            status: this.statusCode,
            headers: this.headers,
            text,
            body: text && String(contentType).includes("application/json") ? JSON.parse(text) : null,
          });
        } catch (error) {
          reject(error);
        }
      },
    };

    handleApiRequest(req, res).catch(reject);
  });
}

test("voice routes require an authenticated app session", async () => {
  const stt = await request("POST", "/api/voice/stt", {
    body: {
      audioBase64: Buffer.from("voice").toString("base64"),
      mimeType: "audio/webm",
      languageCode: "en-IN",
    },
  });
  assert.equal(stt.status, 401);
  assert.match(stt.body?.error ?? "", /auth/i);

  const tts = await request("GET", "/api/voice/tts?text=hello&languageCode=en-IN");
  assert.equal(tts.status, 401);
  assert.match(tts.body?.error ?? "", /auth/i);
});

test("voice routes reject oversized content before contacting Sarvam", async () => {
  process.env.SARVAM_API_KEY = "sarvam-test-key";

  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response(JSON.stringify({ transcript: "ok", audios: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const stt = await request("POST", "/api/voice/stt", {
      cookie: sessionCookie(1),
      body: {
        audioBase64: "a".repeat(6_000_001),
        mimeType: "audio/webm",
        languageCode: "en-IN",
      },
    });
    assert.equal(stt.status, 400);

    const tts = await request(
      "GET",
      `/api/voice/tts?text=${"a".repeat(2600)}&languageCode=en-IN&rate=1`,
      { cookie: sessionCookie(1) },
    );
    assert.equal(tts.status, 400);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.SARVAM_API_KEY = "";
  }
});

test("voice requests are rate limited with retry hints", async () => {
  process.env.SARVAM_API_KEY = "sarvam-test-key";

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ transcript: "heard" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });

  try {
    const first = await request("POST", "/api/voice/stt", {
      cookie: sessionCookie(9),
      body: {
        audioBase64: Buffer.from("voice").toString("base64"),
        mimeType: "audio/webm",
        languageCode: "en-IN",
      },
    });
    assert.equal(first.status, 200);

    const second = await request("POST", "/api/voice/stt", {
      cookie: sessionCookie(9),
      body: {
        audioBase64: Buffer.from("voice").toString("base64"),
        mimeType: "audio/webm",
        languageCode: "en-IN",
      },
    });
    assert.equal(second.status, 429);
    assert.ok(second.headers["Retry-After"]);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.SARVAM_API_KEY = "";
  }
});

test("integrity dashboard is public only in demo mode", async () => {
  process.env.DEMO_MODE = "true";
  const demoResponse = await request("GET", "/api/integrity/dashboard");
  assert.equal(demoResponse.status, 200);

  process.env.DEMO_MODE = "false";
  const lockedResponse = await request("GET", "/api/integrity/dashboard");
  assert.equal(lockedResponse.status, 401);
  assert.match(lockedResponse.body?.error ?? "", /auth/i);

  process.env.DEMO_MODE = "true";
});

test("integrity ingestion requires a configured gateway credential", async () => {
  process.env.DEMO_MODE = "true";

  const denied = await request("POST", "/api/integrity/devices/CC-001/readings", {
    body: {
      temperature: 4.5,
      humidity: 52,
      battery: 86,
      status: "online",
    },
  });
  assert.equal(denied.status, 401);

  process.env.INTEGRITY_GATEWAY_KEY = "gateway-secret";
  const allowed = await request("POST", "/api/integrity/devices/CC-001/readings", {
    headers: { "x-gateway-key": "gateway-secret" },
    body: {
      temperature: 4.5,
      humidity: 52,
      battery: 86,
      status: "online",
    },
  });
  assert.equal(allowed.status, 201);

  delete process.env.INTEGRITY_GATEWAY_KEY;
});

test("hardware proxy fails closed when middleware credentials are missing", async () => {
  process.env.HARDWARE_MIDDLEWARE_BASE_URL = "https://middleware.example.test";
  delete process.env.MIDDLEWARE_INTEGRATION_KEY;

  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error("upstream should not be called without middleware credentials");
  };

  try {
    const response = await request("GET", "/api/hardware/middleware/info", {
      cookie: sessionCookie(1),
    });
    assert.equal(response.status, 503);
    assert.match(response.body?.error ?? "", /credential|integration/i);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.HARDWARE_MIDDLEWARE_BASE_URL;
  }
});

test("assistant route reads Gemini configuration at request time", async () => {
  process.env.GEMINI_API_KEY = "";

  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "GENERAL",
                    type: "info",
                    message: "Gemini reply",
                    suggestions: ["Next", "More"],
                  }),
                },
              ],
            },
          },
        ],
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      },
    );
  };

  try {
    process.env.GEMINI_API_KEY = "gemini-live-key";
    const response = await request("POST", "/api/assistant/query", {
      cookie: sessionCookie(1),
      body: {
        message: "hello",
        language: "en",
      },
    });
    assert.equal(response.status, 200);
    assert.equal(fetchCalls, 1);
    assert.equal(response.body?.message, "Gemini reply");
  } finally {
    globalThis.fetch = originalFetch;
    process.env.GEMINI_API_KEY = "";
  }
});

test("ordinary mute still blocks TTS requests while chat voice keeps the override path", () => {
  const voiceSource = readFileSync(new URL("../src/lib/voice.ts", import.meta.url), "utf8");
  const guideSource = readFileSync(new URL("../src/components/SwasthyaSewaGuide.tsx", import.meta.url), "utf8");

  assert.match(voiceSource, /if \(!ignoreTtsPreference && !useAppStore\.getState\(\)\.ttsEnabled\) return null;/);
  assert.match(guideSource, /fetchSarvamAudio\(prompt, language, speechRate, allowMutedTts\)/);
  assert.match(guideSource, /speakWithBrowser\(prompt, language, speechRate, allowMutedTts\)/);
});

test.after(() => {
  harness.cleanup();
});
