import app from "./app";
import { logger } from "./lib/logger";
import { db, usersTable, turmasTable } from "@workspace/db";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function seedIfEmpty() {
  try {
    const existing = await db.select().from(usersTable).limit(1);
    if (existing.length > 0) return;

    logger.info("Database empty — seeding demo data...");

    await db.insert(usersTable).values([
      { name: "Administrador", email: "admin@escola.edu.br", role: "admin", phone: "(11) 99999-0001", whatsapp: "(11) 99999-0001", canViewIncidents: true, active: true, password: "admin123" },
      { name: "Secretaria", email: "secretaria@escola.edu.br", role: "secretaria", phone: "(11) 99999-0002", whatsapp: "(11) 99999-0002", canViewIncidents: true, active: true, password: "sec123" },
      { name: "Diretor", email: "diretor@escola.edu.br", role: "diretor", phone: "(11) 99999-0003", whatsapp: "(11) 99999-0003", canViewIncidents: true, active: true, password: "dir123" },
      { name: "Vice-Diretor", email: "vice@escola.edu.br", role: "vice", phone: "(11) 99999-0004", whatsapp: "(11) 99999-0004", canViewIncidents: true, active: true, password: "vice123" },
      { name: "Prof. Fernanda", email: "prof.fernanda@escola.edu.br", role: "professor", phone: "(11) 99999-0005", whatsapp: "(11) 99999-0005", subjects: ["Matemática", "Ciências"], years: ["6o ano", "7o ano"], canViewIncidents: true, active: true, password: "prof123" },
      { name: "Financeiro", email: "financeiro@escola.edu.br", role: "financeiro", phone: "(11) 99999-0006", whatsapp: "(11) 99999-0006", canViewIncidents: false, active: true, password: "fin123" },
    ]).onConflictDoNothing();

    await db.insert(turmasTable).values([
      { name: "6A" }, { name: "6B" }, { name: "7A" }, { name: "7B" },
      { name: "8A" }, { name: "8B" }, { name: "9A" }, { name: "9B" },
    ]).onConflictDoNothing();

    logger.info("Demo seed complete.");
  } catch (err) {
    logger.warn({ err }, "Seed failed (non-fatal) — continuing startup");
  }
}

seedIfEmpty().then(() => {
  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
  });
});
