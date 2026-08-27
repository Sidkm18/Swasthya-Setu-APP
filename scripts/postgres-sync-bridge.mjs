import pg from "pg";

const input = JSON.parse(await new Promise((resolve, reject) => {
  let value = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => { value += chunk; });
  process.stdin.on("end", () => resolve(value));
  process.stdin.on("error", reject);
}));

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 1, allowExitOnIdle: true });
const table = (name) => `swasthya_app.${name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}`;
try {
  if (input.op === "read") {
    const result = await pool.query(`SELECT payload FROM ${table(input.table)} ORDER BY id`);
    process.stdout.write(JSON.stringify(result.rows.map((row) => row.payload)));
  } else if (input.op === "readAll") {
    const state = {};
    for (const name of input.tableNames) {
      const result = await pool.query(`SELECT payload FROM ${table(name)} ORDER BY id`);
      state[name] = result.rows.map((row) => row.payload);
    }
    process.stdout.write(JSON.stringify(state));
  } else if (input.op === "flush") {
    await pool.query("BEGIN");
    for (const name of input.tableNames) {
      const target = table(name);
      await pool.query(`DELETE FROM ${target}`);
      for (const row of input.state[name] ?? []) {
        await pool.query(`INSERT INTO ${target} (id, payload) VALUES ($1, $2::jsonb)`, [String(row.id ?? row.appointment_id), JSON.stringify(row)]);
      }
    }
    await pool.query("COMMIT");
    process.stdout.write("null");
  }
} catch (error) {
  try { await pool.query("ROLLBACK"); } catch {}
  console.error(error instanceof Error ? error.message : "PostgreSQL bridge failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
