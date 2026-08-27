CREATE SCHEMA IF NOT EXISTS swasthya_app;

CREATE TABLE IF NOT EXISTS swasthya_app.users (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.vaccines (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.centers (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.children (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.bookings (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.slots (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.vaccine_records (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.conversations (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.messages (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_batches (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_vials (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_devices (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_readings (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_anomalies (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_provenance (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS swasthya_app.integrity_verifications (id TEXT PRIMARY KEY, payload JSONB NOT NULL);

CREATE INDEX IF NOT EXISTS children_payload_user_idx ON swasthya_app.children ((payload->>'user_id'));
CREATE INDEX IF NOT EXISTS bookings_payload_user_idx ON swasthya_app.bookings ((payload->>'user_id'));
CREATE INDEX IF NOT EXISTS bookings_payload_child_idx ON swasthya_app.bookings ((payload->>'child_id'));
CREATE INDEX IF NOT EXISTS slots_payload_date_idx ON swasthya_app.slots ((payload->>'date'));
CREATE INDEX IF NOT EXISTS messages_payload_conversation_idx ON swasthya_app.messages ((payload->>'conversation_id'));
CREATE INDEX IF NOT EXISTS integrity_readings_payload_device_idx ON swasthya_app.integrity_readings ((payload->>'deviceId'));
