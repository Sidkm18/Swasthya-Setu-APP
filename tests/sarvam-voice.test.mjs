import assert from "node:assert/strict";
import { Readable } from "node:stream";

import { createSessionToken } from "../shared/authSession.js";

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "voice-test-only";
const cookie = "swasthya_session=" + createSessionToken({ userId: "1", role: "parent" });
process.env.SARVAM_API_KEY = "test-sarvam-key";
const { handleApiRequest } = await import("../server/mockApiHandler.js");

function request(method, url, body) {
  return new Promise(async (resolve, reject) => {
    const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
    req.method = method;
    req.url = url;
    req.headers = { cookie, "content-type": "application/json" };
    const chunks = [];
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(value) {
        try {
          const contentType = this.headers["Content-Type"] || this.headers["content-type"] || "";
          resolve({
            status: this.statusCode,
            headers: this.headers,
            body: value && contentType.startsWith("audio/") ? Buffer.from(value) : value ? JSON.parse(value) : null,
          });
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

const originalFetch = globalThis.fetch;
try {
  let observedRequest;
  globalThis.fetch = async (url, options) => {
    observedRequest = { url: String(url), options };
    if (String(url).endsWith("/text-to-speech")) {
      return new Response(JSON.stringify({ audios: [Buffer.from("wav-audio").toString("base64")] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({
      request_id: "test-request",
      transcript: "Parent name",
      language_code: "en-IN",
    }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  const response = await request("POST", "/api/voice/stt", {
    audioBase64: Buffer.from("fake-audio").toString("base64"),
    mimeType: "audio/webm",
    languageCode: "en-IN",
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { transcript: "Parent name" });
  assert.equal(observedRequest.url, "https://api.sarvam.ai/speech-to-text");
  assert.equal(observedRequest.options.method, "POST");
  assert.equal(observedRequest.options.headers["api-subscription-key"], "test-sarvam-key");

  const form = observedRequest.options.body;
  assert.equal(form.get("model"), "saaras:v3");
  assert.equal(form.get("mode"), "transcribe");
  assert.equal(form.get("language_code"), "en-IN");
  assert.equal(form.get("file").type, "audio/webm");

  const audioResponse = await request("GET", "/api/voice/tts?text=Hello&languageCode=en-IN&rate=3");
  assert.equal(audioResponse.status, 200);
  assert.equal(audioResponse.headers["Content-Type"], "audio/wav");
  assert.deepEqual(audioResponse.body, Buffer.from("wav-audio"));
  assert.equal(observedRequest.url, "https://api.sarvam.ai/text-to-speech");
  assert.equal(JSON.parse(observedRequest.options.body).language_code, "en-IN");
  assert.equal(JSON.parse(observedRequest.options.body).speaker, "priya");
  assert.equal(JSON.parse(observedRequest.options.body).pace, 2);

  console.log("Sarvam voice regression tests passed");
} finally {
  globalThis.fetch = originalFetch;
}
