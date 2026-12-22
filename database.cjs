const { Pool } = require("pg");
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const local = !connectionString && !process.env.VERCEL;
if (!local && !connectionString)
  throw new Error("PostgreSQL connection required");
const db = local
  ? new (require("@electric-sql/pglite").PGlite)(
      process.env.DB_PATH || "./.pgdata",
    )
  : new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
    });
if (!local)
  db.on("error", (err) => console.error("PostgreSQL pool error", err.code));
const ready = local
  ? db.exec(
      require("node:fs").readFileSync(
        require("node:path").join(__dirname, "schema.sql"),
        "utf8",
      ),
    )
  : Promise.resolve();
async function run(sql, ...args) {
  await ready;
  const result = await db.query(sql, args);
  return { rows: result.rows, changes: result.rowCount ?? result.affectedRows };
}
async function many(sql, ...args) {
  return (await run(sql, ...args)).rows;
}
async function one(sql, ...args) {
  return (await many(sql, ...args))[0];
}
module.exports = { db, ready, run, many, one };
