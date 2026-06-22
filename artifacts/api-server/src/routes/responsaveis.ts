import { Router } from "express";
import { db, responsaveisTable, responsavelStudentsTable, studentsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";

const router = Router();

router.get("/responsaveis", async (req, res) => {
  const rows = await db.select().from(responsaveisTable).orderBy(responsaveisTable.createdAt);
  const links = await db.select().from(responsavelStudentsTable);
  const allStudents = await db.select().from(studentsTable);

  const result = rows.map(r => {
    const studentIds = links.filter(l => l.responsavelId === r.id).map(l => l.studentId);
    const students = allStudents.filter(s => studentIds.includes(s.id)).map(s => ({
      id: s.id, name: s.name, ra: s.ra, year: s.year, turma: s.turma,
    }));
    const isActive = r.active && students.length > 0;
    return {
      ...r,
      students,
      active: isActive,
      createdAt: r.createdAt.toISOString(),
    };
  });

  res.json(result);
});

router.get("/responsaveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [r] = await db.select().from(responsaveisTable).where(eq(responsaveisTable.id, id));
  if (!r) return res.status(404).json({ error: "Responsável não encontrado." });

  const links = await db.select().from(responsavelStudentsTable).where(eq(responsavelStudentsTable.responsavelId, id));
  const studentIds = links.map(l => l.studentId);
  const students = studentIds.length > 0
    ? (await db.select().from(studentsTable).where(inArray(studentsTable.id, studentIds))).map(s => ({
        id: s.id, name: s.name, ra: s.ra, year: s.year, turma: s.turma,
      }))
    : [];

  res.json({ ...r, students, active: r.active && students.length > 0, createdAt: r.createdAt.toISOString() });
});

router.post("/responsaveis", async (req, res) => {
  const { name, cpf, phone, whatsapp, email, relationship, isFinancialResponsible, notes, studentIds } = req.body;
  if (!name || !phone) return res.status(400).json({ error: "Nome e telefone são obrigatórios." });

  const [r] = await db.insert(responsaveisTable).values({
    name, cpf: cpf || null, phone, whatsapp: whatsapp || null, email: email || null,
    relationship: relationship || null, isFinancialResponsible: isFinancialResponsible ?? true,
    notes: notes || null, active: true,
  }).returning();

  if (studentIds && Array.isArray(studentIds) && studentIds.length > 0) {
    await db.insert(responsavelStudentsTable).values(
      studentIds.map((sid: number) => ({ responsavelId: r.id, studentId: sid }))
    );
  }

  res.status(201).json({ ...r, createdAt: r.createdAt.toISOString() });
});

router.patch("/responsaveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, cpf, phone, whatsapp, email, relationship, isFinancialResponsible, notes, active, studentIds } = req.body;

  const [r] = await db.update(responsaveisTable).set({
    ...(name !== undefined && { name }),
    ...(cpf !== undefined && { cpf }),
    ...(phone !== undefined && { phone }),
    ...(whatsapp !== undefined && { whatsapp }),
    ...(email !== undefined && { email }),
    ...(relationship !== undefined && { relationship }),
    ...(isFinancialResponsible !== undefined && { isFinancialResponsible }),
    ...(notes !== undefined && { notes }),
    ...(active !== undefined && { active }),
  }).where(eq(responsaveisTable.id, id)).returning();

  if (!r) return res.status(404).json({ error: "Responsável não encontrado." });

  if (studentIds !== undefined && Array.isArray(studentIds)) {
    await db.delete(responsavelStudentsTable).where(eq(responsavelStudentsTable.responsavelId, id));
    if (studentIds.length > 0) {
      await db.insert(responsavelStudentsTable).values(
        studentIds.map((sid: number) => ({ responsavelId: id, studentId: sid }))
      );
    }
  }

  res.json({ ...r, createdAt: r.createdAt.toISOString() });
});

router.delete("/responsaveis/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(responsaveisTable).where(eq(responsaveisTable.id, id));
  res.json({ success: true });
});

export default router;
