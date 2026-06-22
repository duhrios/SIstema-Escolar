import { Router } from "express";
import { db, messagesTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateMessageBody } from "@workspace/api-zod";

const router = Router();

async function enrichMessage(msg: typeof messagesTable.$inferSelect) {
  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, msg.authorId));
  return {
    ...msg,
    authorName: author?.name ?? null,
    createdAt: msg.createdAt.toISOString(),
    sentAt: msg.sentAt?.toISOString() ?? null,
  };
}

router.get("/messages", async (req, res) => {
  const { type } = req.query;
  let rows = await db.select().from(messagesTable);
  if (type && typeof type === "string") {
    rows = rows.filter(m => m.type === type);
  }
  const enriched = await Promise.all(rows.map(enrichMessage));
  res.json(enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

router.post("/messages", async (req, res) => {
  const parsed = CreateMessageBody.parse(req.body);
  const [msg] = await db.insert(messagesTable).values({
    title: parsed.title,
    content: parsed.content,
    type: parsed.type ?? "mural",
    authorId: parsed.authorId,
    targetAudience: parsed.targetAudience ?? null,
    targetYear: parsed.targetYear ?? null,
  }).returning();
  res.status(201).json(await enrichMessage(msg));
});

router.get("/messages/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [msg] = await db.select().from(messagesTable).where(eq(messagesTable.id, id));
  if (!msg) return res.status(404).json({ error: "Mensagem não encontrada" });
  res.json(await enrichMessage(msg));
});

router.delete("/messages/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(messagesTable).where(eq(messagesTable.id, id));
  res.status(204).send();
});

router.post("/messages/:id/send", async (req, res) => {
  const id = parseInt(req.params.id);
  const [msg] = await db.update(messagesTable).set({
    sentAt: new Date(),
  }).where(eq(messagesTable.id, id)).returning();
  if (!msg) return res.status(404).json({ error: "Mensagem não encontrada" });
  res.json({ success: true, sent: 1, message: "Mensagem enviada com sucesso." });
});

export default router;
