import { Router } from "express";
import { db, turmasTable, studentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/turmas", async (req, res) => {
  const rows = await db.select().from(turmasTable).orderBy(turmasTable.name);
  res.json(rows.map(t => ({ ...t, createdAt: t.createdAt.toISOString() })));
});

router.post("/turmas", async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "Nome da turma é obrigatório." });
  const [turma] = await db.insert(turmasTable).values({ name }).returning();
  res.status(201).json({ ...turma, createdAt: turma.createdAt.toISOString() });
});

router.delete("/turmas/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.update(studentsTable).set({ turma: null }).where(eq(studentsTable.turma, String(id)));
  await db.delete(turmasTable).where(eq(turmasTable.id, id));
  res.status(204).send();
});

export default router;
