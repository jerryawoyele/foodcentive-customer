const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  if (process.env.VERCEL)
    console.log("PostgreSQL is not connected. Deploying public preview only.");
  else throw Error("DATABASE_URL or POSTGRES_URL required");
} else {
  const { Client } = require("pg");
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 10000,
  });
  async function migrate() {
    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(7341205)");
      await client.query(require("node:fs").readFileSync("schema.sql", "utf8"));
      await client.query("COMMIT");
      console.log("PostgreSQL schema ready");
    } finally {
      await client.end();
    }
  }
  migrate().catch((e) => {
    console.error("PostgreSQL migration failed", e.code);
    process.exitCode = 1;
  });
}
