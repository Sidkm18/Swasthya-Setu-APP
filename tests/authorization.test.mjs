import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Readable } from "node:stream";
import { createRepositoryHarness } from "./helpers/repositoryHarness.mjs";

// Keep valid slot fixtures in the future regardless of when the suite runs.
const today = Date.now();
const slotDates = [4, 5, 6, 7].map(days => new Date(today + days * 86400000).toISOString().slice(0, 10));

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-2-test-secret";

const harness = createRepositoryHarness("swasthya-authorization-");
await harness.reset({
  "users.json": [
    { id: 1, name: "First Parent", phone: "9999999991", language: "en", notifications_enabled: true, created_at: "2026-01-01T00:00:00.000Z" },
    { id: 2, name: "Second Parent", phone: "9999999992", language: "en", notifications_enabled: true, created_at: "2026-01-01T00:00:00.000Z" },
  ],
  "children.json": [
    { id: 11, user_id: 1, name: "Asha", dob: "2025-01-01", gender: "female", blood_group: null, created_at: "2026-01-01T00:00:00.000Z" },
    { id: 22, user_id: 2, name: "Bharat", dob: "2025-01-01", gender: "male", blood_group: null, created_at: "2026-01-01T00:00:00.000Z" },
  ],
  "vaccine_records.json": [
    { id: 1, child_id: 22, vaccine_id: 1, vaccine_name: "BCG", completed_date: "2025-01-05", center_name: "Center 2", notes: null, created_at: "2026-01-01T00:00:00.000Z" },
  ],
  "centers.json": [
    { id: "center-1", name: "Center 1", address: "Address 1", type: "phc", is_free: true, cost: "Free", phone: "1111111111", vaccines_available: "BCG, DPT (1st dose)", lat: 19.07, lng: 72.88, open_hours: "9 AM - 5 PM", pincode: "400001", distance: "1.0 km" },
    { id: "center-2", name: "Center 2", address: "Address 2", type: "phc", is_free: true, cost: "Free", phone: "2222222222", vaccines_available: "BCG, DPT (1st dose)", lat: 18.52, lng: 73.85, open_hours: "9 AM - 5 PM", pincode: "411001", distance: "1.5 km" },
  ],
  "bookings.json": [
    {
      id: 1,
      child_id: 11,
      child_name: "Asha",
      vaccine_id: 1,
      vaccine_name: "BCG",
      center_id: "center-1",
      center_name: "Center 1",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
      status: "booked",
      appointment_id: "appt-user-1",
      created_at: "2026-08-26T10:00:00.000Z",
      updated_at: "2026-08-26T10:00:00.000Z",
      parent_name: "First Parent",
      parent_phone: "9999999991",
      center_address: "Address 1",
      center_city: "Mumbai",
      session_site: "Center 1",
      reference_id: "11112222333344",
      secret_code: "3344",
      child_dob: "2025-01-01",
      child_gender: "female",
      language: "en",
    },
    {
      id: 2,
      child_id: 22,
      child_name: "Bharat",
      vaccine_id: 1,
      vaccine_name: "BCG",
      center_id: "center-2",
      center_name: "Center 2",
      date: slotDates[1],
      time: "11:00 AM - 12:00 PM",
      status: "booked",
      appointment_id: "appt-user-2",
      created_at: "2026-08-26T11:00:00.000Z",
      updated_at: "2026-08-26T11:00:00.000Z",
      parent_name: "Second Parent",
      parent_phone: "9999999992",
      center_address: "Address 2",
      center_city: "Pune",
      session_site: "Center 2",
      reference_id: "55556666777788",
      secret_code: "7788",
      child_dob: "2025-01-01",
      child_gender: "male",
      language: "en",
    },
  ],
  "slots.json": [
    { id: "slot-user-1", center_id: "center-1", center_name: "Center 1", date: slotDates[0], start_time: "09:00 AM", end_time: "10:00 AM", capacity: 5, booked: 1, created_at: "2026-08-26T10:00:00.000Z" },
    { id: "slot-user-2", center_id: "center-2", center_name: "Center 2", date: slotDates[1], start_time: "11:00 AM", end_time: "12:00 PM", capacity: 5, booked: 1, created_at: "2026-08-26T11:00:00.000Z" },
    { id: "slot-user-2-new", center_id: "center-2", center_name: "Center 2", date: slotDates[2], start_time: "01:00 PM", end_time: "02:00 PM", capacity: 5, booked: 0, created_at: "2026-08-26T12:00:00.000Z" },
  ],
  "conversations.json": [],
  "messages.json": [],
});

const { handleApiRequest } = await import("../server/mockApiHandler.js");
const { createSessionToken } = await import("../shared/authSession.js");

function request(method, url, body, cookie) {
  return new Promise(async (resolve, reject) => {
    const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
    req.method = method;
    req.url = url;
    req.headers = cookie ? { cookie } : {};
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
  const user1Cookie = cookieFor(1);
  const user2Cookie = cookieFor(2);

  assert.equal((await request("GET", "/api/dashboard/summary")).status, 401);
  assert.equal((await request("GET", "/api/bookings")).status, 401);

  assert.equal((await request("GET", "/api/children/22", undefined, user1Cookie)).status, 404);
  assert.equal((await request("GET", "/api/children/22/records", undefined, user1Cookie)).status, 404);
  assert.equal((await request("GET", "/api/children/22/health-records", undefined, user1Cookie)).status, 404);
  assert.equal((await request("GET", "/api/children/22/vaccine-schedule", undefined, user1Cookie)).status, 404);
  assert.equal((await request("DELETE", "/api/children/22", undefined, user1Cookie)).status, 404);

  const dashboard = await request("GET", "/api/dashboard/summary", undefined, user1Cookie);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.totalChildren, 1);
  assert.deepEqual(dashboard.body.children.map((child) => child.id), ["11"]);

  const ownedBookings = await request("GET", "/api/bookings", undefined, user1Cookie);
  assert.equal(ownedBookings.status, 200);
  assert.deepEqual(ownedBookings.body.map((booking) => booking.id), ["appt-user-1"]);
  assert.deepEqual((await request("GET", "/api/bookings?childId=22", undefined, user1Cookie)).body, []);
  assert.equal((await request("GET", "/api/bookings/appt-user-2", undefined, user1Cookie)).status, 404);
  assert.equal((await request("DELETE", "/api/bookings/appt-user-2", undefined, user1Cookie)).status, 404);
  assert.equal((await request("POST", "/api/bookings/appt-user-2/reschedule", { newDate: slotDates[3], newTime: "03:00 PM - 04:00 PM" }, user1Cookie)).status, 404);

  const created = await request("POST", "/api/bookings", {
    childId: "22",
    vaccineId: "2",
    centerId: "center-2",
    centerName: "Center 2",
    centerAddress: "Address 2",
    centerCity: "Pune",
    sessionSite: "Center 2",
    date: slotDates[2],
    time: "01:00 PM - 02:00 PM",
  }, user2Cookie);
  assert.equal(created.status, 201);
  assert.equal(created.body.childId, "22");
  assert.equal(created.body.parentName, "Second Parent");
  assert.equal(created.body.parentPhone, "9999999992");

  const foreignAssistant = await request("POST", "/api/assistant/query", {
    message: "show vaccine schedule",
    childId: "22",
    language: "en",
  }, user1Cookie);
  assert.equal(foreignAssistant.status, 404);

  const ownAssistant = await request("POST", "/api/assistant/query", {
    message: "show vaccine schedule",
    childId: "11",
    language: "en",
  }, user1Cookie);
  assert.equal(ownAssistant.status, 200);
  assert.match(ownAssistant.body.message, /Asha|your child/i);

  const user2Assistant = await request("POST", "/api/assistant/query", {
    message: "find nearest centre",
    childId: "22",
    language: "en",
  }, user2Cookie);
  assert.equal(user2Assistant.status, 200);

  const conversations = harness.repository.conversations.listSync();
  const messages = harness.repository.messages.listSync();
  assert.equal(conversations.length, 2);
  assert.deepEqual(conversations.map((row) => row.user_id), [1, 2]);
  assert.deepEqual(messages.map((row) => row.user_id), [1, 1, 2, 2]);
  assert.deepEqual(
    messages.map((row) => row.conversation_id),
    [conversations[0].id, conversations[0].id, conversations[1].id, conversations[1].id],
  );

  const tsHandlerSource = readFileSync(new URL("../server/mockApiHandler.ts", import.meta.url), "utf8");
  assert.ok(
    tsHandlerSource.includes('const healthRecordsMatch = pathname.match(/^\\/api\\/(?:children\\/)?(\\d+)\\/(?:health-records|records)$/);'),
  );
  assert.ok(
    tsHandlerSource.includes('const ownedChild = getOwnedChild(db, String(sessionUser.id), String(childId));'),
  );

  console.log("authorization ownership tests passed");
} finally {
  harness.cleanup();
}
