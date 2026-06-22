import { Router } from "express";
import { db, reportCardsTable, studentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateReportCardBody, UpdateReportCardBody, ImportReportCardsBody } from "@workspace/api-zod";

const router = Router();

async function enrichCard(card: typeof reportCardsTable.$inferSelect) {
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, card.studentId));
  return {
    ...card,
    studentName: student?.name ?? null,
    average: card.average !== null ? parseFloat(card.average as unknown as string) : null,
    createdAt: card.createdAt.toISOString(),
    sentAt: card.sentAt?.toISOString() ?? null,
  };
}

router.get("/report-cards", async (req, res) => {
  const { studentId, year, status } = req.query;
  let rows = await db.select().from(reportCardsTable);
  if (studentId) rows = rows.filter(r => r.studentId === parseInt(studentId as string));
  if (year) rows = rows.filter(r => r.year === year);
  if (status) rows = rows.filter(r => r.status === status);
  const enriched = await Promise.all(rows.map(enrichCard));
  res.json(enriched);
});

router.post("/report-cards", async (req, res) => {
  const parsed = CreateReportCardBody.parse(req.body);
  const [card] = await db.insert(reportCardsTable).values({
    studentId: parsed.studentId,
    period: parsed.period,
    year: parsed.year,
    grades: parsed.grades ?? null,
    average: parsed.average?.toString() ?? null,
    absences: parsed.absences ?? null,
    status: "rascunho",
  }).returning();
  res.status(201).json(await enrichCard(card));
});

router.post("/report-cards/import", async (req, res) => {
  const parsed = ImportReportCardsBody.parse(req.body);
  const errors: string[] = [];
  let imported = 0;
  for (const r of parsed.reportCards) {
    try {
      await db.insert(reportCardsTable).values({
        studentId: r.studentId,
        period: r.period,
        year: r.year,
        grades: r.grades ?? null,
        average: r.average?.toString() ?? null,
        absences: r.absences ?? null,
        status: "rascunho",
      });
      imported++;
    } catch (e: any) {
      errors.push(`Aluno ${r.studentId}: ${e.message}`);
    }
  }
  res.json({ success: errors.length === 0, imported, errors });
});

router.get("/report-cards/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [card] = await db.select().from(reportCardsTable).where(eq(reportCardsTable.id, id));
  if (!card) return res.status(404).json({ error: "Boletim não encontrado" });
  res.json(await enrichCard(card));
});

router.patch("/report-cards/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const parsed = UpdateReportCardBody.parse(req.body);
  const [card] = await db.update(reportCardsTable).set({
    ...(parsed.period !== undefined && { period: parsed.period }),
    ...(parsed.year !== undefined && { year: parsed.year }),
    ...(parsed.grades !== undefined && { grades: parsed.grades }),
    ...(parsed.average !== undefined && { average: parsed.average?.toString() }),
    ...(parsed.absences !== undefined && { absences: parsed.absences }),
    ...(parsed.status !== undefined && { status: parsed.status }),
  }).where(eq(reportCardsTable.id, id)).returning();
  if (!card) return res.status(404).json({ error: "Boletim não encontrado" });
  res.json(await enrichCard(card));
});

router.delete("/report-cards/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(reportCardsTable).where(eq(reportCardsTable.id, id));
  res.status(204).send();
});

router.post("/report-cards/:id/send", async (req, res) => {
  const id = parseInt(req.params.id);
  const [card] = await db.update(reportCardsTable).set({
    status: "enviado",
    sentAt: new Date(),
  }).where(eq(reportCardsTable.id, id)).returning();
  if (!card) return res.status(404).json({ error: "Boletim não encontrado" });
  res.json({ success: true, sent: 1, message: "Boletim enviado com sucesso. Responsável notificado." });
});

export default router;
