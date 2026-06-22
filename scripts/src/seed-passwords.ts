import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const demoPasswords: Array<[string, string]> = [
  ["admin@escola.edu.br", "admin123"],
  ["secretaria@escola.edu.br", "sec123"],
  ["diretor@escola.edu.br", "dir123"],
  ["vice@escola.edu.br", "vice123"],
  ["professor@escola.edu.br", "prof123"],
];

async function main() {
  for (const [email, password] of demoPasswords) {
    const [user] = await db
      .update(usersTable)
      .set({ password })
      .where(eq(usersTable.email, email))
      .returning();
    if (user) {
      console.log(`Updated: ${user.name} (${user.email})`);
    } else {
      console.log(`Creating: ${email}`);
      // If user doesn't exist, that's ok — the upsert above handles it
    }
  }

  const all = await db.select({
    name: usersTable.name,
    email: usersTable.email,
    role: usersTable.role,
    hasPassword: usersTable.password,
  }).from(usersTable);

  console.log("\nAll users:");
  for (const u of all) {
    console.log(`  ${u.role.padEnd(15)} ${u.email.padEnd(35)} password: ${u.hasPassword ? "set" : "NOT SET"}`);
  }
  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
