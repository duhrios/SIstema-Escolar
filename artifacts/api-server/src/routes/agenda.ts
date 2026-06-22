import { Router } from "express";
import { db, agendaTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/agenda", async (req, res) => {
  const { professorId } = req.query;
  let rows = await db.select().from(agendaTable).orderBy(agendaTable.date);
  if (professorId) rows = rows.filter(a => a.professorId === parseInt(professorId as string));
  res.json(rows.map(a => ({ ...a, createdAt: a.createdAt.toISOString() })));
});

router.post("/agenda", async (req, res) => {
  const { professorId, title, description, date, time, turma, type } = req.body;
  if (!professorId || !title || !date) {
    return res.status(400).json({ error: "professorId, title e date são obrigatórios." });
  }
  const [item] = await db.insert(agendaTable).values({
    professorId,
    title,
    description: description ?? null,
    date,
    time: time ?? null,
    turma: turma ?? null,
    type: type ?? "atividade",
  }).returning();
  res.status(201).json({ ...item, createdAt: item.createdAt.toISOString() });
});

router.patch("/agenda/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { title, description, date, time, turma, type } = req.body;
  const [item] = await db.update(agendaTable).set({
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    ...(date !== undefined && { date }),
    ...(time !== undefined && { time }),
    ...(turma !== undefined && { turma }),
    ...(type !== undefined && { type }),
  }).where(eq(agendaTable.id, id)).returning();
  if (!item) return res.status(404).json({ error: "Item não encontrado." });
  res.json({ ...item, createdAt: item.createdAt.toISOString() });
});

router.delete("/agenda/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(agendaTable).where(eq(agendaTable.id, id));
  res.status(204).send();
});

export default router;
