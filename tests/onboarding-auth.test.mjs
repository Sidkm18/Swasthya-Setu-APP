import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { handleApiRequest } from "../server/mockApiHandler.js";
import { createSessionToken } from "../shared/authSession.js";
import { getDataFilePath } from "../shared/runtimeData.js";

const dataFiles = ["users.json", "children.json", "vaccine_records.json", "bookings.json"];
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
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(value) {
        try {
          resolve({
            status: this.statusCode,
            headers: this.headers,
            body: value ? JSON.parse(value) : null,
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

function cookieFor(userId) {
  return `swasthya_session=${createSessionToken({ userId: String(userId), role: "parent" })}`;
}

try {
  const users = [
    { id: 1, name: "Parent", phone: "", language: "en", notifications_enabled: true, created_at: "2026-01-01T00:00:00.000Z" },
    { id: 2, name: "Second Parent", phone: "", language: "en", notifications_enabled: true, created_at: "2026-01-01T00:00:00.000Z" },
  ];
  writeJsonFile("users.json", users);
  writeJsonFile("children.json", []);
  writeJsonFile("vaccine_records.json", []);
  writeJsonFile("bookings.json", []);

  const auth = await request("POST", "/api/auth/demo-session");
  assert.equal(auth.status, 200);
  const sessionCookie = auth.headers["Set-Cookie"].split(";", 1)[0];
  const session = await request("GET", "/api/auth/session", undefined, sessionCookie);
  assert.equal(session.status, 200);
  assert.equal(session.body.authenticated, true);

  const profile = await request("PUT", "/api/users/profile", {
    name: "First Parent",
    language: "en",
    notificationsEnabled: true,
  }, sessionCookie);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.name, "First Parent");

  const child = await request("POST", "/api/children", {
    name: "First Child",
    dob: "2025-01-01",
    gender: "female",
  }, sessionCookie);
  assert.equal(child.status, 201);
  assert.equal(child.body.name, "First Child");

  const birthVaccine = await request("POST", `/api/children/${child.body.id}/vaccines/1/complete`, {
    completedDate: "2025-01-01",
    notes: "Marked during onboarding as given at birth",
  }, sessionCookie);
  assert.equal(birthVaccine.status, 200);

  const children = await request("GET", "/api/children", undefined, sessionCookie);
  assert.equal(children.status, 200);
  assert.deepEqual(children.body.map((item) => item.id), [child.body.id]);

  const anonymous = await request("GET", "/api/children");
  assert.equal(anonymous.status, 401);

  const secondUserCookie = cookieFor(2);
  const foreignChild = await request("POST", "/api/children", {
    name: "Second Child",
    dob: "2025-01-01",
    gender: "male",
  }, secondUserCookie);
  assert.equal(foreignChild.status, 201);

  const foreignRead = await request("GET", `/api/children/${foreignChild.body.id}`, undefined, sessionCookie);
  assert.equal(foreignRead.status, 404);
  const foreignMutation = await request("POST", `/api/children/${foreignChild.body.id}/vaccines/1/complete`, {
    completedDate: "2025-01-01",
  }, sessionCookie);
  assert.equal(foreignMutation.status, 404);
  const foreignDelete = await request("DELETE", `/api/children/${foreignChild.body.id}`, undefined, sessionCookie);
  assert.equal(foreignDelete.status, 404);
  const foreignSchedule = await request("GET", `/api/children/${foreignChild.body.id}/vaccine-schedule`, undefined, sessionCookie);
  assert.equal(foreignSchedule.status, 404);

  console.log("onboarding auth regression tests passed");
} finally {
  for (const [file, contents] of backups) writeFileSync(getDataFilePath(file), contents, "utf8");
}

function writeJsonFile(file, value) {
  writeFileSync(getDataFilePath(file), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
