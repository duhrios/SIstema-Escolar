import { Router } from "express";
import { db, chamadasTable, studentsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

async function enrichChamada(c: typeof chamadasTable.$inferSelect) {
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, c.studentId));
  const [professor] = await db.select().from(usersTable).where(eq(usersTable.id, c.professorId));
  return {
    ...c,
    studentName: student?.name ?? null,
    studentRa: student?.ra ?? null,
    studentTurma: student?.turma ?? null,
    professorName: professor?.name ?? null,
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/chamadas", async (req, res) => {
  const { date, professorId, turma } = req.query;
  let rows = await db.select().from(chamadasTable);
  if (date) rows = rows.filter(c => c.date === date);
  if (professorId) rows = rows.filter(c => c.professorId === parseInt(professorId as string));
  const enriched = await Promise.all(rows.map(enrichChamada));
  if (turma) {
    return res.json(enriched.filter(c => c.studentTurma === turma));
  }
  res.json(enriched);
});

router.post("/chamadas", async (req, res) => {
  const { studentId, professorId, date, status, note } = req.body;
  if (!studentId || !professorId || !date) {
    return res.status(400).json({ error: "studentId, professorId e date são obrigatórios." });
  }
  // Upsert: if chamada for student+date already exists, update it
  const existing = await db.select().from(chamadasTable)
    .where(and(eq(chamadasTable.studentId, studentId), eq(chamadasTable.date, date)));

  let chamada;
  if (existing.length > 0) {
    [chamada] = await db.update(chamadasTable).set({ status: status ?? "presente", note: note ?? null })
      .where(and(eq(chamadasTable.studentId, studentId), eq(chamadasTable.date, date))).returning();
  } else {
    [chamada] = await db.insert(chamadasTable).values({ studentId, professorId, date, status: status ?? "presente", note: note ?? null }).returning();
  }
  res.status(201).json(await enrichChamada(chamada));
});

router.post("/chamadas/batch", async (req, res) => {
  const { entries, professorId, date } = req.body;
  if (!entries || !professorId || !date) return res.status(400).json({ error: "entries, professorId e date são obrigatórios." });
  const results = [];
  for (const entry of entries) {
    const existing = await db.select().from(chamadasTable)
      .where(and(eq(chamadasTable.studentId, entry.studentId), eq(chamadasTable.date, date)));
    let chamada;
    if (existing.length > 0) {
      [chamada] = await db.update(chamadasTable).set({ status: entry.status ?? "presente", note: entry.note ?? null })
        .where(and(eq(chamadasTable.studentId, entry.studentId), eq(chamadasTable.date, date))).returning();
    } else {
      [chamada] = await db.insert(chamadasTable).values({ studentId: entry.studentId, professorId, date, status: entry.status ?? "presente", note: entry.note ?? null }).returning();
    }
    results.push(chamada);
  }
  res.json({ success: true, saved: results.length });
});

export default router;
