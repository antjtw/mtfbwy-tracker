import { Pool } from "pg";
import type { Executor } from "./migrate";

// One small pool per server instance, kept between requests. Opening a fresh connection every time meant a full
// network and TLS handshake to the database before each query; a page with several queries paid for it several times.
let pool: Pool | undefined;
function poolFor(url: string): Pool {
  pool ??= new Pool({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
    max: 3,
    // Let go of idle connections quickly so a quiet instance doesn't hold the database's connections
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  // An idle connection dropping (the database restarting, say) must not crash the server
  pool.on("error", (e) => console.error("database pool error", e.message));
  return pool;
}

/** Runs `fn` against the Postgres database named by DATABASE_URL (the connection string from Supabase) */
export async function withDatabase<T>(fn: (exec: Executor) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = await poolFor(url).connect();
  let failed = false;
  try {
    return await fn({
      run: async (sql) => {
        await client.query(sql);
      },
      all: async (sql, params) => (await client.query(sql, params)).rows,
    });
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    // After an error the connection may be mid-transaction, so it is thrown away rather than handed to the next request
    client.release(failed);
  }
}
