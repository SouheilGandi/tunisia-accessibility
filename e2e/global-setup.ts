import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";
import { toPlaceInput, type OverpassElement } from "../src/modules/places/osm";
import { upsertOsmPlaces } from "../src/server/places/repository";
import * as schema from "../src/server/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

/**
 * Locally, tests run against their own database (E2E_DATABASE_URL), holding
 * only the fixture places, so they neither trip over real OpenStreetMap
 * places nor fill the development database with test posts. It is created
 * and migrated here. CI prepares its own database and leaves this unset.
 */
export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) return;

  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  // What follows hides everything posted there, so never a real database.
  if (!name.includes("e2e")) throw new Error(`E2E_DATABASE_URL must name a database with "e2e" in it, not "${name}"`);
  const server = new URL(url);
  server.pathname = "/postgres";
  const admin = new Client({ connectionString: server.toString() });
  await admin.connect();
  try {
    const found = await admin.query("select 1 from pg_database where datname = $1", [name]);
    if (found.rowCount === 0) await admin.query(`create database "${name.replaceAll('"', '""')}"`);
  } finally {
    await admin.end();
  }

  const pool = new Pool({ connectionString: url, max: 2 });
  try {
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    const fixture = JSON.parse(await readFile("e2e/fixtures/overpass.json", "utf8")) as {
      elements: OverpassElement[];
    };
    await upsertOsmPlaces(db, fixture.elements.map(toPlaceInput).filter((p) => p !== null));
    // Places added by earlier runs would fill the moderation queue and count as
    // duplicates of new ones. Hidden, not deleted, and only test accounts' places.
    await pool.query(`
      update places set hidden_at = now()
      from "user" u
      where u.id = places.created_by and u.email like 'e2e-%@example.test' and places.hidden_at is null
    `);
    // The same for observations: hundreds on one fixture place make its page slow.
    // All of them, as a test may have deleted the author's account.
    await pool.query("update observations set hidden_at = now() where hidden_at is null");
  } finally {
    await pool.end();
  }
}
