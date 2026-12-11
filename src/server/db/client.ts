import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "@/server/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

// One small pool per server instance. On Vercel, point DATABASE_URL at
// Neon's pooled (-pooler) host so many short-lived functions share PgBouncer.
const globalForDb = globalThis as unknown as { pool?: Pool; db?: Database };

export function db(): Database {
  if (!globalForDb.db) {
    globalForDb.pool ??= new Pool({
      connectionString: serverEnv().DATABASE_URL,
      max: 5,
    });
    globalForDb.db = drizzle(globalForDb.pool, { schema });
  }
  return globalForDb.db;
}
