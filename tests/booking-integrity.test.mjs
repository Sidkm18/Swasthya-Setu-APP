import assert from "node:assert/strict";
import test from "node:test";
import { Readable } from "node:stream";
import { createRepositoryHarness } from "./helpers/repositoryHarness.mjs";

// Keep valid slot fixtures in the future regardless of when the suite runs.
const today = Date.now();
const slotDates = [4, 5, 6, 7].map(days => new Date(today + days * 86400000).toISOString().slice(0, 10));

process.env.DEMO_MODE = "true";
process.env.AUTH_SECRET = "task-4-test-secret";

const harness = createRepositoryHarness("swasthya-booking-integrity-");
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
          resolve({
            status: this.statusCode,
            headers: this.headers,
            text,
            body: text && this.headers["Content-Type"]?.includes("application/json") ? JSON.parse(text) : null,
          });
        } catch (error) {
          reject(error);
        }
      },
    };

    handleApiRequest(req, res).catch(reject);
  });
}

async function seedBookingFixtures(overrides = {}) {
  await harness.reset({
    "users.json": [
      {
        id: 1,
        name: "First Parent",
        phone: "9876543210",
        language: "en",
        notifications_enabled: true,
        created_at: "2026-08-26T10:00:00.000Z",
      },
      {
        id: 2,
        name: "Second Parent",
        phone: "9876543211",
        language: "en",
        notifications_enabled: true,
        created_at: "2026-08-26T10:05:00.000Z",
      },
    ],
    "children.json": [
      {
        id: 11,
        user_id: 1,
        name: "Asha",
        dob: "2026-03-01",
        gender: "female",
        blood_group: null,
        created_at: "2026-08-26T10:10:00.000Z",
      },
      {
        id: 12,
        user_id: 1,
        name: "Ravi",
        dob: "2026-03-02",
        gender: "male",
        blood_group: null,
        created_at: "2026-08-26T10:11:00.000Z",
      },
      {
        id: 22,
        user_id: 2,
        name: "Bharat",
        dob: "2026-03-03",
        gender: "male",
        blood_group: null,
        created_at: "2026-08-26T10:12:00.000Z",
      },
    ],
    "vaccines.json": [
      {
        id: 1,
        name: "BCG",
        age_weeks: 0,
        age_label: "At Birth",
        is_mandatory: true,
        description: "BCG",
        side_effects: "Mild fever",
        diseases: "Tuberculosis",
      },
      {
        id: 2,
        name: "DPT (1st dose)",
        age_weeks: 6,
        age_label: "6 Weeks",
        is_mandatory: true,
        description: "DPT",
        side_effects: "Soreness",
        diseases: "Diphtheria, Pertussis, Tetanus",
      },
    ],
    "centers.json": [
      {
        id: "center-1",
        name: "Test PHC",
        address: "1 Health Road",
        type: "phc",
        is_free: true,
        cost: "Free",
        phone: "0800000000",
        vaccines_available: "BCG, DPT (1st dose)",
        lat: 12.9,
        lng: 77.6,
        open_hours: "9 AM - 5 PM",
        pincode: "560001",
        distance: "1.0 km",
      },
      {
        id: "center-2",
        name: "Backup PHC",
        address: "2 Health Road",
        type: "phc",
        is_free: true,
        cost: "Free",
        phone: "0800000001",
        vaccines_available: "BCG, DPT (1st dose)",
        lat: 12.91,
        lng: 77.61,
        open_hours: "9 AM - 5 PM",
        pincode: "560002",
        distance: "2.0 km",
      },
    ],
    "bookings.json": [],
    "vaccine_records.json": [],
    "slots.json": [
      {
        id: "slot-1",
        center_id: "center-1",
        center_name: "Test PHC",
        date: slotDates[0],
        start_time: "09:00 AM",
        end_time: "10:00 AM",
        capacity: 1,
        booked: 0,
        created_at: "2026-08-26T10:20:00.000Z",
      },
      {
        id: "slot-2",
        center_id: "center-1",
        center_name: "Test PHC",
        date: slotDates[1],
        start_time: "09:00 AM",
        end_time: "10:00 AM",
        capacity: 2,
        booked: 0,
        created_at: "2026-08-26T10:21:00.000Z",
      },
      {
        id: "slot-3",
        center_id: "center-2",
        center_name: "Backup PHC",
        date: slotDates[1],
        start_time: "09:00 AM",
        end_time: "10:00 AM",
        capacity: 2,
        booked: 0,
        created_at: "2026-08-26T10:22:00.000Z",
      },
    ],
    "conversations.json": [],
    "messages.json": [],
    ...overrides,
  });
}

const parent1Cookie = sessionCookie(1);

test("schema-validated routes return stable JSON 4xx responses for malformed or oversized bodies", async () => {
  await seedBookingFixtures();

  for (const { method, route } of [
    { method: "POST", route: "/api/voice/stt" },
    { method: "POST", route: "/api/voice/tts" },
    { method: "PUT", route: "/api/users/profile" },
    { method: "POST", route: "/api/children" },
    { method: "POST", route: "/api/children/11/vaccines/1/complete" },
    { method: "POST", route: "/api/assistant/query" },
  ]) {
    const response = await request(method, route, {
      rawBody: "{bad json",
      cookie: parent1Cookie,
      headers: { "content-type": "application/json" },
    });
    assert.equal(response.status, 400, route);
    assert.equal(typeof response.body?.error, "string", route);
  }

  const oversizedVoice = await request("POST", "/api/voice/tts", {
    body: { text: "x".repeat(9000), languageCode: "en-IN" },
    cookie: parent1Cookie,
  });
  assert.equal(oversizedVoice.status, 413);

  const oversizedAssistant = await request("POST", "/api/assistant/query", {
    body: { message: "x".repeat(9000), language: "en" },
    cookie: parent1Cookie,
  });
  assert.equal(oversizedAssistant.status, 413);
});

test("rejects malformed JSON and oversized booking bodies", async () => {
  await seedBookingFixtures();

  const malformed = await request("POST", "/api/bookings", {
    rawBody: "{bad json",
    cookie: parent1Cookie,
    headers: { "content-type": "application/json" },
  });
  assert.equal(malformed.status, 400);

  const oversized = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
      notes: "x".repeat(50_000),
    },
    cookie: parent1Cookie,
    headers: { "content-type": "application/json" },
  });
  assert.equal(oversized.status, 413);
});

test("rejects invalid booking identifiers and schedules", async () => {
  await seedBookingFixtures();

  const missingVaccine = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      centerId: "center-1",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(missingVaccine.status, 400);

  const invalidCenter = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "missing-center",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(invalidCenter.status, 400);

  const invalidVaccine = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "999",
      centerId: "center-1",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(invalidVaccine.status, 400);

  const invalidDate = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: "not-a-date",
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(invalidDate.status, 400);

  const invalidTime = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[0],
      time: "whenever works",
    },
    cookie: parent1Cookie,
  });
  assert.equal(invalidTime.status, 400);
});

test("rejects a foreign child booking request", async () => {
  await seedBookingFixtures();

  const response = await request("POST", "/api/bookings", {
    body: {
      childId: "22",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[0],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });

  assert.equal(response.status, 404);
});

test("rejects duplicate active bookings for the same child and slot", async () => {
  await seedBookingFixtures();

  const first = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[1],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(first.status, 201);

  const duplicate = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[1],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(duplicate.status, 409);
});

test("allows the same child and time at a different center", async () => {
  await seedBookingFixtures();

  const first = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-1",
      date: slotDates[1],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(first.status, 201);

  const second = await request("POST", "/api/bookings", {
    body: {
      childId: "11",
      vaccineId: "1",
      centerId: "center-2",
      date: slotDates[1],
      time: "09:00 AM - 10:00 AM",
    },
    cookie: parent1Cookie,
  });
  assert.equal(second.status, 201);
  assert.equal(second.body.centerId, "center-2");
});

test("replays the original booking for the same idempotency key", async () => {
  await seedBookingFixtures();

  const headers = { "x-idempotency-key": "demo-booking-1" };
  const payload = {
    childId: "11",
    vaccineId: "1",
    centerId: "center-1",
    date: slotDates[1],
    time: "09:00 AM - 10:00 AM",
  };

  const first = await request("POST", "/api/bookings", {
    body: payload,
    cookie: parent1Cookie,
    headers,
  });
  assert.equal(first.status, 201);

  const replay = await request("POST", "/api/bookings", {
    body: payload,
    cookie: parent1Cookie,
    headers,
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.appointmentId, first.body.appointmentId);

  const bookings = await harness.repository.bookings.list();
  const matching = bookings.filter((booking) => booking.child_id === 11 && booking.date === slotDates[1]);
  assert.equal(matching.length, 1);
});

test("enforces slot capacity under concurrent booking attempts", async () => {
  await seedBookingFixtures();

  const [first, second] = await Promise.all([
    request("POST", "/api/bookings", {
      body: {
        childId: "11",
        vaccineId: "1",
        centerId: "center-1",
        date: slotDates[0],
        time: "09:00 AM - 10:00 AM",
      },
      cookie: parent1Cookie,
      headers: { "x-idempotency-key": "race-1" },
    }),
    request("POST", "/api/bookings", {
      body: {
        childId: "12",
        vaccineId: "1",
        centerId: "center-1",
        date: slotDates[0],
        time: "09:00 AM - 10:00 AM",
      },
      cookie: parent1Cookie,
      headers: { "x-idempotency-key": "race-2" },
    }),
  ]);

  const statuses = [first.status, second.status].sort((left, right) => left - right);
  assert.deepEqual(statuses, [201, 409]);

  const slot = await harness.repository.slots.findById("slot-1");
  assert.equal(slot.booked, 1);
});

test.after(() => {
  harness.cleanup();
});
