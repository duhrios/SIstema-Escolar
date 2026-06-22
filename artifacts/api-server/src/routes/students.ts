import { Router } from "express";
import { db, studentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateStudentBody, UpdateStudentBody, ImportStudentsBody } from "@workspace/api-zod";

const router = Router();

router.get("/students", async (req, res) => {
  const { year, search } = req.query;
  let rows = await db.select().from(studentsTable);
  if (year && typeof year === "string") {
    rows = rows.filter(s => s.year === year || s.turma === year);
  }
  if (search && typeof search === "string") {
    const q = search.toLowerCase();
    rows = rows.filter(s => s.name.toLowerCase().includes(q) || s.ra.toLowerCase().includes(q));
  }
  res.json(rows.map(s => ({ ...s, createdAt: s.createdAt.toISOString() })));
});

router.post("/students", async (req, res) => {
  const parsed = CreateStudentBody.parse(req.body);
  const [student] = await db.insert(studentsTable).values({
    name: parsed.name,
    ra: parsed.ra,
    year: parsed.year,
    turma: (parsed as any).turma ?? null,
    photo: parsed.photo ?? null,
    guardianName: parsed.guardianName ?? null,
    guardianPhone: parsed.guardianPhone ?? null,
    guardianWhatsapp: parsed.guardianWhatsapp ?? null,
    rg: (parsed as any).rg ?? null,
    cpf: (parsed as any).cpf ?? null,
    birthDate: (parsed as any).birthDate ?? null,
    address: (parsed as any).address ?? null,
    exitType: (parsed as any).exitType ?? null,
  }).returning();
  res.status(201).json({ ...student, createdAt: student.createdAt.toISOString() });
});

router.post("/students/import", async (req, res) => {
  const parsed = ImportStudentsBody.parse(req.body);
  const errors: string[] = [];
  let imported = 0;
  for (const s of parsed.students) {
    try {
      await db.insert(studentsTable).values({
        name: s.name,
        ra: s.ra,
        year: s.year,
        turma: (s as any).turma ?? null,
        photo: s.photo ?? null,
        guardianName: s.guardianName ?? null,
        guardianPhone: s.guardianPhone ?? null,
        guardianWhatsapp: s.guardianWhatsapp ?? null,
        rg: (s as any).rg ?? null,
        cpf: (s as any).cpf ?? null,
        birthDate: (s as any).birthDate ?? null,
        address: (s as any).address ?? null,
      });
      imported++;
    } catch (e: any) {
      errors.push(`${s.name} (${s.ra}): ${e.message}`);
    }
  }
  res.json({ success: errors.length === 0, imported, errors });
});

router.get("/students/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, id));
  if (!student) return res.status(404).json({ error: "Aluno não encontrado" });
  res.json({ ...student, createdAt: student.createdAt.toISOString() });
});

router.patch("/students/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const parsed = UpdateStudentBody.parse(req.body);
  const [student] = await db.update(studentsTable).set({
    ...(parsed.name !== undefined && { name: parsed.name }),
    ...(parsed.ra !== undefined && { ra: parsed.ra }),
    ...(parsed.year !== undefined && { year: parsed.year }),
    ...((parsed as any).turma !== undefined && { turma: (parsed as any).turma }),
    ...(parsed.photo !== undefined && { photo: parsed.photo }),
    ...(parsed.guardianName !== undefined && { guardianName: parsed.guardianName }),
    ...(parsed.guardianPhone !== undefined && { guardianPhone: parsed.guardianPhone }),
    ...(parsed.guardianWhatsapp !== undefined && { guardianWhatsapp: parsed.guardianWhatsapp }),
    ...((parsed as any).rg !== undefined && { rg: (parsed as any).rg }),
    ...((parsed as any).cpf !== undefined && { cpf: (parsed as any).cpf }),
    ...((parsed as any).birthDate !== undefined && { birthDate: (parsed as any).birthDate }),
    ...((parsed as any).address !== undefined && { address: (parsed as any).address }),
    ...((parsed as any).exitType !== undefined && { exitType: (parsed as any).exitType }),
    ...(parsed.active !== undefined && { active: parsed.active }),
  }).where(eq(studentsTable.id, id)).returning();
  if (!student) return res.status(404).json({ error: "Aluno não encontrado" });
  res.json({ ...student, createdAt: student.createdAt.toISOString() });
});

router.delete("/students/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(studentsTable).where(eq(studentsTable.id, id));
  res.status(204).send();
});

export default router;
