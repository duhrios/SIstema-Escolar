import { Router } from "express";
import { db, inboxTable, usersTable } from "@workspace/db";
import { eq, or, isNull } from "drizzle-orm";

const router = Router();

router.get("/inbox", async (req, res) => {
  const { userId, department } = req.query;
  if (!userId) return res.status(400).json({ error: "userId é obrigatório." });
  const uid = parseInt(userId as string);

  const rows = await db.select().from(inboxTable).orderBy(inboxTable.createdAt);
  const users = await db.select().from(usersTable);

  const filtered = rows.filter(m =>
    m.isGeneral ||
    m.fromUserId === uid ||
    m.toUserId === uid ||
    (department && m.department === department)
  );

  const enriched = filtered.map(m => {
    const from = users.find(u => u.id === m.fromUserId);
    const to = m.toUserId ? users.find(u => u.id === m.toUserId) : null;
    return {
      ...m,
      fromName: from?.name ?? "Desconhecido",
      fromRole: from?.role ?? "",
      toName: to?.name ?? null,
      createdAt: m.createdAt.toISOString(),
    };
  });

  res.json(enriched);
});

router.post("/inbox", async (req, res) => {
  const { fromUserId, toUserId, department, subject, body, isGeneral, parentId } = req.body;
  if (!fromUserId || !subject || !body) return res.status(400).json({ error: "fromUserId, subject e body são obrigatórios." });

  const [msg] = await db.insert(inboxTable).values({
    fromUserId: parseInt(fromUserId),
    toUserId: toUserId ? parseInt(toUserId) : null,
    department: department || null,
    subject,
    body,
    isGeneral: isGeneral ?? false,
    parentId: parentId ? parseInt(parentId) : null,
  }).returning();

  res.status(201).json({ ...msg, createdAt: msg.createdAt.toISOString() });
});

router.delete("/inbox/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(inboxTable).where(eq(inboxTable.id, id));
  res.json({ success: true });
});

export default router;
