import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

// postgres() connects lazily, on the first query.
const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "postgres://localhost/none", {
    max: 3,
    prepare: false,
  });
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

export const db = drizzle({ client: sql, schema });
export { schema };
