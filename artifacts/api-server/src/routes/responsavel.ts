import { Router } from "express";
import { db, studentsTable, incidentsTable, reportCardsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

// Responsável login by guardian phone/whatsapp + student RA
router.post("/responsavel/login", async (req, res) => {
  const { ra, phone } = req.body;
  if (!ra || !phone) return res.status(400).json({ error: "RA do aluno e telefone são obrigatórios." });

  const normalizePhone = (p: string) => p.replace(/\D/g, "");
  const students = await db.select().from(studentsTable);
  const student = students.find(s =>
    s.ra === ra && (
      (s.guardianPhone && normalizePhone(s.guardianPhone) === normalizePhone(phone)) ||
      (s.guardianWhatsapp && normalizePhone(s.guardianWhatsapp) === normalizePhone(phone))
    )
  );

  if (!student) return res.status(401).json({ error: "RA ou telefone incorreto." });

  // Find all students with same guardian phone
  const siblings = students.filter(s =>
    s.active && (
      (s.guardianPhone && normalizePhone(s.guardianPhone) === normalizePhone(phone)) ||
      (s.guardianWhatsapp && normalizePhone(s.guardianWhatsapp) === normalizePhone(phone))
    )
  );

  res.json({
    guardianName: student.guardianName ?? "Responsável",
    guardianPhone: student.guardianPhone,
    students: siblings.map(s => ({
      id: s.id,
      name: s.name,
      ra: s.ra,
      year: s.year,
      turma: s.turma,
      photo: s.photo,
    })),
  });
});

// Get guardian's students' incidents
router.get("/responsavel/incidents", async (req, res) => {
  const { studentId } = req.query;
  if (!studentId) return res.status(400).json({ error: "studentId é obrigatório." });
  const rows = await db.select().from(incidentsTable).where(eq(incidentsTable.studentId, parseInt(studentId as string)));
  const enriched = await Promise.all(rows.map(async inc => {
    const [reporter] = await db.select().from(usersTable).where(eq(usersTable.id, inc.reportedBy));
    return {
      ...inc,
      reportedByName: reporter?.name ?? null,
      createdAt: inc.createdAt.toISOString(),
      updatedAt: inc.updatedAt?.toISOString() ?? null,
      parentReadAt: inc.parentReadAt?.toISOString() ?? null,
    };
  }));
  res.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

// Get guardian's students' report cards
router.get("/responsavel/report-cards", async (req, res) => {
  const { studentId } = req.query;
  if (!studentId) return res.status(400).json({ error: "studentId é obrigatório." });
  const rows = await db.select().from(reportCardsTable).where(eq(reportCardsTable.studentId, parseInt(studentId as string)));
  res.json(rows.filter(r => r.status === "enviado").map(r => ({
    ...r,
    average: r.average !== null ? parseFloat(r.average as unknown as string) : null,
    createdAt: r.createdAt.toISOString(),
    sentAt: r.sentAt?.toISOString() ?? null,
  })));
});

// Mark incident as read by parent
router.post("/responsavel/incidents/:id/read", async (req, res) => {
  const id = parseInt(req.params.id);
  const [inc] = await db.update(incidentsTable).set({ parentReadAt: new Date() })
    .where(eq(incidentsTable.id, id)).returning();
  if (!inc) return res.status(404).json({ error: "Ocorrência não encontrada." });
  res.json({ success: true });
});

// Parent adds observation to incident
router.post("/responsavel/incidents/:id/observation", async (req, res) => {
  const id = parseInt(req.params.id);
  const { observation } = req.body;
  if (!observation) return res.status(400).json({ error: "Observação é obrigatória." });
  const [inc] = await db.update(incidentsTable).set({
    parentObservation: observation,
    parentReadAt: new Date(),
  }).where(eq(incidentsTable.id, id)).returning();
  if (!inc) return res.status(404).json({ error: "Ocorrência não encontrada." });
  res.json({ success: true });
});

export default router;
