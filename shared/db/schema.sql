PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  language TEXT,
  notifications_enabled INTEGER,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vaccines (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  age_weeks INTEGER,
  age_label TEXT,
  is_mandatory INTEGER,
  description TEXT,
  side_effects TEXT,
  diseases TEXT,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS centers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  type TEXT,
  pincode TEXT,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS children (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  dob TEXT NOT NULL,
  gender TEXT,
  blood_group TEXT,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS children_user_idx ON children (user_id);
CREATE INDEX IF NOT EXISTS children_user_dob_idx ON children (user_id, dob);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  legacy_numeric_id INTEGER UNIQUE,
  appointment_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  child_id INTEGER NOT NULL,
  vaccine_id TEXT,
  center_id TEXT,
  date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  time TEXT,
  status TEXT NOT NULL,
  active_identity_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_child_idx ON bookings (child_id);
CREATE INDEX IF NOT EXISTS bookings_user_date_idx ON bookings (user_id, date);
CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_identity_unique
  ON bookings (active_identity_key)
  WHERE active_identity_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS slots (
  id TEXT PRIMARY KEY,
  center_id TEXT NOT NULL,
  center_name TEXT,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  booked INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS slots_center_date_idx ON slots (center_id, date);

CREATE TABLE IF NOT EXISTS vaccine_records (
  id TEXT PRIMARY KEY,
  legacy_numeric_id INTEGER UNIQUE,
  child_id INTEGER NOT NULL,
  vaccine_id TEXT,
  vaccine_name TEXT,
  completed_date TEXT NOT NULL,
  center_name TEXT,
  appointment_id TEXT,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS vaccine_records_child_idx ON vaccine_records (child_id);
CREATE INDEX IF NOT EXISTS vaccine_records_child_date_idx ON vaccine_records (child_id, completed_date);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  child_id INTEGER,
  title TEXT,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS conversations_user_idx ON conversations (user_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  conversation_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id);
CREATE INDEX IF NOT EXISTS messages_user_idx ON messages (user_id);

CREATE TABLE IF NOT EXISTS integrity_batches (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS integrity_vials (
  id TEXT PRIMARY KEY,
  batch_id TEXT,
  status TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (batch_id) REFERENCES integrity_batches(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS integrity_vials_batch_idx ON integrity_vials (batch_id);

CREATE TABLE IF NOT EXISTS integrity_devices (
  id TEXT PRIMARY KEY,
  batch_id TEXT,
  vial_id TEXT,
  status TEXT,
  last_seen_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (batch_id) REFERENCES integrity_batches(id) ON DELETE SET NULL,
  FOREIGN KEY (vial_id) REFERENCES integrity_vials(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS integrity_devices_batch_idx ON integrity_devices (batch_id);
CREATE INDEX IF NOT EXISTS integrity_devices_vial_idx ON integrity_devices (vial_id);

CREATE TABLE IF NOT EXISTS integrity_readings (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (device_id) REFERENCES integrity_devices(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS integrity_readings_device_time_idx ON integrity_readings (device_id, timestamp);

CREATE TABLE IF NOT EXISTS integrity_anomalies (
  id TEXT PRIMARY KEY,
  device_id TEXT,
  affected_batch_id TEXT,
  affected_vial_id TEXT,
  status TEXT,
  detected_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (device_id) REFERENCES integrity_devices(id) ON DELETE SET NULL,
  FOREIGN KEY (affected_batch_id) REFERENCES integrity_batches(id) ON DELETE SET NULL,
  FOREIGN KEY (affected_vial_id) REFERENCES integrity_vials(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS integrity_anomalies_device_idx ON integrity_anomalies (device_id);
CREATE INDEX IF NOT EXISTS integrity_anomalies_batch_idx ON integrity_anomalies (affected_batch_id);
CREATE INDEX IF NOT EXISTS integrity_anomalies_vial_idx ON integrity_anomalies (affected_vial_id);

CREATE TABLE IF NOT EXISTS integrity_provenance (
  id TEXT PRIMARY KEY,
  entity_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS integrity_provenance_entity_time_idx ON integrity_provenance (entity_id, timestamp);

CREATE TABLE IF NOT EXISTS integrity_verifications (
  id TEXT PRIMARY KEY,
  vial_id TEXT,
  batch_id TEXT,
  scanned_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (vial_id) REFERENCES integrity_vials(id) ON DELETE SET NULL,
  FOREIGN KEY (batch_id) REFERENCES integrity_batches(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS integrity_verifications_vial_time_idx ON integrity_verifications (vial_id, scanned_at);
