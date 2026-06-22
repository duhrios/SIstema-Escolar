import { Router } from "express";
import { db, financialRecordsTable, studentsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

function toIso(d: Date | null) { return d ? d.toISOString() : null; }

async function enrichRecord(rec: any) {
  const [student] = await db.select({ name: studentsTable.name, ra: studentsTable.ra, turma: studentsTable.turma })
    .from(studentsTable).where(eq(studentsTable.id, rec.studentId)).limit(1);
  return {
    ...rec,
    amount: Number(rec.amount),
    discount: Number(rec.discount),
    studentName: student?.name ?? `Aluno #${rec.studentId}`,
    studentRa: student?.ra ?? "",
    turma: rec.turma ?? student?.turma ?? "",
    paidAt: toIso(rec.paidAt),
    createdAt: toIso(rec.createdAt),
  };
}

router.get("/financial", async (req, res) => {
  try {
    const { studentId, status, turma } = req.query as Record<string, string>;
    let query = db.select().from(financialRecordsTable).orderBy(desc(financialRecordsTable.createdAt));
    const rows = await query;
    let filtered = rows;
    if (studentId) filtered = filtered.filter(r => r.studentId === parseInt(studentId));
    if (status) filtered = filtered.filter(r => r.status === status);
    if (turma) filtered = filtered.filter(r => r.turma === turma);
    const enriched = await Promise.all(filtered.map(enrichRecord));
    res.json(enriched);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erro ao listar registros financeiros." });
  }
});

router.post("/financial", async (req, res) => {
  try {
    const { studentId, turma, description, amount, dueDate, discount, isScholarship } = req.body;
    if (!studentId || !description || !amount || !dueDate) {
      return res.status(400).json({ error: "Campos obrigatórios: studentId, description, amount, dueDate." });
    }
    const [rec] = await db.insert(financialRecordsTable).values({
      studentId: parseInt(studentId),
      turma: turma ?? null,
      description,
      amount: String(amount),
      dueDate,
      discount: String(discount ?? 0),
      isScholarship: isScholarship ?? false,
      status: "pendente",
    }).returning();
    res.status(201).json(await enrichRecord(rec));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erro ao criar registro financeiro." });
  }
});

router.patch("/financial/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { description, amount, dueDate, discount, isScholarship, turma, status } = req.body;
    const updates: any = {};
    if (description !== undefined) updates.description = description;
    if (amount !== undefined) updates.amount = String(amount);
    if (dueDate !== undefined) updates.dueDate = dueDate;
    if (discount !== undefined) updates.discount = String(discount);
    if (isScholarship !== undefined) updates.isScholarship = isScholarship;
    if (turma !== undefined) updates.turma = turma;
    if (status !== undefined) updates.status = status;
    const [rec] = await db.update(financialRecordsTable).set(updates).where(eq(financialRecordsTable.id, id)).returning();
    if (!rec) return res.status(404).json({ error: "Registro não encontrado." });
    res.json(await enrichRecord(rec));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erro ao atualizar." });
  }
});

router.patch("/financial/:id/pay", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { paymentMethod } = req.body;
    const [rec] = await db.update(financialRecordsTable)
      .set({ status: "pago", paymentMethod: paymentMethod ?? "boleto", paidAt: new Date() })
      .where(eq(financialRecordsTable.id, id))
      .returning();
    if (!rec) return res.status(404).json({ error: "Registro não encontrado." });
    res.json(await enrichRecord(rec));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erro ao registrar pagamento." });
  }
});

router.delete("/financial/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(financialRecordsTable).where(eq(financialRecordsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erro ao excluir." });
  }
});

export default router;
