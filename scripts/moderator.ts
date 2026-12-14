/**
 * Gives or takes away the moderator role (ADR 0026). Run it from your own
 * terminal, with DATABASE_URL pointing at the database to change:
 *
 *   pnpm moderator add <email or pseudonym>
 *   pnpm moderator remove <email or pseudonym>
 *   pnpm moderator list
 *
 * Only pseudonyms are printed, never email addresses.
 */
import { eq, or, sql } from "drizzle-orm";
import { user } from "../src/server/db/schema";
import { scriptDb } from "./db";

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const who = rest.join(" ").trim();
  const { db, close } = scriptDb();
  try {
    if (command === "list") {
      const rows = await db.select({ name: user.displayName }).from(user).where(eq(user.isModerator, true));
      console.log(rows.length ? rows.map((r) => `- ${r.name ?? "(no pseudonym yet)"}`).join("\n") : "No moderators.");
      return;
    }
    if ((command !== "add" && command !== "remove") || !who) {
      console.error("Usage: pnpm moderator add|remove <email or pseudonym>, or pnpm moderator list");
      process.exitCode = 1;
      return;
    }
    const updated = await db
      .update(user)
      .set({ isModerator: command === "add", updatedAt: new Date() })
      .where(or(sql`lower(${user.email}) = lower(${who})`, sql`lower(${user.displayName}) = lower(${who})`))
      .returning({ name: user.displayName });
    if (updated.length === 0) {
      console.error("No account has that email or pseudonym.");
      process.exitCode = 1;
      return;
    }
    const name = updated[0].name ?? "(no pseudonym yet)";
    console.log(command === "add" ? `${name} is now a moderator.` : `${name} is no longer a moderator.`);
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
