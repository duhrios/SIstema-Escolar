import { Router } from "express";
import { db, incidentsTable, studentsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateIncidentBody, UpdateIncidentBody } from "@workspace/api-zod";

const router = Router();

async function enrichIncident(incident: typeof incidentsTable.$inferSelect) {
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, incident.studentId));
  const [reporter] = await db.select().from(usersTable).where(eq(usersTable.id, incident.reportedBy));
  return {
    ...incident,
    studentName: student?.name ?? null,
    reportedByName: reporter?.name ?? null,
    createdAt: incident.createdAt.toISOString(),
    updatedAt: incident.updatedAt?.toISOString() ?? null,
    parentReadAt: incident.parentReadAt?.toISOString() ?? null,
  };
}

router.get("/incidents", async (req, res) => {
  const { studentId, userId } = req.query;
  let rows = await db.select().from(incidentsTable);
  if (studentId) rows = rows.filter(i => i.studentId === parseInt(studentId as string));
  if (userId) rows = rows.filter(i => i.reportedBy === parseInt(userId as string));
  const enriched = await Promise.all(rows.map(enrichIncident));
  res.json(enriched);
});

router.post("/incidents", async (req, res) => {
  const parsed = CreateIncidentBody.parse(req.body);
  const [incident] = await db.insert(incidentsTable).values({
    studentId: parsed.studentId,
    reportedBy: parsed.reportedBy,
    description: parsed.description,
    severity: parsed.severity ?? "baixa",
    status: parsed.status ?? "aberta",
  }).returning();
  res.status(201).json(await enrichIncident(incident));
});

router.get("/incidents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [incident] = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id));
  if (!incident) return res.status(404).json({ error: "Ocorrência não encontrada" });
  res.json(await enrichIncident(incident));
});

router.patch("/incidents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const parsed = UpdateIncidentBody.parse(req.body);
  const [incident] = await db.update(incidentsTable).set({
    ...(parsed.description !== undefined && { description: parsed.description }),
    ...(parsed.severity !== undefined && { severity: parsed.severity }),
    ...(parsed.status !== undefined && { status: parsed.status }),
    updatedAt: new Date(),
  }).where(eq(incidentsTable.id, id)).returning();
  if (!incident) return res.status(404).json({ error: "Ocorrência não encontrada" });
  res.json(await enrichIncident(incident));
});

router.delete("/incidents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(incidentsTable).where(eq(incidentsTable.id, id));
  res.status(204).send();
});

export default router;
